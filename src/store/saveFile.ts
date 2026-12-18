// ==============================================================================
// BOLA NA REDE: CARREIRA - SAVE SEGURO (src/store/saveFile.ts)
// Versionamento/migração do persist, exportação/importação JSON da carreira
// com validação (zod) e storage comprimido. Lógica pura e testável: nada aqui
// importa a store, para não criar ciclo e permitir testes unitários leves.
// ==============================================================================

import { z } from 'zod';
import LZString from 'lz-string';

/** Chave do localStorage onde o zustand/persist grava a carreira. */
export const SAVE_STORAGE_KEY = 'bola-na-rede-storage';
/** Backup local da carreira anterior, gravado antes de cada importação. */
export const SAVE_BACKUP_KEY = 'bola-na-rede-storage-backup';
/**
 * Versão atual do formato persistido.
 * Saves antigos (antes deste versionamento) foram gravados sem `version`
 * nas opções do persist, ou seja, com `version: 0` no JSON. Ao subir para 1,
 * o zustand chama `migratePersistedState(state, 0)` e regrava como v1.
 */
export const SAVE_VERSION = 1;

const SAVE_APP_ID = 'bola-na-rede';
const SAVE_KIND = 'career-save';
/** Teto generoso: o mundo completo passa de 10 MB em JSON puro. */
export const MAX_SAVE_FILE_BYTES = 64 * 1024 * 1024;

/**
 * Flags de modal aberto: estado transitório de UI. Não fazem parte da
 * carreira, não vão para o arquivo exportado nem sobrevivem a um reload
 * (evita reabrir modal fantasma ao voltar para o jogo).
 */
const TRANSIENT_KEYS = [
  'promotionModalOpen',
  'seasonSummaryModalOpen',
  'nationalTeamModalOpen',
  'roundResultModalOpen',
  'yearSummaryModalOpen',
  'seasonSkipProgress',
] as const;

type UnknownRecord = Record<string, unknown>;

function isPlainRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Remove funções (actions da store) e flags transitórias, mantendo todo o
 * restante intacto. Usado no `partialize` do persist e na exportação.
 */
export function stripTransientState(state: UnknownRecord): UnknownRecord {
  const clean: UnknownRecord = {};
  for (const [key, value] of Object.entries(state)) {
    if (typeof value === 'function') continue;
    if ((TRANSIENT_KEYS as readonly string[]).includes(key)) continue;
    clean[key] = value;
  }
  return clean;
}

/**
 * Migração do save persistido. Regra de ouro: nunca descartar carreira.
 * - v0 (formato atual em produção) -> v1: mesmo conteúdo, só remove flags
 *   transitórias de modal e preenche padrões de campos que saves muito
 *   antigos podem não ter. Nenhum campo existente é alterado.
 * - Versão futura (save de uma build mais nova aberto numa antiga): devolve
 *   como está, preservando os dados em vez de apagar.
 * - Conteúdo corrompido (não é objeto): devolve {} e a store parte dos
 *   padrões; o texto bruto corrompido fica guardado pelo storage (abaixo).
 */
