import { describe, expect, it, vi } from 'vitest';
import { useGameStore } from '@/store/gameStore';
import type { Club, Fixture, GameState, PlayerCareerProfile } from '@/types/game';
import {
  applyRelationshipDelta,
  buildObjectiveCard,
  careerLadder,
  classifyImportantMatch,
  detectDecisionPause,
  deriveRelationships,
  earnedChapterIds,
  evaluateObjectiveCard,
  interviewContextFor,
  mergeChapters,
  pendingDecisionNow,
  relationshipGameplayEffects,
  selectInterview,
  weeklyRelationshipDelta,
} from '../careerStory';
import { teamStrength } from '../managerEngine';
import { migratePersistedState } from '@/store/saveFile';

const ATTRS = {
  pace: 70, dribbling: 70, tackling: 50, defending: 50, attacking: 70,
  finishing: 70, passing: 65, positioning: 65, heading: 55, crossing: 60,
  shooting: 68, jumping: 55, playmaker: 60, elasticity: 45,
};

function profile(overrides: Partial<PlayerCareerProfile> = {}): PlayerCareerProfile {
  return {
    id: 'player-user-1', name: 'Davi', nickname: 'Davi', age: 19, position: 'PE',
    style: 'velocista', clubId: 'meu', isYouthTeam: false, height: 178, weight: 74,
    preferredFoot: 'right', jerseyNumber: 11, specialties: [], careerLength: 12,
    matchSimSystem: 'instant', energyDrinksCount: 0, staff: {}, sponsors: [],
    attributes: { ...ATTRS }, overall: 72, potential: 88, energy: 90, morale: 80,
    weeklyWage: 4500, bankBalance: 5000, reputation: 40,
    relationshipManager: 70, relationshipFans: 60, relationshipFamily: 90,
    squadChemistry: 66, coachTrust: 70, fanApproval: 60, boardRelationship: 58,
    stats: { matchesPlayed: 10, goals: 4, assists: 3, cleanSheets: 0, yellowCards: 1, redCards: 0, averageRating: 7.1 },
    lifestyleAssets: [], trainingFocus: 'pace', trainingProgress: {},
    nationalTeam: { status: 'none', caps: 0, goals: 0, assists: 0, trophies: [] },
    ...overrides,
  } as PlayerCareerProfile;
}

function club(id: string, division: Club['division'] = 'B', rivals: string[] = []): Club {
  return {
    id, name: `Clube ${id}`, shortName: id.slice(0, 3).toUpperCase(),
    primaryColor: '#000', secondaryColor: '#fff', division, reputation: 70,
    budget: 10_000_000, wageBudget: 500_000, stadiumName: 'Estádio',
    stadiumCapacity: 20000, stadiumLevel: 3, roster: [], youthRoster: [],
    rivalClubIds: rivals,
  } as Club;
}

function fixture(overrides: Partial<Fixture> = {}): Fixture {
  return {
    id: 'fx-1', week: 10, competition: 'serie_b', division: 'B',
    homeClubId: 'meu', awayClubId: 'rival', isPlayed: false,
    ...overrides,
  } as Fixture;
}

function state(overrides: Partial<GameState> = {}): GameState {
  return {
    mode: 'player', generation: 1, seasonYear: 2026, currentWeek: 10,
    planTier: 'free', playerProfile: profile(),
    clubs: { meu: club('meu', 'B', ['rival']), rival: club('rival', 'B', ['meu']) },
    leagues: {}, copaDoBrasil: {}, sub20Tournament: {},
    allFixtures: [fixture()], topScorers: {}, newsFeed: [], trophies: [],
    isGuest: true,
    ...overrides,
  } as unknown as GameState;
}

