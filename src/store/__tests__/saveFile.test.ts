import { describe, expect, it, vi } from 'vitest';
import {
  SAVE_VERSION,
  buildReplacementState,
  createCompressedPersistStorage,
  createCompressedStorage,
  flushPersistStorage,
  migratePersistedState,
  parseSaveFile,
  serializeSaveFile,
  stripTransientState,
  type StorageLike,
  activateSlot, listSlotMetas, prepareEmptySlot, readActiveSlot, rebuildDuplicatedFixtures, snapshotCurrentToSlot,
} from '../saveFile';

/** Save no formato atual em produção (persist v0, sem versionamento). */
function legacySave(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    mode: 'player',
    generation: 1,
    seasonYear: 2027,
    currentWeek: 18,
    planTier: 'free',
    isGuest: true,
    playerProfile: {
      id: 'player-user-1',
      name: 'Davi Rian',
      clubId: 'bah',
      overall: 81,
      bankBalance: 123456,
      // Perfil real sempre tem attributes/morale/energy (dashboard lê direto);
      // import sem eles é completado pelo sanitize (residuos20261221.test.ts).
      attributes: { pace: 80, shooting: 75, passing: 78, dribbling: 82, defending: 40, physical: 70, finishing: 76, shotPower: 74, attacking: 77, tackling: 38, positioning: 79, heading: 65, crossing: 72 },
      morale: 80,
      energy: 90,
      stats: { matchesPlayed: 40, goals: 22, assists: 9 },
    },
    clubs: {
      bah: { id: 'bah', name: 'Bahia', roster: [{ id: 'p1', name: 'Atleta Um' }] },
      vit: { id: 'vit', name: 'Vitória', roster: [] },
    },
    leagues: { A: { id: 'A', table: [] } },
    allFixtures: [{ id: 'f1', homeClubId: 'bah', awayClubId: 'vit' }],
    topScorers: { serie_a: [] },
    newsFeed: [{ id: 'n1', headline: 'Gol do Bahia!' }],
    trophies: [{ id: 't1', name: 'Baianão 2027' }],
    onlineStats: { elo: 1450, division: 'Ouro', wins: 10, losses: 2, draws: 1 },
    controversyHistory: [],
    dilemmaHistory: [],
    recentDilemmaIds: [],
    recentNewsTemplates: [],
    recentCommentaryIds: [],
    flashMissions: [],
    completedFlashMissionsLastMatch: [],
    equippedBallId: 'classic_capotao',
    ownedBallIds: ['classic_capotao'],
    lastSavedAt: '2026-12-17T10:00:00.000Z',
    ...overrides,
  };
}


/** Defaults da Onda B que a migração acrescenta sem apagar nada. */
const ONDA_B_PROFILE_DEFAULTS = {
  trainingProgress: {},
  careerRecords: {
    hatTricks: 0,
    derbyPlayed: 0,
    derbyWins: 0,
    invincibleStreak: 0,
    bestInvincibleStreak: 0,
    promotedToSenior: false,
  },
};

function migratedLegacy(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  const save = legacySave(overrides);
  return {
    ...save,
    graphicsQuality: 'auto',
    languageMode: 'completa',
    navPreset: 'essencial',
    unlockedLegendCardIds: [],
    // Onda C: história da carreira derivada dos campos legados (padrões aqui).
    careerStory: {
      relationships: { elenco: 65, tecnico: 65, torcida: 60, diretoria: 60 },
      chaptersUnlocked: [],
      objectiveHistory: [],
      objectiveStars: 0,
      interviewHistory: [],
    },
    playerProfile: {
      ...(save.playerProfile as Record<string, unknown>),
      ...ONDA_B_PROFILE_DEFAULTS,
    },
  };
}

describe('migratePersistedState', () => {
  it('migra save v0 (atual) sem perder nenhum dado da carreira', () => {
    const save = legacySave();
    const migrated = migratePersistedState(save, 0);
    // Ondas A/B: só ganha padrões novos (qualidade, cartas, registros); carreira intacta.
    expect(migrated).toEqual(migratedLegacy());
  });

  it('não altera o objeto original', () => {
    const save = legacySave({ promotionModalOpen: true });
    migratePersistedState(save, 0);
    expect(save.promotionModalOpen).toBe(true);
  });

  it('remove flags transitórias de modal, preservando o resto', () => {
    const migrated = migratePersistedState(
      legacySave({ promotionModalOpen: true, roundResultModalOpen: true }),
      0,
    );
    expect(migrated.promotionModalOpen).toBeUndefined();
    expect(migrated.roundResultModalOpen).toBeUndefined();
    expect(migrated.playerProfile).toEqual(migratedLegacy().playerProfile);
  });

  it('preenche padrões só do que falta em save muito antigo', () => {
    const old = legacySave();
    delete old.newsFeed;
    delete old.trophies;
    delete old.generation;
    const migrated = migratePersistedState(old, 0);
    expect(migrated.newsFeed).toEqual([]);
    expect(migrated.trophies).toEqual([]);
    expect(migrated.generation).toBe(1);
    expect(migrated.seasonYear).toBe(2027);
  });

  it('preserva save de versão futura em vez de apagar', () => {
    const future = legacySave({ campoDoFuturo: { x: 1 }, graphicsQuality: 'ultra' });
    expect(migratePersistedState(future, SAVE_VERSION + 5)).toEqual(future);
  });

  it('qualidade gráfica: ausente/inválida vira auto, válida é preservada', () => {
    expect(migratePersistedState(legacySave(), 1).graphicsQuality).toBe('auto');
    expect(migratePersistedState(legacySave({ graphicsQuality: 'lixo' }), 1).graphicsQuality).toBe('auto');
    expect(migratePersistedState(legacySave({ graphicsQuality: 'basico' }), 1).graphicsQuality).toBe('basico');
  });

  it('conteúdo corrompido vira estado vazio (store usa os padrões)', () => {
    expect(migratePersistedState(null, 0)).toEqual({});
    expect(migratePersistedState('lixo', 0)).toEqual({});
    expect(migratePersistedState([1, 2], 0)).toEqual({});
  });
});