export function migratePersistedState(persistedState: unknown, version: number): UnknownRecord {
  if (!isPlainRecord(persistedState)) return {};

  const migrated = stripTransientState(persistedState);
  // Save de versão futura (build mais nova): preserva como veio, sem defaults.
  if (typeof version === 'number' && version > SAVE_VERSION) {
    return migrated;
  }
  // Onda A: qualidade gráfica — save antigo (qualquer versão) ganha 'auto'
  // sem tocar em nenhum outro campo da carreira.
  if (!['auto', 'basico', 'equilibrado', 'alto', 'ultra'].includes(String(migrated.graphicsQuality))) {
    migrated.graphicsQuality = 'auto';
  }
  // Onda B: cartas de lenda + acumulador de treino. Save antigo ganha os
  // padrões sem tocar na carreira; nota média acima de 10 (bug da estreia)
  // é saneada p/ o teto real.
  if (!Array.isArray(migrated.unlockedLegendCardIds)) migrated.unlockedLegendCardIds = [];
  if (isPlainRecord(migrated.playerProfile)) {
    const profile = migrated.playerProfile as UnknownRecord;
    if (!isPlainRecord(profile.trainingProgress)) profile.trainingProgress = {};
    if (!isPlainRecord(profile.careerRecords)) {
      profile.careerRecords = {
        hatTricks: 0, derbyPlayed: 0, derbyWins: 0,
        invincibleStreak: 0, bestInvincibleStreak: 0,
        promotedToSenior: profile.isYouthTeam === false,
      };
    }
    // Freestyle: só saneia se presente (save antigo intacto).
    if (profile.freestyle !== undefined) {
      if (isPlainRecord(profile.freestyle)) {
        const f = profile.freestyle as UnknownRecord;
        const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0);
        profile.freestyle = {
          bestScore: num(f.bestScore), bestChain: num(f.bestChain), sessions: num(f.sessions),
          totalTricks: num(f.totalTricks), shells: num(f.shells), battleWins: num(f.battleWins),
          lastSessionId: typeof f.lastSessionId === 'string' ? f.lastSessionId : undefined,
          lastRewardWeek: typeof f.lastRewardWeek === 'number' ? f.lastRewardWeek : undefined,
          lastRewardSeasonYear: typeof f.lastRewardSeasonYear === 'number' ? f.lastRewardSeasonYear : undefined,
          celebrationId: typeof f.celebrationId === 'string' ? f.celebrationId.slice(0, 40) : undefined,
        };
      } else {
        delete profile.freestyle;
      }
    }
    if (isPlainRecord(profile.stats) && typeof profile.stats.averageRating === 'number') {
      profile.stats.averageRating = Math.max(0, Math.min(10, profile.stats.averageRating));
    }
  }
  if (isPlainRecord(migrated.managerProfile)) {
    const manager = migrated.managerProfile as UnknownRecord;
    if (!isPlainRecord(manager.careerRecords)) {
      manager.careerRecords = { derbyPlayed: 0, derbyWins: 0, invincibleStreak: 0, bestInvincibleStreak: 0 };
    }
  }
  // Onda C: história da carreira. Save antigo ganha a story derivada dos
  // campos de relação que já existiam — nenhum valor da carreira muda.
  {
    const clampMeter = (v: unknown, fallback: number) =>
      typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : fallback;
    const story = isPlainRecord(migrated.careerStory) ? migrated.careerStory : undefined;
    const rel = story && isPlainRecord(story.relationships) ? story.relationships : undefined;
    const player = isPlainRecord(migrated.playerProfile) ? migrated.playerProfile : undefined;
    const manager = isPlainRecord(migrated.managerProfile) ? migrated.managerProfile : undefined;
    const isManager = migrated.mode === 'manager' && manager;
    migrated.careerStory = {
      relationships: {
        elenco: clampMeter(rel?.elenco, isManager
          ? clampMeter(manager.squadMorale ?? manager.entrosamento, 65)
          : clampMeter(player?.squadChemistry, 65)),
        tecnico: clampMeter(rel?.tecnico, isManager
          ? clampMeter(manager.tacticalFamiliarity, 60)
          : clampMeter(player?.coachTrust ?? player?.relationshipManager, 65)),
        torcida: clampMeter(rel?.torcida, isManager
          ? clampMeter(manager.fanApproval ?? manager.fansConfidence, 70)
          : clampMeter(player?.fanApproval ?? player?.relationshipFans, 60)),
        diretoria: clampMeter(rel?.diretoria, isManager
          ? clampMeter(manager.boardTrust ?? manager.boardConfidence, 65)
          : clampMeter(player?.boardRelationship, 60)),
      },
      lastRelationshipChange: story?.lastRelationshipChange,
      chaptersUnlocked: Array.isArray(story?.chaptersUnlocked) ? story.chaptersUnlocked : [],
      objectiveHistory: Array.isArray(story?.objectiveHistory) ? story.objectiveHistory : [],
      objectiveStars: typeof story?.objectiveStars === 'number' ? story.objectiveStars : 0,
      pendingInterview: story?.pendingInterview,
      interviewHistory: Array.isArray(story?.interviewHistory) ? story.interviewHistory : [],
      lastDecisionPause: story?.lastDecisionPause,
    };
  }

  if (version < 1) {
    const defaults: UnknownRecord = {
      generation: 1,
      newsFeed: [],
      trophies: [],
      controversyHistory: [],
      dilemmaHistory: [],
      recentDilemmaIds: [],
      recentNewsTemplates: [],
      recentCommentaryIds: [],
      flashMissions: [],
      completedFlashMissionsLastMatch: [],
      equippedBallId: 'classic_capotao',
      ownedBallIds: ['classic_capotao'],
    };
    for (const [key, value] of Object.entries(defaults)) {
      if (migrated[key] === undefined) migrated[key] = value;
    }
  }

  return migrated;
}