describe('cartão de objetivo antes de jogo importante', () => {
  it('clássico é jogo importante e gera cartão com principal + 2 secundários', () => {
    const s = state();
    expect(classifyImportantMatch(s, s.allFixtures[0])?.reason).toBe('classico');
    const card = buildObjectiveCard(s);
    expect(card).not.toBeNull();
    expect(card!.primary.kind).toBe('win');
    expect(card!.secondary).toHaveLength(2);
    // Determinístico: mesmo fixture, mesmo cartão (anti-reroll).
    expect(buildObjectiveCard(s)).toEqual(card);
  });

  it('jogo comum no meio da tabela não gera cartão', () => {
    const s = state({
      clubs: { meu: club('meu', 'B', []), outro: club('outro', 'B', []) },
      allFixtures: [fixture({ awayClubId: 'outro' })],
    });
    expect(buildObjectiveCard(s)).toBeNull();
  });

  it('final, estreia e reta final também são importantes', () => {
    expect(classifyImportantMatch(state(), fixture({ stage: 'final', competition: 'copa_brasil' }))?.reason).toBe('final');
    const estreante = state({ playerProfile: profile({ stats: { matchesPlayed: 0, goals: 0, assists: 0, cleanSheets: 0, yellowCards: 0, redCards: 0, averageRating: 6 } }) });
    expect(classifyImportantMatch(estreante, fixture({ awayClubId: 'outro' }))?.reason).toBe('estreia');
    expect(classifyImportantMatch(state(), fixture({ week: 46, awayClubId: 'outro' }))?.reason).toBe('reta_final');
  });

  it('semana 2 não é estreia e título segue mandante × visitante (playtest 19/12)', () => {
    const estreante = profile({ stats: { matchesPlayed: 0, goals: 0, assists: 0, cleanSheets: 0, yellowCards: 0, redCards: 0, averageRating: 6 } });
    const semana2 = state({
      playerProfile: estreante, currentWeek: 2,
      clubs: { meu: club('meu', 'B', []), outro: club('outro', 'B', []) },
      allFixtures: [
        fixture({ id: 'f1', week: 1, isPlayed: true, awayClubId: 'outro' }),
        fixture({ id: 'f2', week: 2, homeClubId: 'outro', awayClubId: 'meu' }),
      ],
    });
    expect(classifyImportantMatch(semana2, semana2.allFixtures[1])).toBeNull();
    // Visitante: título abre com o mandante, não com o clube do jogador.
    const classicoFora = state({
      clubs: { meu: club('meu', 'B', ['rival']), rival: club('rival', 'B', ['meu']) },
      allFixtures: [fixture({ homeClubId: 'rival', awayClubId: 'meu' })],
    });
    const card = buildObjectiveCard(classicoFora)!;
    expect(card.title.indexOf('rival')).toBeLessThan(card.title.indexOf('meu'));
  });

  it('avaliação: vitória com gol e nota alta fecha 3 estrelas e recompensa relação', () => {
    const s = state();
    const card = buildObjectiveCard(s)!;
    const played = fixture({
      isPlayed: true, homeGoals: 2, awayGoals: 0,
      scorers: [{ playerId: 'player-user-1', playerName: 'Davi', clubId: 'meu', minute: 30, assistPlayerId: 'x' }],
      ratings: { 'player-user-1': 8.2 },
    });
    const result = evaluateObjectiveCard(card, played, s);
    expect(result.primaryDone).toBe(true);
    expect(result.stars).toBe(3);
    expect(result.rewardDelta.torcida).toBeGreaterThan(0);
  });

  it('derrota sem participação não pune: 0 estrela e sem delta negativo', () => {
    const s = state();
    const card = buildObjectiveCard(s)!;
    const played = fixture({ isPlayed: true, homeGoals: 0, awayGoals: 3, scorers: [], ratings: { 'player-user-1': 5.8 } });
    const result = evaluateObjectiveCard(card, played, s);
    expect(result.primaryDone).toBe(false);
    expect(Object.values(result.rewardDelta).every((v) => (v || 0) >= 0)).toBe(true);
  });
});

