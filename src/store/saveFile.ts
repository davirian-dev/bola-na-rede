// ==============================================================================
// BOLA NA REDE: CARREIRA - SAVE SEGURO (src/store/saveFile.ts)
// Versionamento/migração do persist, exportação/importação JSON da carreira
// com validação (zod) e storage comprimido. Lógica pura e testável: nada aqui
// importa a store, para não criar ciclo e permitir testes unitários leves.
// ==============================================================================

import { z } from 'zod';
import LZString from 'lz-string';
import { normalizeOusadia } from '@/engine/ousadia';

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
/** Teto do JSON já descomprimido: save real tem poucos MB; acima disso é
 *  bomba LZ (arquivo pequeno que explode na memória) e é recusado. */
export const MAX_DECOMPRESSED_SAVE_CHARS = 32 * 1024 * 1024;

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
  return slimDuplicatedFixtures(clean);
}

/**
 * O save tinha os jogos TRIPLICADOS: allFixtures (9,2 MB jogado) +
 * leagues[].fixtures (7,3 MB) + sub20/copa fixtures. Persistir só
 * allFixtures e reconstruir as cópias na leitura (migrate) corta ~9 MB
 * do JSON — descomprimir/parse no celular era o "Aquecendo" eterno.
 * Detalhe de jogo alheio (artilheiro/cartão/nota de 466 clubes) também
 * sai: placar e vencedor ficam, topScorers já guarda a artilharia.
 */
function slimDuplicatedFixtures(state: UnknownRecord): UnknownRecord {
  const out = { ...state };
  const profile = (isPlainRecord(out.playerProfile) ? out.playerProfile
    : isPlainRecord(out.managerProfile) ? out.managerProfile : undefined) as
    | { clubId?: string } | undefined;
  const userClubId = profile?.clubId;
  if (Array.isArray(out.allFixtures)) {
    out.allFixtures = out.allFixtures.map((f) => {
      if (!isPlainRecord(f) || !f.isPlayed) return f;
      if (userClubId && (f.homeClubId === userClubId || f.awayClubId === userClubId)) return f;
      const { scorers, cards, offsides, ratings, ...rest } = f;
      void scorers; void cards; void offsides; void ratings;
      return rest;
    });
  }
  if (isPlainRecord(out.leagues)) {
    const leagues: UnknownRecord = {};
    for (const [key, league] of Object.entries(out.leagues)) {
      leagues[key] = isPlainRecord(league) && Array.isArray(league.fixtures) ? { ...league, fixtures: [] } : league;
    }
    out.leagues = leagues;
  }
  if (isPlainRecord(out.copaDoBrasil)) out.copaDoBrasil = { ...out.copaDoBrasil, fixtures: [] };
  if (isPlainRecord(out.sub20Tournament)) out.sub20Tournament = { ...out.sub20Tournament, fixtures: [] };
  return out;
}