// ---------------------------------------------------------------------------
// Storage comprimido (mundo com centenas de clubes passa de 10 MB em JSON
// puro e estouraria a cota do localStorage). Lê save antigo sem compressão.
// ---------------------------------------------------------------------------

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

/**
 * Pausa temporária da gravação do persist. Usada ao simular a temporada
 * inteira: sem isso, cada uma das ~48 semanas serializaria e comprimiria
 * o mundo inteiro (MBs) no localStorage, travando o celular. Quem pausa
 * é responsável por despausar e forçar uma gravação final.
 */
let persistPaused = false;
export function setPersistPaused(paused: boolean): void {
  persistPaused = paused;
}
export function isPersistPaused(): boolean {
  return persistPaused;
}

/**
 * Storage do zustand/persist recebendo o objeto (não a string): permite
 * pular a serialização inteira enquanto pausado. Com createJSONStorage, o
 * JSON.stringify do mundo todo acontecia ANTES do setItem — pausar só a
 * gravação não economizava nada na simulação da temporada.
 */
let pendingPersist: { write: () => void } | null = null;
let persistTimer: ReturnType<typeof setTimeout> | null = null;
let flushHooked = false;
/** Força a gravação pendente agora (fim de simulação, troca de tela). */
export function flushPersistStorage(): void {
  if (persistTimer) { clearTimeout(persistTimer); persistTimer = null; }
  const pending = pendingPersist; pendingPersist = null;
  if (pending && !persistPaused) pending.write();
}

export function createCompressedPersistStorage(getStorage: () => StorageLike) {
  const stringStorage = createCompressedStorage(getStorage);
  if (!flushHooked && typeof window !== 'undefined') {
    flushHooked = true;
    const flush = () => flushPersistStorage();
    window.addEventListener('pagehide', flush);
    window.addEventListener('beforeunload', flush);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
  }
  return {
    getItem: (name: string): { state: unknown; version?: number } | null => {
      const raw = stringStorage.getItem(name);
      if (!raw) return null;
      try {
        return JSON.parse(raw) as { state: unknown; version?: number };
      } catch {
        return null;
      }
    },
    setItem: (name: string, value: { state: unknown; version?: number }): void => {
      if (persistPaused) return;
      // Coalesce: serializar+comprimir o mundo inteiro (>10 MB) a cada clique
      // congelava o celular. Junta rajadas e grava 800ms depois do último set.
      pendingPersist = { write: () => stringStorage.setItem(name, JSON.stringify(value)) };
      if (persistTimer) clearTimeout(persistTimer);
      persistTimer = setTimeout(() => { persistTimer = null; flushPersistStorage(); }, 800);
    },
    removeItem: (name: string): void => {
      stringStorage.removeItem(name);
    },
  };
}

export function createCompressedStorage(getStorage: () => StorageLike) {
  return {
    getItem: (name: string): string | null => {
      const storage = getStorage();
      const raw = storage.getItem(name);
      if (!raw) return null;
      if (!raw.startsWith('LZ:')) return raw; // save antigo, sem compressão
      const decompressed = LZString.decompressFromUTF16(raw.slice(3));
      // O LZ não detecta corrupção: texto truncado/adulterado descomprime
      // para lixo em vez de null. O payload do persist é sempre um objeto
      // JSON, então qualquer outra coisa é save corrompido.
      if (decompressed && decompressed.trimStart().startsWith('{')) return decompressed;
      // Save corrompido: guarda o bruto para eventual resgate manual e
      // devolve null para o jogo abrir limpo em vez de travar no boot.
      try {
        storage.setItem(`${name}:corrupt-backup`, raw);
      } catch {
        /* sem cota para o resgate; segue o jogo */
      }
      return null;
    },
    setItem: (name: string, value: string): void => {
      if (persistPaused) return;
      const storage = getStorage();
      try {
        storage.setItem(name, 'LZ:' + LZString.compressToUTF16(value));
      } catch {
        // Cota cheia: tenta sem compressão antes de desistir.
        try {
          storage.setItem(name, value);
        } catch {
          /* save segue em memória nesta sessão */
        }
      }
    },
    removeItem: (name: string): void => {
      getStorage().removeItem(name);
    },
  };
}