describe('relações elenco/técnico/torcida/diretoria com efeito gameplay', () => {
  it('deriva dos campos legados do save antigo', () => {
    expect(deriveRelationships(state())).toEqual({ elenco: 66, tecnico: 70, torcida: 60, diretoria: 58 });
  });

  it('delta aplica, registra o porquê e sincroniza campos legados', () => {
    const applied = applyRelationshipDelta(state(), { torcida: 6, tecnico: -3 }, 'Entrevista teste');
    expect(applied.careerStory.relationships.torcida).toBe(66);
    expect(applied.careerStory.relationships.tecnico).toBe(67);
    expect(applied.playerProfile?.fanApproval).toBe(66);
    expect(applied.playerProfile?.coachTrust).toBe(67);
    expect(applied.careerStory.lastRelationshipChange?.reason).toBe('Entrevista teste');
  });

  it('medidores têm teto 0–100 e técnico baixo barra o jogador', () => {
    const applied = applyRelationshipDelta(state(), { tecnico: -60, torcida: 90 }, 'Crise');
    expect(applied.careerStory.relationships.tecnico).toBe(10);
    expect(applied.careerStory.relationships.torcida).toBe(100);
    expect(applied.playerProfile?.isBenched).toBe(true);
  });

  it('ambiente bom rende mais que ambiente ruim (força, vaga, moral)', () => {
    const bom = relationshipGameplayEffects({ elenco: 90, tecnico: 90, torcida: 90, diretoria: 90 });
    const ruim = relationshipGameplayEffects({ elenco: 30, tecnico: 30, torcida: 30, diretoria: 30 });
    expect(bom.teamStrengthBonus).toBeGreaterThan(ruim.teamStrengthBonus);
    expect(bom.contentionPerWeek).toBeGreaterThan(ruim.contentionPerWeek);
    expect(bom.boardPatienceWeeks).toBeGreaterThan(ruim.boardPatienceWeeks);
    expect(Math.abs(bom.teamStrengthBonus)).toBeLessThanOrEqual(1.2);
  });

  it('bônus de relação entra na força do time do treinador', () => {
    const c = club('meu', 'A');
    c.roster = Array.from({ length: 11 }, (_, i) => ({
      id: `p${i}`, name: `p${i}`, age: 25, position: i === 0 ? 'GOL' : 'MC',
      attributes: { ...ATTRS }, overall: 75, potential: 80, energy: 90, morale: 75,
      marketValue: 1, wage: 1, contractWeeks: 52, isYouth: false,
    })) as Club['roster'];
    c.lineup = c.roster.map((p) => p.id);
    const fechado = teamStrength(c, c.roster, { clubId: 'meu', relationshipBonus: 1.2 });
    const rachado = teamStrength(c, c.roster, { clubId: 'meu', relationshipBonus: -1.2 });
    expect(fechado.effective).toBeGreaterThan(rachado.effective);
  });

  it('resultado semanal move relações com assistência valorizando elenco', () => {
    const vitoria = weeklyRelationshipDelta({ won: true, drew: false, isDerby: true, rating: 8, goals: 1, assists: 1, mode: 'player' });
    expect(vitoria.delta.torcida).toBeGreaterThan(3);
    expect(vitoria.delta.elenco).toBeGreaterThan(2);
    const derrota = weeklyRelationshipDelta({ won: false, drew: false, isDerby: false, rating: 5.5, mode: 'player' });
    expect(derrota.delta.torcida).toBeLessThan(0);
    expect(derrota.delta.tecnico).toBeLessThan(0);
  });
});

describe('escada de carreira e capítulos', () => {
  it('base → D → C → B → A → Europa → seleção com degrau atual e próximo', () => {
    const base = state({ playerProfile: profile({ isYouthTeam: true }) });
    expect(careerLadder(base).steps[0].status).toBe('current');
    expect(careerLadder(base).nextObjective).toContain('profissional');

    const serieB = careerLadder(state());
    expect(serieB.steps.find((s) => s.id === 'B')?.status).toBe('current');
    expect(serieB.steps.find((s) => s.id === 'A')?.status).toBe('next');
    expect(serieB.steps.find((s) => s.id === 'D')?.status).toBe('done');

    const europa = state({ clubs: { meu: club('meu', 'PL'), rival: club('rival', 'PL') } });
    expect(careerLadder(europa).steps.find((s) => s.id === 'europa')?.status).toBe('current');

    const convocado = state({
      playerProfile: profile({ nationalTeam: { status: 'senior', caps: 2, goals: 0, assists: 0, trophies: [], isCurrentlyCalledUp: true } }),
    });
    expect(careerLadder(convocado).steps.find((s) => s.id === 'selecao')?.status).toBe('current');
  });

  it('capítulos abrem por marco real e preservam a primeira data', () => {
    const s = state({
      playerProfile: profile({
        squadStatus: 'starter',
        careerRecords: { hatTricks: 0, derbyPlayed: 1, derbyWins: 1, invincibleStreak: 3, bestInvincibleStreak: 3, promotedToSenior: true },
      }),
      trophies: [{ id: 't1', title: 'Taça', seasonYear: 2026, category: 'cup', awardedTo: 'Clube meu' }],
    });
    const earned = earnedChapterIds(s);
    expect(earned).toContain('estreia');
    expect(earned).toContain('titular');
    expect(earned).toContain('classico');
    expect(earned).toContain('titulo');

    const merged = mergeChapters({
      ...s,
      careerStory: {
        relationships: { elenco: 60, tecnico: 60, torcida: 60, diretoria: 60 },
        chaptersUnlocked: [{ id: 'base', seasonYear: 2025, week: 3 }],
        objectiveHistory: [], objectiveStars: 0, interviewHistory: [],
      },
    });
    expect(merged.find((c) => c.id === 'base')).toEqual({ id: 'base', seasonYear: 2025, week: 3 });
    expect(merged.length).toBeGreaterThan(3);
  });
});