/** Reconstrói leagues/copa/sub20 fixtures a partir de allFixtures. */
export function rebuildDuplicatedFixtures(state: UnknownRecord): UnknownRecord {
  const fixtures = Array.isArray(state.allFixtures) ? state.allFixtures.filter(isPlainRecord) : [];
  if (!fixtures.length) return state;
  const out = { ...state };
  if (isPlainRecord(out.leagues)) {
    const leagues: UnknownRecord = {};
    for (const [key, league] of Object.entries(out.leagues)) {
      if (!isPlainRecord(league)) { leagues[key] = league; continue; }
      const existing = Array.isArray(league.fixtures) ? league.fixtures : null;
      leagues[key] = !existing || existing.length ? league : {
        ...league,
        fixtures: fixtures.filter((f) => f.division === league.division && f.competition !== 'copa_brasil' && f.competition !== 'sub_20'),
      };
    }
    out.leagues = leagues;
  }
  if (isPlainRecord(out.copaDoBrasil) && !(Array.isArray(out.copaDoBrasil.fixtures) && out.copaDoBrasil.fixtures.length)) {
    out.copaDoBrasil = { ...out.copaDoBrasil, fixtures: fixtures.filter((f) => f.competition === 'copa_brasil') };
  }
  if (isPlainRecord(out.sub20Tournament) && !(Array.isArray(out.sub20Tournament.fixtures) && out.sub20Tournament.fixtures.length)) {
    out.sub20Tournament = { ...out.sub20Tournament, fixtures: fixtures.filter((f) => f.competition === 'sub_20') };
  }
  return out;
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
  // S1: save com os dois perfis — o do modo errado sai, senão salário/
  // evolução de jogador roda na carreira de técnico (e vice-versa).
  if (migrated.mode === 'manager') delete migrated.playerProfile;
  if (migrated.mode === 'player') delete migrated.managerProfile;
  // Save de versão futura (build mais nova): preserva como veio, sem defaults.
  if (typeof version === 'number' && version > SAVE_VERSION) {
    return migrated;
  }
  // P0 21/12: siglas duplicadas no Brasil A–D (DGX x DGX na Série D e
  // pares que colidiam após acesso/rebaixamento). Save antigo guarda a
  // sigla velha no clube; corrige por id só se ainda for a sigla duplicada
  // (sigla editada no Editor PRO fica como a pessoa deixou).
  if (isPlainRecord(migrated.clubs)) {
    const SIGLA_CORRIGIDA: Record<string, [string, string]> = {
      decisao_goiana: ['DGX', 'DGO'], democrata_gv: ['DGX', 'DGV'],
      laguna: ['LAG', 'LGN'], manauara: ['MAN', 'MNA'],
      maracana_ce: ['MAR', 'MCE'], marica: ['MAR', 'MRC'], maringa: ['MAR', 'MGA'],
      porto_ba: ['POR', 'PBA'], port_rj: ['POR', 'PRJ'],
      sampaio_correa: ['SCX', 'SAM'], sampaio_correa_rj: ['SCX', 'SRJ'],
      santa_catarina: ['SCX', 'SCA'], sanfe: ['SCX', 'SCZ'],
      sao_jose_rs: ['SJX', 'SJR'], sao_joseense: ['SJX', 'SJS'],
      trem_ap: ['TRE', 'TRM'], america_rj: ['AME', 'ARJ'],
      botafogo_pb: ['BOT', 'BPB'], capital_df: ['CAP', 'CDF'],
      ferroviario: ['FER', 'FCE'], fluminense_pi: ['FLU', 'FPI'],
      goiatuba: ['GOI', 'GTB'], guapore: ['GUA', 'GPO'],
      operario_ms: ['OPE', 'OMS'], vitoria_es: ['VIT', 'VES'],
    };
    for (const [clubId, [antiga, nova]] of Object.entries(SIGLA_CORRIGIDA)) {
      const club = migrated.clubs[clubId];
      if (isPlainRecord(club) && club.shortName === antiga) club.shortName = nova;
    }
  }
  // Onda A: qualidade gráfica — save antigo (qualquer versão) ganha 'auto'
  // sem tocar em nenhum outro campo da carreira.
  if (!['auto', 'basico', 'equilibrado', 'alto', 'ultra'].includes(String(migrated.graphicsQuality))) {
    migrated.graphicsQuality = 'auto';
  }
  // Resenha: save antigo ganha 'completa' (pedido do Davi); valor inválido saneia.
  if (!['completa', 'sem-palavrao'].includes(String(migrated.languageMode))) {
    migrated.languageMode = 'completa';
  }
  // Essencial/presets: save antigo ganha 'essencial'; valor inválido saneia.
  if (!['essencial', 'carreira', 'rapido', 'tecnico', 'amigos', 'completo'].includes(String(migrated.navPreset))) {
    migrated.navPreset = 'essencial';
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
    // Ousadia/Gamebreaker: save antigo sem o campo fica intacto (a leitura
    // normaliza pra 0); valor presente corrompido/fora da faixa saneia.
    if (profile.ousadiaBar !== undefined) profile.ousadiaBar = normalizeOusadia(profile.ousadiaBar);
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

  return rebuildDuplicatedFixtures(migrated);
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
/** Falha de gravação (cota) não pode ser invisível: banner ouve este evento. */
export const PERSIST_FAILURE_EVENT = 'bola-na-rede:persist-failure';
let persistFailure = false;
export function hasPersistFailure(): boolean { return persistFailure; }
function markPersistFailure(failed: boolean): void {
  if (persistFailure === failed) return;
  persistFailure = failed;
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(PERSIST_FAILURE_EVENT, { detail: { failed } }));
}
let persistTimer: ReturnType<typeof setTimeout> | null = null;
let flushHooked = false;
/** Força a gravação pendente agora (fim de simulação, troca de tela). */
export function flushPersistStorage(): void {
  if (persistTimer) { clearTimeout(persistTimer); persistTimer = null; }
  const pending = pendingPersist; pendingPersist = null;
  if (pending && !persistPaused) pending.write();
}

/**
 * Descarta a gravação pendente SEM gravar. Só p/ apagar a carreira ativa:
 * sem isto, o timer de 800ms (ou o flush de pagehide/beforeunload)
 * regravava a chave principal logo depois da exclusão e a carreira
 * apagada ressuscitava no reload. Nunca usar ao apagar slot inativo —
 * a gravação pendente é da carreira ativa e descartá-la perderia progresso.
 */
export function cancelPendingPersist(): void {
  if (persistTimer) { clearTimeout(persistTimer); persistTimer = null; }
  pendingPersist = null;
}

export function createCompressedPersistStorage(getStorage: () => StorageLike) {
  const stringStorage = createCompressedStorage(getStorage);
  let mountedSlot: number | null = null;
  try {
    mountedSlot = readActiveSlot(getStorage());
  } catch { /* sem storage no SSR */ }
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
      pendingPersist = {
        write: () => {
          try {
            if (mountedSlot !== null && name === SAVE_STORAGE_KEY) {
              const currentSlot = readActiveSlot(getStorage());
              if (currentSlot !== mountedSlot) return;
            }
          } catch { /* segue */ }
          stringStorage.setItem(name, JSON.stringify(value));
        },
      };
      if (persistTimer) clearTimeout(persistTimer);
      persistTimer = setTimeout(() => {
        persistTimer = null;
        const idle = typeof window !== 'undefined' ? (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => void }).requestIdleCallback : undefined;
        if (idle) idle(() => flushPersistStorage(), { timeout: 2000 });
        else flushPersistStorage();
      }, 800);
    },
    removeItem: (name: string): void => {
      stringStorage.removeItem(name);
    },
  };
}