// ---------------------------------------------------------------------------
// Exportação / importação JSON da carreira
// ---------------------------------------------------------------------------

const profileSchema = z.looseObject({
  name: z.string().min(1),
  clubId: z.string().min(1),
});

/**
 * Valida só o esqueleto que o jogo precisa para não quebrar ao abrir.
 * `looseObject` preserva todos os demais campos da carreira (o zod, por
 * padrão, descartaria chaves desconhecidas e destruiria o save).
 */
const careerStateSchema = z
  .looseObject({
    mode: z.enum(['player', 'manager']),
    seasonYear: z.number().int().min(2000).max(2200),
    currentWeek: z.number().int().min(1).max(60),
    generation: z.number().int().min(1).optional(),
    clubs: z
      .record(z.string(), z.looseObject({ id: z.string().min(1), name: z.string().min(1) }))
      .refine((clubs) => Object.keys(clubs).length > 0, 'a lista de clubes está vazia'),
    leagues: z.record(z.string(), z.unknown()),
    allFixtures: z.array(z.unknown()),
    playerProfile: profileSchema.optional(),
    managerProfile: profileSchema.optional(),
    newsFeed: z.array(z.unknown()).optional(),
    trophies: z.array(z.unknown()).optional(),
  })
  .refine(
    (state) =>
      (!state.playerProfile || Boolean(state.clubs[state.playerProfile.clubId])) &&
      (!state.managerProfile || Boolean(state.clubs[state.managerProfile.clubId])),
    'o clube do perfil não existe neste save',
  );

const saveEnvelopeSchema = z.looseObject({
  app: z.literal(SAVE_APP_ID),
  kind: z.literal(SAVE_KIND),
  saveVersion: z.number().int().min(0),
  exportedAt: z.string().optional(),
  state: z.unknown(),
});

export interface SaveSummary {
  name: string;
  modeLabel: string;
  clubName: string;
  seasonYear: number;
  currentWeek: number;
}

export type ParseSaveResult =
  | {
      ok: true;
      state: UnknownRecord;
      saveVersion: number;
      exportedAt?: string;
      source: 'envelope' | 'persist' | 'bare';
      summary: SaveSummary;
    }
  | { ok: false; error: string };

export function summarizeSave(state: UnknownRecord): SaveSummary {
  const profile = (state.mode === 'manager' ? state.managerProfile : state.playerProfile) as
    | { name?: string; clubId?: string }
    | undefined;
  const clubs = isPlainRecord(state.clubs) ? state.clubs : {};
  const club = profile?.clubId ? (clubs[profile.clubId] as { name?: string } | undefined) : undefined;
  return {
    name: profile?.name ?? 'Carreira sem perfil',
    modeLabel: state.mode === 'manager' ? 'Modo Treinador' : 'Modo Jogador',
    clubName: club?.name ?? 'clube desconhecido',
    seasonYear: typeof state.seasonYear === 'number' ? state.seasonYear : 0,
    currentWeek: typeof state.currentWeek === 'number' ? state.currentWeek : 0,
  };
}

/** Serializa a carreira atual no formato de arquivo exportável. */
export function serializeSaveFile(state: UnknownRecord, exportedAt: Date = new Date()): string {
  return JSON.stringify({
    app: SAVE_APP_ID,
    kind: SAVE_KIND,
    saveVersion: SAVE_VERSION,
    exportedAt: exportedAt.toISOString(),
    state: stripTransientState(state),
  });
}

export function saveFileName(prefix: string, date: Date = new Date()): string {
  const day = date.toISOString().slice(0, 10);
  return `${prefix}-${day}.json`;
}