describe('entrevista/coletiva com trade-off', () => {
  it('contexto sai do jogo: clássico, final, convocação, mercado', () => {
    expect(interviewContextFor({ reason: 'classico', won: true, drew: false })).toBe('classico_vitoria');
    expect(interviewContextFor({ reason: 'classico', won: false, drew: false })).toBe('classico_derrota');
    expect(interviewContextFor({ reason: 'final', won: true, drew: false })).toBe('final');
    expect(interviewContextFor({ reason: null, won: true, drew: false, firstCallUp: true })).toBe('selecao');
    expect(interviewContextFor({ reason: null, won: true, drew: false, hasTransferOffer: true })).toBe('mercado');
  });

  it('toda opção tem trade-off (ganha num medidor, perde ou empata em outro)', () => {
    for (const context of ['classico_vitoria', 'classico_derrota', 'final', 'estreia', 'mercado', 'fase_ruim', 'selecao', 'boa_fase']) {
      const interview = selectInterview(state(), context);
      expect(interview, context).not.toBeNull();
      expect(interview!.options).toHaveLength(3);
      for (const option of interview!.options) {
        const values = Object.values(option.delta);
        expect(values.some((v) => (v || 0) > 0) || (option.reputation || 0) > 0, `${context}/${option.id}`).toBe(true);
        expect(values.some((v) => (v || 0) < 0), `${context}/${option.id}`).toBe(true);
        expect(option.quote.length).toBeGreaterThan(10);
      }
    }
  });

  it('não repete entrevista recente nem empilha com uma pendente', () => {
    const s = state();
    const first = selectInterview(s, 'final')!;
    const answered: GameState = {
      ...s,
      careerStory: {
        relationships: { elenco: 60, tecnico: 60, torcida: 60, diretoria: 60 },
        chaptersUnlocked: [], objectiveHistory: [], objectiveStars: 0,
        interviewHistory: [{ interviewId: first.id, optionId: 'x', week: 9, seasonYear: 2026 }],
      },
    };
    // Há variantes por contexto: a próxima final não repete a mesma coletiva.
    expect(selectInterview(answered, 'final')?.id).not.toBe(first.id);
    const pending: GameState = {
      ...answered,
      careerStory: { ...answered.careerStory!, pendingInterview: first },
    };
    expect(selectInterview(pending, 'final')).toBeNull();
  });
});

describe('simular até a próxima decisão (detecção de pausa)', () => {
  it('para em proposta nova, convocação, lesão importante e promoção da base', () => {
    const before = state();
    const proposta = state({
      pendingTransferOffer: {
        id: 'o1', fromClubId: 'rival', fromClubName: 'Clube rival', division: 'A',
        primaryColor: '#000', secondaryColor: '#fff', shortName: 'RIV',
        weeklyWageOffer: 9000, signingBonus: 10000, contractDurationYears: 3,
        roleOffered: 'Titular', reason: 'Interesse real',
      },
    });
    expect(detectDecisionPause(before, proposta)?.reason).toBe('proposta');

    const convocado = state({
      playerProfile: profile({ nationalTeam: { status: 'senior', caps: 0, goals: 0, assists: 0, trophies: [], isCurrentlyCalledUp: true } }),
    });
    expect(detectDecisionPause(before, convocado)?.reason).toBe('convocacao');

    const lesionado = state({ playerProfile: profile({ isInjured: true, injuryWeeks: 5 }) });
    expect(detectDecisionPause(before, lesionado)?.reason).toBe('lesao');
    const leve = state({ playerProfile: profile({ isInjured: true, injuryWeeks: 2 }) });
    expect(detectDecisionPause(before, leve)).toBeNull();

    const base = state({ playerProfile: profile({ isYouthTeam: true }) });
    expect(detectDecisionPause(base, before)?.reason).toBe('promocao_base');
  });

  it('para antes da final e em entrevista pendente; semana comum não para', () => {
    const before = state();
    const finalNext = state({
      currentWeek: 11,
      allFixtures: [fixture({ id: 'fx-final', week: 11, stage: 'final', competition: 'copa_brasil' })],
    });
    expect(detectDecisionPause(before, finalNext)?.reason).toBe('final');
    expect(pendingDecisionNow(finalNext)?.reason).toBe('final');

    const interview = selectInterview(before, 'final')!;
    const comEntrevista = state({
      careerStory: {
        relationships: { elenco: 60, tecnico: 60, torcida: 60, diretoria: 60 },
        chaptersUnlocked: [], objectiveHistory: [], objectiveStars: 0,
        pendingInterview: interview, interviewHistory: [],
      },
    });
    expect(detectDecisionPause(before, comEntrevista)?.reason).toBe('entrevista');
    expect(pendingDecisionNow(comEntrevista)?.reason).toBe('entrevista');

    const comum = state({ currentWeek: 11, allFixtures: [fixture({ id: 'fx-2', week: 11, awayClubId: 'outro' })] });
    expect(detectDecisionPause(before, comum)).toBeNull();
    expect(pendingDecisionNow(state())).toBeNull();
  });
});