/** Safari/ITP apaga storage sem uso: pede persistência no 1º save (1x/sessão). */
let persistRequested = false;
export function requestPersistentStorageOnce(): void {
  if (persistRequested || typeof navigator === 'undefined') return;
  persistRequested = true;
  try {
    void navigator.storage?.persist?.().catch(() => undefined);
  } catch { /* sem suporte: segue o jogo */ }
}

/**
 * O bruto gravado é um save legível? LZ truncado/adulterado descomprime
 * para lixo (o LZ não detecta corrupção) e JSON puro inválido também é
 * corrupção — antes o segundo caso passava direto e o dashboard ficava
 * em "Carregando carreira..." infinito (P0 auditoria 21/12).
 */
export function isCorruptRawSave(raw: string | null | undefined): boolean {
  if (!raw) return false;
  try {
    const json = raw.startsWith('LZ:') ? LZString.decompressFromUTF16(raw.slice(3)) : raw;
    if (!json || json.length > MAX_DECOMPRESSED_SAVE_CHARS) return true;
    if (!json.trimStart().startsWith('{')) return true;
    const parsed: unknown = JSON.parse(json);
    return !isPlainRecord(parsed);
  } catch {
    return true;
  }
}

let lastCorruptCheckRaw: string | null = null;
let lastCorruptCheckResult = false;
function isCorruptRawSaveCached(raw: string | null): boolean {
  if (raw === lastCorruptCheckRaw) return lastCorruptCheckResult;
  lastCorruptCheckRaw = raw;
  lastCorruptCheckResult = isCorruptRawSave(raw);
  return lastCorruptCheckResult;
}