describe('export/import roundtrip', () => {
  it('exporta e reimporta a carreira idêntica', () => {
    const save = legacySave();
    const text = serializeSaveFile(save, new Date('2026-12-17T12:00:00Z'));
    const result = parseSaveFile(text);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state).toEqual(migratedLegacy());
    expect(result.saveVersion).toBe(SAVE_VERSION);
    expect(result.source).toBe('envelope');
    expect(result.exportedAt).toBe('2026-12-17T12:00:00.000Z');
    expect(result.summary).toEqual({
      name: 'Davi Rian',
      modeLabel: 'Modo Jogador',
      clubName: 'Bahia',
      seasonYear: 2027,
      currentWeek: 18,
    });
  });

  it('exportação não leva actions nem flags de modal', () => {
    const text = serializeSaveFile(
      legacySave({ advanceWeek: () => {}, promotionModalOpen: true }),
    );
    const result = parseSaveFile(text);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.advanceWeek).toBeUndefined();
    expect(result.state.promotionModalOpen).toBeUndefined();
  });

  it('aceita o formato bruto do persist (resgate manual do navegador)', () => {
    const text = JSON.stringify({ state: legacySave(), version: 0 });
    const result = parseSaveFile(text);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.source).toBe('persist');
    expect(result.state.playerProfile).toEqual(migratedLegacy().playerProfile);
  });

  it('aceita o estado puro sem envelope', () => {
    const result = parseSaveFile(JSON.stringify(legacySave()));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.source).toBe('bare');
  });

  it('preserva campos desconhecidos (save de build mais nova)', () => {
    const text = serializeSaveFile(legacySave({ sistemaNovo: { nivel: 3 } }));
    const result = parseSaveFile(text);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.sistemaNovo).toEqual({ nivel: 3 });
  });
});

describe('parseSaveFile rejeita com erro amigável', () => {
  it('JSON quebrado', () => {
    const result = parseSaveFile('{ nao e json');
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain('JSON');
  });

  it('arquivo de outro jogo/app', () => {
    const result = parseSaveFile(JSON.stringify({ app: 'outro', kind: 'save', state: {} }));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain('não foi alterada');
  });

  it('sem clubes', () => {
    const result = parseSaveFile(serializeSaveFile(legacySave({ clubs: {} })));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain('clubes');
  });

  it('modo inválido', () => {
    const result = parseSaveFile(serializeSaveFile(legacySave({ mode: 'torcedor' })));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain('modo de jogo');
  });

  it('perfil apontando para clube inexistente no save', () => {
    const save = legacySave();
    (save.playerProfile as Record<string, unknown>).clubId = 'clube-fantasma';
    const result = parseSaveFile(serializeSaveFile(save));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain('clube do perfil');
  });

  it('semana fora do calendário', () => {
    const result = parseSaveFile(serializeSaveFile(legacySave({ currentWeek: 999 })));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain('semana atual');
  });
});

describe('buildReplacementState', () => {
  it('limpa campos da carreira anterior e nunca toca nas actions', () => {
    const current: Record<string, unknown> = {
      mode: 'manager',
      managerProfile: { name: 'Técnico Antigo', clubId: 'vit' },
      advanceWeek: () => 'ok',
      seasonYear: 2026,
    };
    const imported = legacySave();
    const replacement = buildReplacementState(current, imported);
    expect(replacement.managerProfile).toBeUndefined();
    expect('advanceWeek' in replacement).toBe(false);
    expect(replacement.mode).toBe('player');
    expect(replacement.playerProfile).toEqual(imported.playerProfile);
  });
});