describe('save antigo migra p/ Onda C sem perder carreira', () => {
  it('story nasce dos campos legados e preserva o resto', () => {
    const migrated = migratePersistedState({
      mode: 'player', seasonYear: 2027, currentWeek: 20, generation: 1,
      playerProfile: {
        name: 'Davi', clubId: 'meu', squadChemistry: 71, coachTrust: 44,
        fanApproval: 82, bankBalance: 12345,
      },
      clubs: { meu: { id: 'meu', name: 'Clube meu' } },
    }, 1) as { careerStory: { relationships: Record<string, number>; chaptersUnlocked: unknown[]; objectiveStars: number }; playerProfile: { bankBalance: number }; seasonYear: number };
    expect(migrated.careerStory.relationships).toEqual({
      elenco: 71, tecnico: 44, torcida: 82, diretoria: 60,
    });
    expect(migrated.careerStory.chaptersUnlocked).toEqual([]);
    expect(migrated.playerProfile.bankBalance).toBe(12345);
    expect(migrated.seasonYear).toBe(2027);
  });

  it('story existente é saneada, não apagada', () => {
    const migrated = migratePersistedState({
      mode: 'manager', seasonYear: 2026, currentWeek: 5,
      managerProfile: { name: 'Prof', clubId: 'meu', boardConfidence: 33, fansConfidence: 55, squadMorale: 48 },
      clubs: { meu: { id: 'meu', name: 'Clube meu' } },
      careerStory: {
        relationships: { elenco: 140, tecnico: -5, torcida: 55, diretoria: 33 },
        chaptersUnlocked: [{ id: 'base', seasonYear: 2026, week: 1 }],
        objectiveStars: 7,
      },
    }, 1) as { careerStory: { relationships: Record<string, number>; chaptersUnlocked: unknown[]; objectiveStars: number }; playerProfile: { bankBalance: number }; seasonYear: number };
    expect(migrated.careerStory.relationships.elenco).toBe(100);
    expect(migrated.careerStory.relationships.tecnico).toBe(0);
    expect(migrated.careerStory.chaptersUnlocked).toHaveLength(1);
    expect(migrated.careerStory.objectiveStars).toBe(7);
  });
});

describe('integração na store (carreira real)', () => {
  it('avançar semana cria story, capítulos e move relações; até-decisão pausa', async () => {
    let s = 12345;
    const spy = vi.spyOn(Math, 'random').mockImplementation(() => {
      s = (s * 1103515245 + 12345) % 2147483648;
      return s / 2147483648;
    });
    try {
      const store = useGameStore.getState();
      store.setPlanTier('pro');
      store.startPlayerCareer({
        name: 'Teste Onda C', nickname: 'Teste', age: 19, position: 'ATA', clubId: 'fla',
      });
      useGameStore.getState().advanceWeek();
      const afterWeek = useGameStore.getState();
      expect(afterWeek.careerStory).toBeDefined();
      expect(afterWeek.careerStory!.relationships.torcida).toBeGreaterThanOrEqual(0);
      expect(afterWeek.careerStory!.chaptersUnlocked.map((c) => c.id)).toContain('base');
      expect(afterWeek.playerProfile?.fanApproval).toBe(afterWeek.careerStory!.relationships.torcida);

      // Se nasceu entrevista da estreia, responder aplica o trade-off.
      const pending = afterWeek.careerStory!.pendingInterview;
      if (pending) {
        const res = useGameStore.getState().answerInterview(pending.options[0].id);
        expect(res.success).toBe(true);
        expect(useGameStore.getState().careerStory!.pendingInterview).toBeUndefined();
        expect(useGameStore.getState().careerStory!.interviewHistory).toHaveLength(1);
      }

      const result = await useGameStore.getState().simulateUntilDecision();
      expect(result).not.toBeNull();
      expect(result!.pause).toBeDefined();
      expect(useGameStore.getState().careerStory!.lastDecisionPause?.reason).toBe(result!.pause!.reason);
      expect(useGameStore.getState().seasonSkipProgress).toBeNull();
    } finally {
      spy.mockRestore();
    }
  }, 120000);
});