const FIELD_LABELS: Record<string, string> = {
  mode: 'modo de jogo (jogador/treinador)',
  seasonYear: 'ano da temporada',
  currentWeek: 'semana atual',
  generation: 'geração da carreira',
  clubs: 'lista de clubes',
  leagues: 'ligas',
  allFixtures: 'calendário de jogos',
  playerProfile: 'perfil do jogador',
  managerProfile: 'perfil do treinador',
  newsFeed: 'notícias',
  trophies: 'troféus',
};

function friendlySchemaError(error: z.ZodError): string {
  const issue = error.issues[0];
  if (!issue) return 'Este arquivo não é um save válido do Bola na Rede.';
  if (issue.code === 'custom' && issue.message) {
    return `Save inválido: ${issue.message}. Sua carreira atual não foi alterada.`;
  }
  const field = String(issue.path[0] ?? '');
  const label = FIELD_LABELS[field] ?? field;
  return label
    ? `Save inválido: o campo "${label}" está faltando ou corrompido. Sua carreira atual não foi alterada.`
    : 'Este arquivo não é um save válido do Bola na Rede. Sua carreira atual não foi alterada.';
}

/**
 * Lê e valida um arquivo de save. Aceita o formato exportado pelo jogo
 * (envelope), o formato bruto do persist (`{ state, version }`) e o estado
 * puro, para resgatar saves copiados manualmente do navegador.
 * Nunca lança: erro volta como mensagem amigável em português.
 */
export function parseSaveFile(text: string): ParseSaveResult {
  if (text.length > MAX_SAVE_FILE_BYTES) {
    return { ok: false, error: 'Arquivo grande demais para ser um save do Bola na Rede.' };
  }

  // Backup local gravado como cópia crua do persist vem comprimido (LZ:).
  let jsonText = text;
  if (jsonText.startsWith('LZ:')) {
    const decompressed = LZString.decompressFromUTF16(jsonText.slice(3));
    if (!decompressed) {
      return { ok: false, error: 'Este backup está corrompido. Sua carreira atual não foi alterada.' };
    }
    jsonText = decompressed;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return {
      ok: false,
      error: 'Não consegui ler este arquivo: ele não é um JSON válido. Exporte a carreira pelo botão "Exportar carreira" e tente de novo.',
    };
  }

  if (!isPlainRecord(parsed)) {
    return { ok: false, error: 'Este arquivo não é um save do Bola na Rede.' };
  }

  let rawState: unknown;
  let saveVersion = 0;
  let exportedAt: string | undefined;
  let source: 'envelope' | 'persist' | 'bare';

  if ('app' in parsed || 'kind' in parsed) {
    const envelope = saveEnvelopeSchema.safeParse(parsed);
    if (!envelope.success) {
      return {
        ok: false,
        error: 'Este arquivo não é um save exportado do Bola na Rede (cabeçalho inválido). Sua carreira atual não foi alterada.',
      };
    }
    rawState = envelope.data.state;
    saveVersion = envelope.data.saveVersion;
    exportedAt = envelope.data.exportedAt;
    source = 'envelope';
  } else if (isPlainRecord(parsed.state) && typeof parsed.version === 'number') {
    rawState = parsed.state;
    saveVersion = parsed.version;
    source = 'persist';
  } else {
    rawState = parsed;
    source = 'bare';
  }

  // Saves antigos passam pela mesma migração do boot antes de validar.
  const migrated = migratePersistedState(rawState, saveVersion);
  const validated = careerStateSchema.safeParse(migrated);
  if (!validated.success) {
    return { ok: false, error: friendlySchemaError(validated.error) };
  }

  const state = stripTransientState(validated.data as UnknownRecord);
  return { ok: true, state, saveVersion, exportedAt, source, summary: summarizeSave(state) };
}

/**
 * Monta o objeto para `useGameStore.setState(...)` na importação: entra o
 * save importado e limpa (`undefined`) qualquer campo de dados da carreira
 * atual que não exista no arquivo — sem isso, ex.: importar um save de
 * jogador manteria o `managerProfile` antigo grudado. Actions (funções)
 * nunca são tocadas.
 */
export function buildReplacementState(current: UnknownRecord, imported: UnknownRecord): UnknownRecord {
  const replacement: UnknownRecord = {};
  for (const [key, value] of Object.entries(current)) {
    if (typeof value === 'function') continue;
    if (!(key in imported)) replacement[key] = undefined;
  }
  return { ...replacement, ...stripTransientState(imported) };
}