describe('createCompressedStorage', () => {
  function memoryStorage(): StorageLike & { data: Map<string, string> } {
    const data = new Map<string, string>();
    return {
      data,
      getItem: (k) => data.get(k) ?? null,
      setItem: (k, v) => void data.set(k, v),
      removeItem: (k) => void data.delete(k),
    };
  }

  it('grava comprimido e lê de volta idêntico', () => {
    const backing = memoryStorage();
    const storage = createCompressedStorage(() => backing);
    const payload = JSON.stringify({ state: legacySave(), version: SAVE_VERSION });
    storage.setItem('bola-na-rede-storage', payload);
    expect(backing.data.get('bola-na-rede-storage')).toMatch(/^LZ:/);
    expect(storage.getItem('bola-na-rede-storage')).toBe(payload);
  });

  it('lê save antigo sem compressão', () => {
    const backing = memoryStorage();
    backing.setItem('bola-na-rede-storage', '{"state":{},"version":0}');
    const storage = createCompressedStorage(() => backing);
    expect(storage.getItem('bola-na-rede-storage')).toBe('{"state":{},"version":0}');
  });

  it('save corrompido: devolve null e guarda o bruto para resgate', () => {
    const backing = memoryStorage();
    backing.setItem('bola-na-rede-storage', 'LZ:@@@corrompido@@@');
    const storage = createCompressedStorage(() => backing);
    expect(storage.getItem('bola-na-rede-storage')).toBeNull();
    expect(backing.data.get('bola-na-rede-storage:corrupt-backup')).toBe('LZ:@@@corrompido@@@');
  });

  it('sem save gravado devolve null', () => {
    const storage = createCompressedStorage(() => memoryStorage());
    expect(storage.getItem('bola-na-rede-storage')).toBeNull();
  });
});

describe('persist com debounce', () => {
  it('junta rajadas e grava uma vez; flush grava na hora', () => {
    vi.useFakeTimers();
    try {
      const data = new Map<string, string>();
      const backing: StorageLike = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => { data.set(k, v); }, removeItem: (k) => { data.delete(k); } };
      let writes = 0;
      const counting = { ...backing, setItem: (k: string, v: string) => { writes += 1; backing.setItem(k, v); } };
      const storage = createCompressedPersistStorage(() => counting);
      for (let i = 0; i < 20; i++) storage.setItem('k', { state: { i }, version: SAVE_VERSION });
      expect(writes).toBe(0);
      vi.advanceTimersByTime(800);
      expect(writes).toBe(1);
      expect(storage.getItem('k')).toEqual({ state: { i: 19 }, version: SAVE_VERSION });
      storage.setItem('k', { state: { i: 99 }, version: SAVE_VERSION });
      flushPersistStorage();
      expect(storage.getItem('k')).toEqual({ state: { i: 99 }, version: SAVE_VERSION });
    } finally { vi.useRealTimers(); }
  });
});

describe('save enxuto + slots', () => {
  it('strip corta fixtures duplicadas e detalhe alheio; migrate reconstrói', () => {
    const fixture = { id: 'f1', week: 1, competition: 'serie_d', division: 'D', homeClubId: 'a', awayClubId: 'b', isPlayed: true, homeGoals: 2, awayGoals: 1, scorers: [{ playerId: 'x' }] };
    const state = {
      mode: 'player', playerProfile: { name: 'Davi', clubId: 'a' },
      allFixtures: [fixture, { ...fixture, id: 'f2', homeClubId: 'c', awayClubId: 'd' }],
      leagues: { D: { id: 'd', name: 'D', division: 'D', fixtures: [fixture] } },
      copaDoBrasil: { fixtures: [] }, sub20Tournament: { fixtures: [] },
    } as never;
    const slim = stripTransientState(state) as never as { allFixtures: Record<string, unknown>[]; leagues: { D: { fixtures: unknown[] } } };
    expect(slim.leagues.D.fixtures).toEqual([]);
    expect(slim.allFixtures[0].scorers).toBeTruthy(); // jogo do usuário mantém detalhe
    expect(slim.allFixtures[1].scorers).toBeUndefined(); // alheio enxuto
    const back = rebuildDuplicatedFixtures(slim as never) as never as { leagues: { D: { fixtures: unknown[] } } };
    expect(back.leagues.D.fixtures).toHaveLength(2);
  });

  it('slots: snapshot, ativar e preparar vazio sem perder o outro', () => {
    const data = new Map<string, string>([['bola-na-rede-storage', 'LZ:save1']]);
    const storage: StorageLike = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => { data.set(k, v); }, removeItem: (k) => { data.delete(k); } };
    const summary = { name: 'Davi', modeLabel: 'Modo Jogador', clubName: 'Águia', seasonYear: 2026, currentWeek: 5 };
    expect(snapshotCurrentToSlot(storage, 1, summary)).toBe(true);
    expect(listSlotMetas(storage)[0]?.name).toBe('Davi');
    prepareEmptySlot(storage, 2);
    expect(readActiveSlot(storage)).toBe(2);
    expect(data.get('bola-na-rede-storage')).toBeUndefined();
    expect(activateSlot(storage, 1)).toBe(true);
    expect(data.get('bola-na-rede-storage')).toBe('LZ:save1');
  });
});