export function createCompressedStorage(getStorage: () => StorageLike) {
  return {
    getItem: (name: string): string | null => {
      const storage = getStorage();
      const raw = storage.getItem(name);
      if (!raw) return null;
      if (isCorruptRawSave(raw)) {
        // Save corrompido: guarda o bruto p/ resgate e devolve null. A UI
        // (dashboard) mostra a tela de recuperação — nunca some em silêncio
        // nem trava no carregando: a chave principal fica intacta até a
        // pessoa escolher recuperar/quarentenar (ver inspectMainSave).
        try {
          if (!storage.getItem(`${name}:corrupt-backup`)) {
            storage.setItem(`${name}:corrupt-backup`, raw);
          }
        } catch {
          /* sem cota para o resgate; a chave principal continua intacta */
        }
        return null;
      }
      return raw.startsWith('LZ:') ? LZString.decompressFromUTF16(raw.slice(3)) : raw;
    },
    setItem: (name: string, value: string): void => {
      if (persistPaused) return;
      const storage = getStorage();
      // Nunca sobrescrever save corrompido em silêncio: o persist do estado
      // padrão (boot sem perfil) apagava a evidência e a carreira sumia.
      // Só volta a gravar depois da quarentena/recuperação explícita.
      if (name === SAVE_STORAGE_KEY && isCorruptRawSaveCached(storage.getItem(name))) return;
      try {
        storage.setItem(name, 'LZ:' + LZString.compressToUTF16(value));
        markPersistFailure(false);
        requestPersistentStorageOnce();
      } catch {
        // Cota cheia: sem compressão é MAIOR, não adianta tentar. Avisa a UI
        // p/ pessoa exportar backup antes de fechar e perder a sessão.
        markPersistFailure(true);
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
  name: z.string().min(1).max(120),
  clubId: z.string().min(1).max(80),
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
      .refine((clubs) => Object.keys(clubs).length > 0 && Object.keys(clubs).length <= 2000, 'a lista de clubes está vazia ou grande demais'),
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
  )
  .refine(
    (state) => (state.mode === 'player' ? Boolean(state.playerProfile) : Boolean(state.managerProfile)),
    'o perfil da carreira está faltando neste save (arquivo incompleto)',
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

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const HEX_COLOR = /^#[0-9a-fA-F]{3,8}$/;

function clampNum(value: unknown, min: number, max: number): number | undefined {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(min, Math.min(max, value))
    : undefined;
}

function setClamped(obj: UnknownRecord, key: string, min: number, max: number): void {
  const clamped = clampNum(obj[key], min, max);
  if (clamped !== undefined) obj[key] = clamped;
}

function stripDangerousKeys(value: unknown, depth = 0): unknown {
  if (depth > 12 || value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((v) => stripDangerousKeys(v, depth + 1));
  const out: UnknownRecord = {};
  for (const [k, v] of Object.entries(value as UnknownRecord)) {
    if (DANGEROUS_KEYS.has(k)) continue;
    out[k] = stripDangerousKeys(v, depth + 1);
  }
  return out;
}

/**
 * Saneamento de save IMPORTADO (arquivo é dado não confiável): tetos de
 * sanidade em economia/atributos, nomes truncados, cores validadas e
 * chaves perigosas removidas. NÃO roda no boot nem na migração — save
 * legítimo do aparelho nunca é reescrito por isto.
 *
 * planTier do arquivo NUNCA concede PRO (matriz 24/12/2026): arquivo
 * importado é dado não confiável e PRO é entitlement da conta
 * (profiles.plan no Supabase), não da carreira. O saneado nasce 'free' e
 * buildReplacementState preserva o plano atual do aparelho/conta — quem
 * é PRO logado não perde, quem importou save alheio não ganha. Limite
 * honesto: editar o próprio localStorage ainda forja o PRO local de
 * visitante/offline (cache cosmético); logado, o servidor rebaixa.
 */
export function sanitizeImportedState(input: UnknownRecord): UnknownRecord {
  const state = stripDangerousKeys(input) as UnknownRecord;
  state.planTier = 'free';
  setClamped(state, 'generation', 1, 20);
  if (Array.isArray(state.trophies)) state.trophies = state.trophies.slice(0, 500);
  if (Array.isArray(state.unlockedLegendCardIds)) {
    state.unlockedLegendCardIds = [...new Set(
      state.unlockedLegendCardIds.filter((id): id is string => typeof id === 'string').map((id) => id.slice(0, 60)),
    )].slice(0, 176);
  }
  for (const key of ['playerProfile', 'managerProfile'] as const) {
    const profile = state[key];
    if (!isPlainRecord(profile)) continue;
    if (typeof profile.name === 'string') profile.name = profile.name.slice(0, 60);
    setClamped(profile, 'overall', 1, 99);
    setClamped(profile, 'potential', 1, 99);
    setClamped(profile, 'age', 12, 70);
    setClamped(profile, 'bankBalance', -1_000_000, 1_000_000_000);
    setClamped(profile, 'weeklyWage', 0, 5_000_000);
    setClamped(profile, 'reputation', 0, 100);
    if (isPlainRecord(profile.stats)) {
      for (const stat of ['matchesPlayed', 'goals', 'assists', 'cleanSheets']) {
        setClamped(profile.stats as UnknownRecord, stat, 0, 100_000);
      }
    }
    // Dashboard lê attributes.* direto: import sem attributes quebrava a tela.
    // Completa com 50 e clamp 1-99 em cada atributo conhecido/presente.
    const ATTRIBUTE_KEYS = ['pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical',
      'finishing', 'shotPower', 'attacking', 'tackling', 'positioning', 'heading', 'crossing'];
    if (!isPlainRecord(profile.attributes)) profile.attributes = {};
    const attributes = profile.attributes as UnknownRecord;
    for (const key of new Set([...ATTRIBUTE_KEYS, ...Object.keys(attributes)])) {
      attributes[key] = clampNum(attributes[key], 1, 99) ?? 50;
    }
    profile.morale = clampNum(profile.morale, 0, 100) ?? 70;
    profile.energy = clampNum(profile.energy, 0, 100) ?? 100;
  }
  if (state.onlineStats !== undefined) {
    if (!isPlainRecord(state.onlineStats)) {
      delete state.onlineStats;
    } else {
      const online = state.onlineStats;
      online.elo = clampNum(online.elo, 100, 4000) ?? 1200;
      for (const key of ['wins', 'losses', 'draws', 'winStreak', 'bestWinStreak', 'rewardsThisWeek']) {
        if (online[key] !== undefined) online[key] = clampNum(online[key], 0, 100_000) ?? 0;
      }
      if (typeof online.division === 'string') online.division = online.division.slice(0, 30);
      else delete online.division;
      if (Array.isArray(online.matchHistory)) online.matchHistory = online.matchHistory.slice(0, 20);
      else if (online.matchHistory !== undefined) delete online.matchHistory;
    }
  }
  if (isPlainRecord(state.clubs)) {
    for (const club of Object.values(state.clubs)) {
      if (!isPlainRecord(club)) continue;
      if (typeof club.name === 'string') club.name = club.name.slice(0, 60);
      setClamped(club, 'budget', -100_000_000, 2_000_000_000);
      setClamped(club, 'wageBudget', 0, 100_000_000);
      setClamped(club, 'reputation', 1, 100);
      for (const colorKey of ['primaryColor', 'secondaryColor'] as const) {
        if (club[colorKey] !== undefined && (typeof club[colorKey] !== 'string' || !HEX_COLOR.test(club[colorKey] as string))) {
          club[colorKey] = colorKey === 'primaryColor' ? '#10b981' : '#ffffff';
        }
      }
      for (const rosterKey of ['roster', 'youthRoster'] as const) {
        if (!Array.isArray(club[rosterKey])) continue;
        club[rosterKey] = (club[rosterKey] as unknown[]).slice(0, 60).map((pl) => {
          if (!isPlainRecord(pl)) return pl;
          if (typeof pl.name === 'string') pl.name = pl.name.slice(0, 60);
          setClamped(pl, 'overall', 1, 99);
          setClamped(pl, 'potential', 1, 99);
          setClamped(pl, 'age', 12, 60);
          setClamped(pl, 'marketValue', 0, 500_000_000);
          setClamped(pl, 'wage', 0, 5_000_000);
          return pl;
        });
      }
    }
  }
  return state;
}

/** Serializa a carreira atual no formato de arquivo exportável. */
export function serializeSaveFile(state: UnknownRecord, exportedAt: Date = new Date()): string {
  // planTier não viaja no arquivo: PRO é da conta (profiles.plan), não da
  // carreira exportável — importar nunca concede nem precisa carregar.
  const { planTier: _planTier, ...exported } = stripTransientState(state);
  void _planTier;
  return JSON.stringify({
    app: SAVE_APP_ID,
    kind: SAVE_KIND,
    saveVersion: SAVE_VERSION,
    exportedAt: exportedAt.toISOString(),
    state: exported,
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
    if (decompressed.length > MAX_DECOMPRESSED_SAVE_CHARS) {
      return { ok: false, error: 'Este arquivo descomprime grande demais para ser um save do Bola na Rede. Sua carreira atual não foi alterada.' };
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

  const state = sanitizeImportedState(stripTransientState(validated.data as UnknownRecord));
  return { ok: true, state, saveVersion, exportedAt, source, summary: summarizeSave(state) };
}

/**
 * Monta o objeto para `useGameStore.setState(...)` na importação: entra o
 * save importado e limpa (`undefined`) qualquer campo de dados da carreira
 * atual que não exista no arquivo — sem isso, ex.: importar um save de
 * jogador manteria o `managerProfile` antigo grudado. Actions (funções)
 * nunca são tocadas.
 *
 * planTier é exceção: entitlement não vem do arquivo (ver
 * sanitizeImportedState) nem some na importação — vale o plano atual do
 * aparelho/conta, que o sync/login reconfirma contra profiles.plan.
 */
export function buildReplacementState(current: UnknownRecord, imported: UnknownRecord): UnknownRecord {
  const replacement: UnknownRecord = {};
  for (const [key, value] of Object.entries(current)) {
    if (typeof value === 'function') continue;
    if (!(key in imported)) replacement[key] = undefined;
  }
  const next = rebuildDuplicatedFixtures({ ...replacement, ...stripTransientState(imported) });
  next.planTier = current.planTier === 'pro' ? 'pro' : 'free';
  return next;
}

// ---------------------------------------------------------------------------
// Slots de carreira (3): cada slot guarda a cópia crua do persist + meta
// leve (nome/modo/clube/semana) p/ tela de entrada não descomprimir tudo.
// Trocar de slot = copiar cru p/ chave principal e recarregar; o save
// atual nunca é apagado sem antes ir p/ o slot dele.
// ---------------------------------------------------------------------------
export const SAVE_SLOT_COUNT = 3;
export const saveSlotKey = (slot: number) => `bola-na-rede-slot-${slot}`;
export const saveSlotMetaKey = (slot: number) => `bola-na-rede-slot-${slot}-meta`;
export const ACTIVE_SLOT_KEY = 'bola-na-rede-active-slot';

export interface SaveSlotMeta extends SaveSummary { slot: number; updatedAt: string }

export function isValidSlot(slot: number): boolean {
  return Number.isInteger(slot) && slot >= 1 && slot <= SAVE_SLOT_COUNT;
}

export function readActiveSlot(storage: StorageLike): number {
  const n = Number(storage.getItem(ACTIVE_SLOT_KEY));
  return isValidSlot(n) ? n : 1;
}

export function readSlotMeta(storage: StorageLike, slot: number): SaveSlotMeta | null {
  if (!isValidSlot(slot)) return null;
  const fallback = (): SaveSlotMeta | null => {
    try {
      return storage.getItem(saveSlotKey(slot))
        ? { slot, name: 'Carreira salva', modeLabel: '', clubName: '', seasonYear: 0, currentWeek: 0, updatedAt: '' }
        : null;
    } catch { return null; }
  };
  try {
    const raw = storage.getItem(saveSlotMetaKey(slot));
    if (!raw) return fallback();
    const meta = JSON.parse(raw) as SaveSlotMeta;
    // Meta corrompida/incompleta não pode esconder carreira que existe no slot.
    if (!isPlainRecord(meta) || typeof meta.name !== 'string' || !meta.name) return fallback();
    return { ...meta, slot };
  } catch { return fallback(); }
}

export function listSlotMetas(storage: StorageLike): (SaveSlotMeta | null)[] {
  return Array.from({ length: SAVE_SLOT_COUNT }, (_, i) => readSlotMeta(storage, i + 1));
}

/** Copia o save principal atual p/ o slot (com meta). Retorna false sem save. */
export function snapshotCurrentToSlot(storage: StorageLike, slot: number, summary: SaveSummary): boolean {
  if (!isValidSlot(slot)) return false;
  const raw = storage.getItem(SAVE_STORAGE_KEY);
  if (!raw) return false;
  try {
    storage.setItem(saveSlotKey(slot), raw);
    storage.setItem(saveSlotMetaKey(slot), JSON.stringify({ ...summary, slot, updatedAt: new Date().toISOString() }));
    return true;
  } catch { return false; }
}

/** Ativa um slot existente na chave principal. Quem chama recarrega a página. */
export function activateSlot(storage: StorageLike, slot: number): boolean {
  if (!isValidSlot(slot)) return false;
  const raw = storage.getItem(saveSlotKey(slot));
  if (!raw) return false;
  try {
    storage.setItem(SAVE_STORAGE_KEY, raw);
    storage.setItem(ACTIVE_SLOT_KEY, String(slot));
    return true;
  } catch { return false; }
}

/** Prepara slot p/ carreira nova: limpa principal e marca ativo. */
export function prepareEmptySlot(storage: StorageLike, slot: number): boolean {
  if (!isValidSlot(slot)) return false;
  try {
    cancelPendingPersist();
    storage.removeItem(SAVE_STORAGE_KEY);
    storage.removeItem(saveSlotKey(slot));
    storage.removeItem(saveSlotMetaKey(slot));
    storage.setItem(ACTIVE_SLOT_KEY, String(slot));
    return true;
  } catch { return false; }
}

/** Backup JSON do conteúdo de um slot específico (não da carreira ativa). */
export function exportSlotSaveFile(storage: StorageLike, slot: number): string | null {
  if (!isValidSlot(slot)) return null;
  const raw = storage.getItem(saveSlotKey(slot));
  if (!raw) return null;
  try {
    const json = raw.startsWith('LZ:') ? LZString.decompressFromUTF16(raw.slice(3)) : raw;
    if (!json) return null;
    const parsed = JSON.parse(json) as { state?: UnknownRecord };
    const state = isPlainRecord(parsed.state) ? parsed.state : (parsed as UnknownRecord);
    return serializeSaveFile(state);
  } catch { return null; }
}

export type DeleteSlotResult =
  | { ok: true; wasActive: boolean; backupFileName?: string }
  | {
      ok: false;
      reason: 'invalid-slot' | 'empty' | 'backup-unavailable' | 'download-failed' | 'storage-error';
    };

/**
 * Apaga UM slot (cópia + meta + eventual resgate de corrupção dele) e
 * nenhum outro. Slot ativo: limpa também a chave principal e cancela a
 * gravação pendente do persist, senão o timer/flush de saída regravava a
 * carreira apagada e ela ressuscitava no reload. ACTIVE_SLOT_KEY fica
 * apontando p/ o slot agora vazio (mesma semântica de prepareEmptySlot):
 * apagar a chave faria readActiveSlot cair no padrão 1 e, com a principal
 * limpa, o slot 1 ocupado ficaria sem botão "Jogar" na tela de entrada.
 * Quem chama com wasActive=true PRECISA recarregar a página em seguida:
 * a carreira continua na memória da store e qualquer snapshot/flush
 * posterior a regravaria. Não toca SAVE_BACKUP_KEY (backup de importação/
 * simulação, sem dono de slot conhecido; restaurá-lo é ação manual).
 */
export function deleteSlot(storage: StorageLike, slot: number): DeleteSlotResult {
  if (!isValidSlot(slot)) return { ok: false, reason: 'invalid-slot' };
  let raw: string | null;
  let meta: string | null;
  try {
    raw = storage.getItem(saveSlotKey(slot));
    meta = storage.getItem(saveSlotMetaKey(slot));
  } catch {
    return { ok: false, reason: 'storage-error' };
  }
  if (!raw && !meta) return { ok: false, reason: 'empty' };
  const wasActive = readActiveSlot(storage) === slot;
  try {
    if (wasActive) cancelPendingPersist();
    storage.removeItem(saveSlotKey(slot));
    storage.removeItem(saveSlotMetaKey(slot));
    storage.removeItem(`${saveSlotKey(slot)}:corrupt-backup`);
    if (wasActive) {
      storage.removeItem(SAVE_STORAGE_KEY);
      storage.removeItem(`${SAVE_STORAGE_KEY}:corrupt-backup`);
      // Normaliza a chave (pode estar ausente/inválida valendo o padrão 1);
      // se falhar, o valor atual já resolve p/ este slot.
      try { storage.setItem(ACTIVE_SLOT_KEY, String(slot)); } catch { /* segue */ }
    }
    return { ok: true, wasActive };
  } catch {
    return { ok: false, reason: 'storage-error' };
  }
}

/**
 * Apagar com rede de segurança: gera o backup JSON do slot e entrega p/
 * download ANTES de apagar qualquer coisa. Backup impossível (slot
 * corrompido) ou download que lança erro = nada é apagado. Meta órfã
 * (registro sem carreira) não tem o que baixar: só limpa o registro.
 * Limite honesto: download no navegador não confirma que o arquivo foi
 * salvo (a pessoa pode cancelar o diálogo); aqui garantimos geração +
 * disparo antes da exclusão, nessa ordem.
 */
export function deleteSlotWithBackup(
  storage: StorageLike,
  slot: number,
  download: (fileName: string, content: string) => void,
  now: Date = new Date(),
): DeleteSlotResult {
  if (!isValidSlot(slot)) return { ok: false, reason: 'invalid-slot' };
  let raw: string | null;
  let meta: string | null;
  try {
    raw = storage.getItem(saveSlotKey(slot));
    meta = storage.getItem(saveSlotMetaKey(slot));
  } catch {
    return { ok: false, reason: 'storage-error' };
  }
  if (!raw && !meta) return { ok: false, reason: 'empty' };
  if (!raw) return deleteSlot(storage, slot); // meta órfã: sem carreira p/ baixar
  const backup = exportSlotSaveFile(storage, slot);
  if (!backup) return { ok: false, reason: 'backup-unavailable' };
  const backupFileName = saveFileName(`bola-na-rede-slot-${slot}-backup-antes-de-apagar`, now);
  try {
    download(backupFileName, backup);
  } catch {
    return { ok: false, reason: 'download-failed' };
  }
  const result = deleteSlot(storage, slot);
  return result.ok ? { ...result, backupFileName } : result;
}

// ---------------------------------------------------------------------------
// Save principal corrompido (P0 auditoria 21/12): mensagem + recuperação,
// nunca tela infinita nem apagamento silencioso. Fontes de resgate: cópia
// dos slots e backup pré-importação — só entra o que parseSaveFile valida.
// ---------------------------------------------------------------------------
export interface RecoverableSave {
  source: 'slot' | 'backup';
  slot?: number;
  summary: SaveSummary;
}

export interface MainSaveInspection {
  status: 'empty' | 'ok' | 'corrupt';
  recoverable: RecoverableSave[];
}

export function inspectMainSave(storage: StorageLike): MainSaveInspection {
  let raw: string | null = null;
  try { raw = storage.getItem(SAVE_STORAGE_KEY); } catch { /* segue vazio */ }
  if (!raw) return { status: 'empty', recoverable: [] };
  if (!isCorruptRawSave(raw)) return { status: 'ok', recoverable: [] };

  const recoverable: RecoverableSave[] = [];
  for (let slot = 1; slot <= SAVE_SLOT_COUNT; slot++) {
    try {
      const slotRaw = storage.getItem(saveSlotKey(slot));
      if (!slotRaw || slotRaw === raw) continue;
      const parsed = parseSaveFile(slotRaw);
      if (parsed.ok) recoverable.push({ source: 'slot', slot, summary: parsed.summary });
    } catch { /* slot ilegível não entra na lista */ }
  }
  try {
    const backupRaw = storage.getItem(SAVE_BACKUP_KEY);
    if (backupRaw && backupRaw !== raw) {
      const parsed = parseSaveFile(backupRaw);
      if (parsed.ok) recoverable.push({ source: 'backup', summary: parsed.summary });
    }
  } catch { /* backup ilegível não entra na lista */ }
  return { status: 'corrupt', recoverable };
}

/**
 * Tira o save corrompido da chave principal SEM apagar: o bruto fica em
 * `:corrupt-backup` p/ resgate manual/download. Só chamar por ação
 * explícita da pessoa (recuperar ou começar de novo).
 */
export function quarantineCorruptMainSave(storage: StorageLike): boolean {
  try {
    const raw = storage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return true;
    if (!isCorruptRawSave(raw)) return false;
    storage.removeItem(SAVE_STORAGE_KEY);
    lastCorruptCheckRaw = null;
    try {
      const existing = storage.getItem(`${SAVE_STORAGE_KEY}:corrupt-backup`);
      if (!existing) storage.setItem(`${SAVE_STORAGE_KEY}:corrupt-backup`, raw);
      else if (existing !== raw) storage.setItem(`${SAVE_STORAGE_KEY}:corrupt-backup-2`, raw);
    } catch {
      // Cota cheia: não bloquear recuperação/limpeza do save principal.
    }
    return true;
  } catch {
    return false;
  }
}

/** Recupera a carreira de um slot/backup validado p/ a chave principal. */
export function recoverMainSave(
  storage: StorageLike,
  source: { source: 'slot'; slot: number } | { source: 'backup' },
): boolean {
  try {
    const raw = source.source === 'slot'
      ? (isValidSlot(source.slot) ? storage.getItem(saveSlotKey(source.slot)) : null)
      : storage.getItem(SAVE_BACKUP_KEY);
    if (!raw || !parseSaveFile(raw).ok) return false;
    if (!quarantineCorruptMainSave(storage)) return false;
    storage.setItem(SAVE_STORAGE_KEY, raw);
    if (source.source === 'slot') storage.setItem(ACTIVE_SLOT_KEY, String(source.slot));
    lastCorruptCheckRaw = null;
    return true;
  } catch {
    return false;
  }
}
