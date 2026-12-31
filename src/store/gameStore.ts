// ==============================================================================
// BOLA NA REDE: CARREIRA - GLOBAL GAME STORE (src/store/gameStore.ts)
// ==============================================================================

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  SAVE_STORAGE_KEY,
  SAVE_BACKUP_KEY,
  SAVE_VERSION,
  createCompressedPersistStorage,
  flushPersistStorage,
  migratePersistedState,
  readActiveSlot,
  serializeSaveFile,
  setPersistPaused,
  stripTransientState,
  buildReplacementState,
} from './saveFile';
import { decideCloudSync, readCloudBase, writeCloudBase } from './cloudSyncGuard';
import { normalizeOusadia } from '@/engine/ousadia';
import {
  SEASON_LAST_WEEK,
  buildYearSummary,
  captureSeasonSnapshot,
  weeksRemainingInSeason,
} from '@/engine/seasonSkip';
import type { YearSummary } from '@/types/game';
import { 
  GameState, 
  Club, 
  Player, 
  PlayerCareerProfile, 
  ManagerCareerProfile, 
  Position, 
  PlayerStyle, 
  ManagerTacticsPhilosophy, 
  TacticalFormation,
  NewsItem,
  CommunityPack,
  Division,
  CompetitionType,
  TrainingFocus,
  PreferredFoot,
  PlayerSpecialty,
  CareerLength,
  MatchSimSystem,
  ManagerArchetype,
  ControversyEvent,
  AnsweredControversy,
  BootItem,
  StaffMember,
  SponsorContract,
  TransferOffer,
  CharacterAvatar,
  PlayStyleGoldId,
  ManagerPlayStyleGoldId,
  PlayerAttributes,
  NRGType,
  NRGInventory,
  OnlineStats,
  OnlineLeaderboardEntry,
  CommunityPackItem,
  TopScorer,
  CustomUserMatchResult,
  FlashMission,
  OnFireStreak,
  SpecialMatchEvent,
  SeasonRivalry,
  TieredAchievement
} from '@/types/game';
import { progressPositionTraining, calculatePositionPenalty, TRAINABLE_POSITIONS, organizeRosterForFormation } from '@/engine/positionEngine';
import { generateFlashMissions, evaluateFlashMissions, missionBelongsToMode } from '@/engine/missionEngine';
import { isUserPlayerEvent, countUserPlayerEvents } from '@/lib/userIdentity';
import { evaluateOnFireStreak } from '@/engine/streakEngine';
import { shouldTriggerSpecialEvent, generateSpecialMatchEvent, resolveSpecialMatchEvent } from '@/engine/specialEventsEngine';
import { initializeSeasonRivalry, updateSeasonRivalryRound } from '@/engine/rivalryEngine';
import { INITIAL_TIERED_ACHIEVEMENTS } from '@/data/tieredAchievementsSeed';
import { generateBrazilDatabase } from '@/data/brazilSeed';
import { generateEuropeanClubs } from '@/data/europeanLeaguesSeed';
import { generateGlobalClubs } from '@/data/globalLeaguesSeed';
import { applyRealWorldData, REAL_WORLD_VERSION, resolveLegacyClubId, hasLegacyClubs as hasLegacyDuplicateClubs } from '@/data/realWorldIntegration';
import { HISTORICAL_CONTROVERSIES } from '@/data/controversiesSeed';
import { LIFESTYLE_CATALOG } from '@/data/lifestyleSeed';
import { getPlayStyleGoldById } from '@/data/playStylesSeed';
import { calculateMarketValue, calculateOverall } from '@/lib/calculations';
import { findNextUserFixture, generateAnnualCalendar } from '@/engine/calendar';
import { simulateWeekMatches } from '@/engine/quickSim';
import { applyMissionXp, applyTrainingGain, nextAverageRating, progressPlayerAttributes, rollMatchInjuryDetail, type AttributeKey } from '@/engine/progression';
import { suspensionForCards } from '@/engine/injuryDiscipline';
import { evaluateRoleMerit, reviewUserRoles, ROLE_ICON, ROLE_LABEL, TeamRoleKind } from '@/engine/roleMerit';
import { coachDevelopmentBonusChance, coachTrainingBonusChance } from '@/engine/coachImpact';
import { resolveTeamRoles } from '@/engine/teamRoles';
import { applyManagerTraining, boardObjectiveFor, emptyFinanceLedger, evaluateBoard, evaluateFans, nextManagerReputation, weeklyClubFinances } from '@/engine/managerEngine';
import { arenaCareerReward, arenaDivisionForElo } from '@/engine/modosLoop';
import { arenaCareerTraining, freestyleCareerReward } from '@/engine/desempenhoCarreira';
import { achievementStatsFromProfiles, effectiveTrainingBonus, evaluateAchievements, getLegendCard, legacyPoints, unlockedLegendCards } from '@/engine/achievements';
import { BRAZIL_NATIONAL_TEAM_ID, isUserNationalFixture, refreshNationalTeamStatus } from '@/engine/nationalTeam';
import { nationalTeamRanking } from '@/engine/clubPowerRanking';
import {
  applyRelationshipDelta,
  buildObjectiveCard,
  classifyImportantMatch,
  detectDecisionPause,
  ensureCareerStory,
  evaluateObjectiveCard,
  interviewContextFor,
  mergeChapters,
  pendingDecisionNow,
  relationshipGameplayEffects,
  selectInterview,
  storyFromLegacy,
  weeklyRelationshipDelta,
} from '@/engine/careerStory';
import type { DecisionPause, DecisionSimResult } from '@/types/game';
import { generateWeeklyNews, dedupeNewsAgainstFeed, relationshipHeadline } from '@/engine/newsGenerator';
import { checkRecordNews } from '@/engine/realRecords';
import { processSeasonEnd } from '@/engine/seasonEnd';
import { buildHeirInheritance, legacyManagerOffers } from '@/engine/heirLegacy';
import { calculateCareerScore } from '@/engine/scoringEngine';
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase/client';
import {
  clampRankingName,
  clampRankingPoints,
  clampRankingSeasonYear,
  clampRankingTrophies,
  isMissingRpcError,
  resolvePlanTier,
} from '@/lib/entitlement';
import { OFFICIAL_BOOTS_CATALOG, getBootById } from '@/data/boots';
import { OFFICIAL_BALLS_CATALOG, getBallById } from '@/data/balls';
import { evaluateDilemmaTrigger, applyDilemmaResolution, DilemmaEvaluationContext } from '@/engine/dilemmaEngine';
import { DILEMMAS_DATABASE } from '@/data/dilemmas';
import { applyRosterPatch2026, ROSTER_PATCH_2026 } from '@/data/rosterPatch2026';
import { getLegendArchetype } from '@/data/legendArchetypesSeed';
import { SPONSOR_OFFERS } from '@/data/nssCatalogSeed';
import { FREE_AGENTS } from '@/data/freeAgentsSeed';
import {
  absoluteWeek,
  checkClubInterest,
  checkManagerBuy,
  checkManagerSell,
  checkSponsorEligibility,
  divisionRank,
  isTransferWindowOpen,
  offeredWageFor,
  pickTransferCandidate,
  resolveStartingClub,
  signingBonusFor,
  sponsorWeeklyIncome,
  weeklyLivingCost,
  TRAINING_SKILL_TO_ATTRIBUTE,
  TRAINING_WEEKLY_GAIN_LIMIT,
  FREESTYLE_REWARD_SCORE,
  freestyleRewardScoreForDivision,
  FREESTYLE_REWARD_CHAIN,
  trainingAttributeCap,
  TRANSFER_PROBE_COOLDOWN_WEEKS,
  clubMinOverallForInterest,
} from '@/engine/economyRules';
import { resolvePreferredFoot } from '@/engine/vipStadium';
import { isOnLoan, loanAccept, loanQuote, returnExpiredLoans, type LoanedPlayer } from '@/engine/loan';
import { rescissionQuote, negotiateWage, freeAgentBaseWage, contractExpiryOutcome } from '@/engine/contractExit';
import { CELEBRATIONS, customizationFromAvatar } from '@/engine/freestyle';
import { decideSimulatedTransfer } from '@/engine/transferDecision';
import { accumulatePositionStats, applyPositionSwitch, emptyPositionStats, packFor } from '@/engine/positionPacks';
import { LegendArchetypeId } from '@/types/game';

interface GameStoreActions {
  // Inicialização
  initDatabaseIfEmpty: () => void;
  resetGame: () => void;
  setGuestMode: (isGuest: boolean) => void;

  // Criação de Carreira
  startPlayerCareer: (params: {
    name: string;
    nickname?: string;
    age: number;
    position: Position;
    style?: PlayerStyle;
    clubId: string;
    height?: number;
    weight?: number;
    preferredFoot?: PreferredFoot;
    jerseyNumber?: number;
    specialties?: PlayerSpecialty[];
    careerLength?: CareerLength;
    matchSimSystem?: MatchSimSystem;
    nationality?: string;
    skinTone?: number;
    preferredKit?: 'home' | 'away';
    avatar?: CharacterAvatar;
    goldPlayStyle?: PlayStyleGoldId;
    legendArchetype?: LegendArchetypeId;
    gender?: 'feminino' | 'masculino';
  }) => void;

  continueAsHeir: (childName?: string) => { success: boolean; message: string };
  continueAsManager: (clubId?: string) => { success: boolean; message: string };
  startManagerCareer: (params: {
    name: string;
    age: number;
    archetype?: ManagerArchetype;
    philosophy: ManagerTacticsPhilosophy;
    formation: TacticalFormation;
    clubId: string;
    careerLength?: CareerLength;
    matchSimSystem?: MatchSimSystem;
    avatar?: CharacterAvatar;
    goldPlayStyle?: ManagerPlayStyleGoldId;
    gender?: 'feminino' | 'masculino';
  }) => void;
  updateManagerTacticalFamiliarity: (delta: number) => void;
  updateManagerMorale: (delta: number) => void;
  updateManagerDeep: (patch: Partial<ManagerCareerProfile>, budgetDelta?: number) => { success: boolean; message: string };
  promoteYouthProspect: (prospect: { id: string; name: string; age: number; position: string; overall: number; potential: number }) => { success: boolean; message: string };
  setManagerGoldPlayStyle: (styleId: ManagerPlayStyleGoldId) => void;

  // Planos e Configurações de Partida
  setPlanTier: (tier: 'free' | 'pro') => void;
  setMatchSimSystem: (system: MatchSimSystem) => void;
  setGraphicsQuality: (quality: 'auto' | 'basico' | 'equilibrado' | 'alto' | 'ultra') => void;
  setLanguageMode: (mode: 'completa' | 'sem-palavrao') => void;
  setNavPreset: (preset: 'essencial' | 'carreira' | 'rapido' | 'tecnico' | 'amigos' | 'completo') => void;
  setMatchPlayPreference: (pref: 'full' | 'moments' | 'simulate') => void;

  // Treinos e Modais
  setTrainingFocus: (focus: TrainingFocus) => void;
  closePromotionModal: () => void;
  closeSeasonSummaryModal: () => void;

  // Patrimônio & Vida Pessoal
  buyLifestyleAsset: (assetId: string) => { success: boolean; message: string };

  // New Star Soccer (NSS) - Equipamentos, NRG, Staff e Patrocínios
  buyEnergyDrink: (count: number, totalCost: number, type?: NRGType) => { success: boolean; message: string };
  drinkEnergyCan: (type?: NRGType) => { success: boolean; message: string };
  buyAndEquipBoot: (boot: BootItem) => { success: boolean; message: string };
  hireStaffMember: (member: StaffMember) => { success: boolean; message: string };
  fireStaffMember: (role: 'agent' | 'physio' | 'press') => { success: boolean; message: string };
  signSponsorContract: (contract: SponsorContract) => { success: boolean; message: string };
  applyMinigameResult: (params: { goalsScored: number; assistsProvided?: number; ratingBonus: number; isMatchClutch?: boolean; trainingSkill?: string }) => { success: boolean; message: string; remainingThisWeek: number };
  applyFreestyleResult: (params: { sessionId: string; score: number; bestChain: number; tricks: number; shells: number; wonBattle?: boolean; mode?: string; won?: boolean }) => { success: boolean; message: string };
  setCelebration: (celebrationId: string) => { success: boolean; message: string };
  updateFreestyleProfile: (patch: Partial<import('@/types/game').FreestyleProgress>) => { success: boolean; message: string };

  // Polêmicas e Coletivas de Imprensa
  answerControversy: (optionId: string) => void;
  dismissControversy: () => void;
  triggerRandomControversy: () => void;

  // Mercado da Bola & Propostas de Transferência
  acceptTransferOffer: () => void;
  rejectTransferOffer: () => void;
  triggerTransferOffer: () => { success: boolean; message: string };
  negotiateTransferOffer: () => { success: boolean; message: string };
  requestRescission: () => { success: boolean; message: string };

  // Editor da Comunidade
  updateClub: (clubId: string, clubData: Partial<Club>) => void;
  updatePlayer: (clubId: string, playerId: string, isYouth: boolean, playerData: Partial<Player>) => void;
  importCommunityPack: (pack: CommunityPack) => { success: boolean; message: string };
  exportCommunityPack: (title: string, author: string, description: string) => CommunityPack | null;

  // Progressão
  advanceWeek: (customUserMatchResult?: CustomUserMatchResult, options?: { silent?: boolean; decisionSim?: boolean }) => void;
  /** Agrupa semanas sem jogo do usuário (Série D) até a semana do próximo jogo, proposta ou fim de temporada. */
  advanceToNextMatchWeek: () => { weeksAdvanced: number; message: string };
  /** Simula o resto da temporada/ano de uma vez e abre o resumo do ano. */
  simulateSeason: () => Promise<YearSummary | null>;
  /** Onda C: simula até a próxima decisão (proposta/final/convocação/lesão…). */
  simulateUntilDecision: () => Promise<DecisionSimResult | null>;
  /** Onda C: responde a entrevista/coletiva pendente (trade-off de relação). */
  answerInterview: (optionId: string) => { success: boolean; message: string };
  dismissInterview: () => void;
  dismissDecisionPause: () => void;
  /** Pede para parar a simulação da temporada (mantém as semanas já simuladas). */
  cancelSeasonSimulation: () => void;
  closeYearSummaryModal: () => void;
  setRoundResultModalOpen: (open: boolean) => void;
  syncOfficialClubNames: () => void;

  // Gestão Tática e Elenco (Modo Treinador e Jogador)
  setManagerFormation: (formation: TacticalFormation) => void;
  swapPlayersInRoster: (clubId: string, indexA: number, indexB: number) => void;
  setClubTacticalRoles: (clubId: string, roles: { captainPlayerId?: string; penaltyTakerPlayerId?: string; freeKickTakerPlayerId?: string; cornerTakerPlayerId?: string }) => void;
  togglePlayerTacticalRole: (role: 'captain' | 'penalty' | 'freekick' | 'corner') => { success: boolean; message: string };
  unlockEpicSkill: (skillId: string) => void;

  // Mercado de Transferências do Clube (Modo Treinador)
  buyPlayerForClub: (targetClubId: string, player: Player, fee: number) => { success: boolean; message: string };
  /** Empréstimo (treinador): traz atleta de outro clube por 52 semanas, taxa + salário, retorno automático. */
  loanPlayerForClub: (targetClubId: string, player: Player) => { success: boolean; message: string };
  sellPlayerFromClub: (clubId: string, playerId: string, fee: number) => { success: boolean; message: string };

  // Modo Treinador Avançado (Elenco, Tática, Treino, Finanças e Estádio)
  setManagerHighPressure: (active: boolean) => void;
  setManagerPhilosophy: (philosophy: ManagerTacticsPhilosophy) => void;
  autoSelectLineup: (clubId: string) => void;
  autoSelectReserves: (clubId: string) => void;
  clearReservesSelection: (clubId: string) => void;
  toggleReservePlayer: (clubId: string, playerId: string) => void;
  promoteYouthPlayer: (clubId: string, playerId: string) => { success: boolean; message: string };
  demoteToYouthRoster: (clubId: string, playerId: string) => { success: boolean; message: string };
  scoutNewYouthTalent: (clubId: string) => { success: boolean; message: string };
  setStadiumTicketPrice: (clubId: string, price: number) => void;
  setPlayerIndividualTrainingFocus: (playerId: string, skill: string) => void;
  upgradeClubFacility: (facility: 'comfort' | 'vip' | 'marketing' | 'ct' | 'medical') => { success: boolean; message: string };

  // Sincronização Supabase
  syncWithSupabase: () => Promise<{ success: boolean; message: string }>;
  loadSaveFromSupabase: (saveId: string) => Promise<{ success: boolean; message: string }>;

  // Modo Online (PvP X1, Leaderboard Global & Pacotes da Comunidade)
  recordOnlineMatchResult: (result: 'win' | 'loss' | 'draw', opponentName: string, opponentClub: string, score: string, opponentElo?: number) => { eloChange: number; newElo: number; reward: number; morale: number; boardConfidence: number; fanApproval: number; trainingMessage: string };
  syncCareerToLeaderboard: () => Promise<{ success: boolean; message: string; rank?: number; totalPoints?: number }>;
  fetchOnlineLeaderboard: (modeFilter?: 'player' | 'manager') => Promise<OnlineLeaderboardEntry[]>;
  applyCommunityPack: (packData: Record<string, Partial<Club>>) => { updatedCount: number };

  // Equipamentos Oficiais (Chuteiras com Atributos Reais & Bolas com Física)
  buyBoot: (bootId: string) => { success: boolean; message: string };
  equipBoot: (bootId: string) => void;
  buyBall: (ballId: string) => { success: boolean; message: string };
  equipBall: (ballId: string) => void;

  // Dilemas, Coletivas de Imprensa & Relacionamentos
  answerDilemma: (dilemmaId: string, optionId: string) => void;
  dismissDilemma: () => void;
  triggerDilemmaCheck: (context?: DilemmaEvaluationContext) => void;
  holdLockerRoomMeeting: () => { success: boolean; message: string };

  // Versatilidade Posicional & Desafios
  setTrainingSecondaryPosition: (position: Position | null) => { success: boolean; message: string };
  switchMainPosition: (position: Position) => { success: boolean; message: string };
  recordMomentRecord: (params: { kind: 'pass' | 'shot'; success: boolean; goal: boolean; distanceM: number; speedKmh: number; impactX: number; impactY: number; chain?: number }) => void;
  /** Barra Ousadia (0–100) persistida no perfil; save antigo sem campo = 0. */
  setOusadiaBar: (value: number) => void;
  claimTieredAchievementReward: (achievementId: string) => { success: boolean; message: string };
  equipLegendCard: (cardId: string | undefined) => { success: boolean; message: string };
}

export type GameStore = GameState & GameStoreActions;

const initialDb = generateBrazilDatabase();
const initialEuropeanDb = generateEuropeanClubs();
const initialGlobalDb = generateGlobalClubs();
const initialCombinedClubs = applyRealWorldData({ ...initialDb.clubs, ...initialEuropeanDb, ...initialGlobalDb });
const initialCalendar = generateAnnualCalendar(initialCombinedClubs, 2026);

const defaultTopScorers: Record<CompetitionType, TopScorer[]> = {
  serie_a: [],
  serie_b: [],
  serie_c: [],
  serie_d: [],
  sub_20: [],
  copa_brasil: [],
  estadual: [],
  champions_league: [],
  premier_league: [],
  championship: [],
  la_liga: [],
  segunda_division: [],
  serie_a_ita: [],
  serie_b_ita: [],
  bundesliga: [],
  bundesliga_2: [],
  ligue_1: [],
  ligue_2: [],
  mls: [],
  saudi_pro: [],
  primeira_liga_pt: [],
  eredivisie_nl: [],
  argentina_primera: [],
  liga_mx: [],
  selecoes: [],
  libertadores: [],
  mundo: [],
};


// Save comprimido + versionado: lógica em ./saveFile (testável). Lê save
// antigo sem compressão e migra o formato v0 (sem version) sem perder dados.
const memoryStorageFallback = {
  getItem: () => null,
  setItem: () => undefined,
  removeItem: () => undefined,
};
const compressedStorage = createCompressedPersistStorage(() =>
  typeof localStorage !== 'undefined' ? localStorage : memoryStorageFallback,
);

// Controle da simulação da temporada inteira (transitório, fora do save).
let seasonSkipRunning = false;
let seasonSkipCancelRequested = false;

/**
 * Mundo limpo p/ carreira nova (Onda B): elencos/orçamentos/divisões voltam
 * ao seed — nada de transferência, orçamento ou jogador da carreira anterior
 * grudado. Clube customizado de pack/editor (ID fora do mundo oficial) fica.
 */
function freshWorldClubs(previous: Record<string, Club> | undefined): Record<string, Club> {
  const fresh = applyRealWorldData(applyRosterPatch2026({
    ...generateBrazilDatabase().clubs,
    ...generateEuropeanClubs(),
    ...generateGlobalClubs(),
  }));
  if (!previous) return fresh;
  const stripUser = (list: Player[] | undefined) => (list || []).filter((pl) => !pl.id.startsWith('player-user-'));
  for (const club of Object.values(previous)) {
    if (fresh[club.id] || resolveLegacyClubId(club.id) !== club.id) continue;
    fresh[club.id] = { ...club, roster: stripUser(club.roster), youthRoster: stripUser(club.youthRoster) };
  }
  return fresh;
}

/** Reset atômico da carreira: troféus, notícias, dilemas, cartas, ofertas. */
function freshCareerReset(initialNews: NewsItem) {
  return {
    generation: 1,
    seasonYear: 2026,
    currentWeek: 1,
    trophies: [] as GameState['trophies'],
    newsFeed: [initialNews],
    pendingTransferOffer: undefined,
    pendingControversy: undefined,
    controversyHistory: [],
    pendingDilemma: null,
    dilemmaHistory: [],
    recentDilemmaIds: [],
    recentNewsTemplates: [],
    recentCommentaryIds: [],
    equippedBallId: 'classic_capotao',
    ownedBallIds: ['classic_capotao'],
    seasonAwardsHistory: [],
    clubRankings: undefined,
    fanPostsFeed: [],
    achievements: undefined,
    challenges: undefined,
    lastSeasonSummary: undefined,
    lastYearSummary: undefined,
    lastRoundResult: undefined,
    roundResultModalOpen: false,
    promotionModalOpen: false,
    seasonSummaryModalOpen: false,
    liveMatchSnapshot: undefined,
    transferWindowStatus: 'open' as const,
    lastTransferProbeWeek: undefined,
    lastTransferProbeSeasonYear: undefined,
    signedFreeAgentIds: [],
    unlockedLegendCardIds: [],
    equippedLegendCardId: undefined,
    careerStory: undefined,
    tieredAchievements: INITIAL_TIERED_ACHIEVEMENTS.map((a) => ({ ...a })),
  };
}

/**
 * Motor compartilhado de simulação longa (Onda C): "simular temporada" e
 * "simular até a próxima decisão" usam o mesmo loop, backup e progresso.
 * No modo decisão, para em proposta, final, convocação, lesão importante,
 * entrevista, promoção da base ou ultimato — nada importante some no skip.
 */
async function runLongSimulation(
  get: () => GameStore,
  set: (partial: Partial<GameStore>) => void,
  mode: 'season' | 'decision',
): Promise<{ summary: YearSummary | null; decision: DecisionSimResult | null }> {
  if (seasonSkipRunning) return { summary: null, decision: null };
  const startState = get();
  if (!startState.playerProfile && !startState.managerProfile) return { summary: null, decision: null };
  if (startState.mode === 'player' && startState.playerProfile?.retired) return { summary: null, decision: null };
  // Treinador demitido: carreira no comando acabou (UI pede nova carreira).
  // Simular por cima contava títulos do clube sem ele e stats zeradas.
  if (startState.mode === 'manager' && startState.managerProfile?.dismissed) return { summary: null, decision: null };

  // Decisão já esperando: não simula nada por cima dela.
  if (mode === 'decision') {
    const pending = pendingDecisionNow(startState);
    if (pending) {
      const pause: DecisionPause = {
        ...pending,
        week: startState.currentWeek,
        seasonYear: startState.seasonYear,
        weeksSimulated: 0,
        matchesSimulated: 0,
      };
      set({
        careerStory: { ...ensureCareerStory(startState), lastDecisionPause: pause },
        lastSavedAt: new Date().toISOString(),
      });
      return { summary: null, decision: { weeksSimulated: 0, matchesSimulated: 0, completedSeason: false, pause } };
    }
  }

  seasonSkipRunning = true;
  seasonSkipCancelRequested = false;
  const before = captureSeasonSnapshot(startState);
  const totalWeeks = weeksRemainingInSeason(startState.currentWeek);
  let weeksSimulated = 0;
  let matchesSimulated = 0;
  let preEnd = startState;
  let completedSeason = false;
  let pause: DecisionPause | undefined;

  // Pausa ANTES de qualquer set: serializar/comprimir o mundo inteiro
  // leva segundos e travaria o celular a cada semana simulada.
  setPersistPaused(true);

  // Backup da carreira ANTES do pulo (restaurável no painel de backup).
  try {
    if (typeof localStorage !== 'undefined') {
      const rawSave = localStorage.getItem(SAVE_STORAGE_KEY);
      localStorage.setItem(
        SAVE_BACKUP_KEY,
        rawSave || serializeSaveFile(startState as unknown as Record<string, unknown>),
      );
    }
  } catch {
    /* cota cheia: a simulação segue, o save principal continua valendo */
  }

  set({
    seasonSkipProgress: {
      year: before.year,
      fromWeek: before.week,
      currentWeek: before.week,
      totalWeeks,
      matchesSimulated: 0,
      mode,
    },
    roundResultModalOpen: false,
    promotionModalOpen: false,
  });
  try {
    let guard = 0;
    while (get().seasonYear === before.year && guard < SEASON_LAST_WEEK + 4) {
      if (seasonSkipCancelRequested) break;
      guard += 1;

      const stateBeforeWeek = get();
      const playedBefore = (stateBeforeWeek.allFixtures || []).filter((f) => f.isPlayed).length;
      if (stateBeforeWeek.currentWeek >= SEASON_LAST_WEEK) {
        preEnd = stateBeforeWeek;
      }
      get().advanceWeek(undefined, { silent: true, decisionSim: mode === 'decision' });
      const stateAfterWeek = get();
      const playedAfter = (stateAfterWeek.allFixtures || []).filter((f) => f.isPlayed).length;
      if (stateAfterWeek.seasonYear === before.year) {
        weeksSimulated += 1;
        matchesSimulated += Math.max(0, playedAfter - playedBefore);
        preEnd = stateAfterWeek;
      } else {
        completedSeason = true;
      }

      if (!completedSeason && get().managerProfile?.dismissed) break;
      if (mode === 'season' && !completedSeason) {
        // Simular o ano inteiro delega a decisão: sondagem na janela e
        // proposta decidida pelo mérito (salto aceita, lateral recusa).
        // Jogando semana a semana nada muda — o modal continua do Davi.
        if (!get().pendingTransferOffer && Math.random() < 0.35) {
          get().triggerTransferOffer();
        }
        const offer = get().pendingTransferOffer;
        if (offer) {
          const now = get();
          const profile = now.mode === 'player' ? now.playerProfile : now.managerProfile;
          const currentClub = profile ? now.clubs[profile.clubId] : undefined;
          const targetClub = now.clubs[offer.fromClubId];
          const decision = decideSimulatedTransfer({
            mode: now.mode,
            currentDivision: currentClub?.division,
            currentReputation: currentClub?.reputation ?? 50,
            targetDivision: targetClub?.division || offer.division,
            targetReputation: targetClub?.reputation ?? 50,
            currentWage: now.playerProfile?.weeklyWage,
            wageOffer: offer.weeklyWageOffer,
            isYouthTeam: now.playerProfile?.isYouthTeam,
          });
          if (decision.accept) get().acceptTransferOffer();
          else get().rejectTransferOffer();
        }
      }
      if (mode === 'decision' && !completedSeason) {
        // Sondagem de mercado durante o avanço: proposta vira pausa,
        // respeitando janela/cooldown/interesse real (triggerTransferOffer).
        if (!get().pendingTransferOffer && Math.random() < 0.35) {
          get().triggerTransferOffer();
        }
        const detected = detectDecisionPause(stateBeforeWeek, get());
        if (detected) {
          pause = {
            ...detected,
            week: get().currentWeek,
            seasonYear: get().seasonYear,
            weeksSimulated,
            matchesSimulated,
          };
          break;
        }
      }

      if (weeksSimulated % 2 === 0 || completedSeason) {
        set({
          seasonSkipProgress: {
            year: before.year,
            fromWeek: before.week,
            currentWeek: Math.min(SEASON_LAST_WEEK, get().currentWeek),
            totalWeeks,
            matchesSimulated,
            mode,
          },
        });
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
    }
    completedSeason = completedSeason || get().seasonYear !== before.year;
  } catch (error) {
    console.error('Erro ao simular a temporada:', error);
    setPersistPaused(false);
    seasonSkipRunning = false;
    set({ seasonSkipProgress: null, lastSavedAt: new Date().toISOString() });
    return { summary: null, decision: null };
  }

  const after = get();
  if (mode === 'decision' && completedSeason && !pause) {
    pause = {
      reason: 'fim_temporada',
      label: 'Temporada fechada sem decisão no caminho',
      week: after.currentWeek,
      seasonYear: after.seasonYear,
      weeksSimulated,
      matchesSimulated,
    };
  }
  if (mode === 'decision' && seasonSkipCancelRequested && !pause) {
    pause = {
      reason: 'manual',
      label: 'Você parou a simulação aqui',
      week: after.currentWeek,
      seasonYear: after.seasonYear,
      weeksSimulated,
      matchesSimulated,
    };
  }

  const summary = mode === 'season' || completedSeason
    ? buildYearSummary({
        before,
        preEnd: completedSeason ? preEnd : after,
        after,
        weeksSimulated,
        matchesSimulated,
        completedSeason,
      })
    : null;

  setPersistPaused(false);
  seasonSkipRunning = false;
  set({
    seasonSkipProgress: null,
    ...(summary ? { lastYearSummary: summary, yearSummaryModalOpen: true } : {}),
    ...(pause
      ? { careerStory: { ...ensureCareerStory(after), lastDecisionPause: pause } }
      : {}),
    seasonSummaryModalOpen: false,
    roundResultModalOpen: false,
    promotionModalOpen: false,
    lastSavedAt: new Date().toISOString(),
  });
  flushPersistStorage();

  if (!after.isGuest) {
    get().syncWithSupabase();
  }
  return {
    summary,
    decision: mode === 'decision'
      ? { weeksSimulated, matchesSimulated, completedSeason, pause }
      : null,
  };
}

// --- Entitlement PRO + ranking no servidor ---------------------------------
// profiles.plan é a fonte do PRO logado (coluna sem UPDATE pro cliente);
// planTier local é cache offline/visitante. Ranking vai pela RPC
// submit_leaderboard (valida contra o save na nuvem + tetos); enquanto a
// migração não é aplicada no Supabase, cai pro upsert direto com os mesmos
// tetos — rejeição de validação da RPC nunca cai pro caminho direto.
type SupabaseClientLike = NonNullable<Awaited<ReturnType<typeof getSupabase>>>;

interface ServerPlan {
  plan: unknown;
  proExpiresAt: string | null;
}

/**
 * Plano + expiração do PRO no servidor. Enquanto a migração da coluna
 * pro_expires_at não é aplicada, o select com a coluna falha e cai pro
 * select antigo só de plan (expiração null = sem vencimento conhecido) —
 * nunca quebra o sync nem derruba o PRO de quem já tinha.
 */
async function fetchServerPlan(supabase: SupabaseClientLike, userId: string): Promise<ServerPlan | null> {
  try {
    const withExpiry = await supabase
      .from('profiles')
      .select('plan,pro_expires_at')
      .eq('id', userId)
      .maybeSingle();
    if (!withExpiry.error && withExpiry.data) {
      const row = withExpiry.data as { plan?: unknown; pro_expires_at?: unknown };
      return {
        plan: row.plan ?? null,
        proExpiresAt: typeof row.pro_expires_at === 'string' ? row.pro_expires_at : null,
      };
    }
    if (!withExpiry.error) return null; // sem perfil: mantém o plano local
    const legacy = await supabase
      .from('profiles')
      .select('plan')
      .eq('id', userId)
      .maybeSingle();
    if (legacy.error || !legacy.data) return null;
    return { plan: (legacy.data as { plan?: unknown }).plan ?? null, proExpiresAt: null };
  } catch {
    return null;
  }
}

/**
 * A nuvem ainda não tem slot_number (migração de saves por slot não
 * aplicada): coluna ausente (42703/PGRST204) ou ON CONFLICT sem índice
 * único correspondente (42P10). Só nesses casos o sync cai pro payload
 * antigo de um save por usuário — qualquer outro erro segue erro.
 */
function isMissingSlotSchemaError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  if (error.code === '42703' || error.code === 'PGRST204' || error.code === '42P10') return true;
  return (error.message || '').toLowerCase().includes('slot_number');
}

interface LeaderboardEntry {
  username: string;
  mode: 'player' | 'manager';
  trophiesCount: number;
  points: number;
  clubName: string;
  seasonYear: number;
}

async function submitLeaderboard(
  supabase: SupabaseClientLike,
  userId: string,
  entry: LeaderboardEntry,
): Promise<{ ok: boolean; needsCloudSave?: boolean }> {
  const clean = {
    username: clampRankingName(entry.username, entry.mode === 'player' ? 'Jogador' : 'Treinador'),
    mode: entry.mode,
    trophiesCount: clampRankingTrophies(entry.trophiesCount),
    points: clampRankingPoints(entry.points),
    clubName: clampRankingName(entry.clubName, 'Clube'),
    seasonYear: clampRankingSeasonYear(entry.seasonYear),
  };
  try {
    const { error } = await supabase.rpc('submit_leaderboard', {
      p_mode: clean.mode,
      p_username: clean.username,
      p_club_name: clean.clubName,
      p_points: clean.points,
      p_trophies: clean.trophiesCount,
      p_season_year: clean.seasonYear,
    });
    if (!error) return { ok: true };
    if (!isMissingRpcError(error)) {
      // Validação do servidor recusou (save na nuvem ausente/desatualizado
      // ou ponto incoerente): quem chama decide sincronizar e tentar de novo.
      return { ok: false, needsCloudSave: true };
    }
  } catch {
    // Rede caiu: tenta o caminho direto abaixo, que também vai falhar sem
    // rede — o chamador trata como indisponível, sem quebrar o save local.
  }
  const { error } = await supabase.from('leaderboard').upsert({
    user_id: userId,
    username: clean.username,
    mode: clean.mode,
    trophies_count: clean.trophiesCount,
    points: clean.points,
    club_name: clean.clubName,
    season_year: clean.seasonYear,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id,mode' });
  return { ok: !error };
}

export const useGameStore = create<GameStore>()(
  persist(
    (set, get) => ({
      mode: 'player',
      generation: 1,
      seasonYear: 2026,
      currentWeek: 1,
      planTier: 'free',
      graphicsQuality: 'auto',
      languageMode: 'completa',
      navPreset: 'essencial',
      matchPlayPreference: 'full',
      isGuest: true,
      clubs: initialCombinedClubs,
      realWorldVersion: REAL_WORLD_VERSION,
      leagues: initialCalendar.leagues,
      copaDoBrasil: initialCalendar.copaDoBrasil,
      sub20Tournament: initialCalendar.sub20Tournament,
      allFixtures: initialCalendar.allFixtures,
      topScorers: defaultTopScorers,
      promotionModalOpen: false,
      seasonSummaryModalOpen: false,
      pendingControversy: undefined,
      controversyHistory: [],
      newsFeed: [
        {
          id: 'news-init-1',
          week: 1,
          seasonYear: 2026,
          category: 'club',
          headline: 'Temporada 2026 do futebol brasileiro é inaugurada!',
          body: 'Clubes de todas as divisões iniciam pré-temporada com foco total na subida de divisão e títulos nacionais.',
        }
      ],
      trophies: [],
      equippedBallId: 'classic_capotao',
      ownedBallIds: ['classic_capotao'],
      pendingDilemma: null,
      dilemmaHistory: [],
      recentDilemmaIds: [],
      recentNewsTemplates: [],
      recentCommentaryIds: [],
      flashMissions: [],
      completedFlashMissionsLastMatch: [],
      onFireStreak: {
        currentStreak: 0,
        bestStreak: 0,
        isOnFire: false,
        multiplier: 1.0,
        lastMatchSuccess: false,
      },
      specialMatchEvent: undefined,
      seasonRivalry: undefined,
      tieredAchievements: INITIAL_TIERED_ACHIEVEMENTS,
      onlineStats: {
        elo: 1200,
        division: 'Prata',
        wins: 0,
        losses: 0,
        draws: 0,
        matchHistory: [],
      },
      lastSavedAt: new Date().toISOString(),

      initDatabaseIfEmpty: () => {
        const state = get();
        const hasFictionalLegacyClubs = state.clubs && Object.values(state.clubs).some((c) => 
          c.name.includes('Xavante Pelotense') || 
          c.name.includes('Urubu da Guanabara') || 
          c.name.includes('Dourado do Pantanal') ||
          c.name.includes('Leão da Paulista') ||
          c.name.includes('Galo da Capital') ||
          c.name.includes('Raposa de Minas') ||
          c.name.includes('(Xavante)') ||
          c.id === 'xav'
        );

        const needsEuropeanUpgrade = !state.clubs?.['mci'] || !state.leagues?.['PL'];
        // IDs reais vigentes (mia/aln legados saíram na limpeza do mundo).
        const needsGlobalUpgrade = !state.clubs?.['inter_miami'] || !state.clubs?.['al_nassr'] || !state.leagues?.['MLS'];
        const hasLegacyDuplicates = hasLegacyDuplicateClubs(state.clubs);
        const hasGenericAthletes = Object.values(state.clubs || {}).some((c) =>
          (c.roster?.some((p) => p.name && (p.name.startsWith('Atleta ') || /^Atleta [A-Z]{2,5} \d+$/i.test(p.name) || p.name.includes(' undefined'))) || c.youthRoster?.some((p) => p.name?.includes(' undefined')))
        );
        const hasUnderleveledEuro = ['rma', 'mci', 'bar', 'liv', 'ars'].some((id) =>
          state.clubs?.[id]?.roster?.some((p) => !p.id.includes('-star-') && !p.id.startsWith('player-user-') && p.overall < 70)
        );
        const needsRosterPatch = state.rosterPatchVersion !== ROSTER_PATCH_2026.version ||
          hasGenericAthletes ||
          hasUnderleveledEuro ||
          !state.clubs?.['san']?.roster?.some((p) => p.name.includes('Neymar')) ||
          state.clubs?.['al_hilal']?.roster?.some((p) => p.name.includes('Neymar'));

        if (!state.clubs || Object.keys(state.clubs).length === 0 || !state.allFixtures || state.allFixtures.length === 0 || hasFictionalLegacyClubs || needsEuropeanUpgrade || needsGlobalUpgrade) {
          const freshDb = generateBrazilDatabase();
          const freshEuropean = generateEuropeanClubs();
          const freshGlobal = generateGlobalClubs();
          const rawCombined = { ...freshDb.clubs, ...freshEuropean, ...freshGlobal };
          const combinedClubs = applyRealWorldData(applyRosterPatch2026(rawCombined));

          // Clube legado removido migra p/ o equivalente real (for→fortaleza,
          // campinense→treze_pb...); só cai no fallback se não houver equivalente.
          const migrateClubId = (clubId: string) => {
            const resolved = resolveLegacyClubId(clubId) || clubId;
            return combinedClubs[resolved] ? resolved : 'brasil_pel';
          };
          const updatedPlayerProfile = state.playerProfile
            ? { ...state.playerProfile, clubId: migrateClubId(state.playerProfile.clubId) }
            : state.playerProfile;
          const updatedManagerProfile = state.managerProfile
            ? { ...state.managerProfile, clubId: migrateClubId(state.managerProfile.clubId) }
            : state.managerProfile;
          const freshCal = generateAnnualCalendar(combinedClubs, state.seasonYear || 2026, {
            userClubId: state.mode === 'player' ? updatedPlayerProfile?.clubId : updatedManagerProfile?.clubId,
            isYouthTeam: Boolean(updatedPlayerProfile?.isYouthTeam),
          });

          set({
            clubs: combinedClubs,
            rosterPatchVersion: ROSTER_PATCH_2026.version,
            realWorldVersion: REAL_WORLD_VERSION,
            leagues: freshCal.leagues,
            copaDoBrasil: freshCal.copaDoBrasil,
            sub20Tournament: freshCal.sub20Tournament,
            allFixtures: freshCal.allFixtures,
            topScorers: defaultTopScorers,
            playerProfile: updatedPlayerProfile,
            managerProfile: updatedManagerProfile,
            lastSavedAt: new Date().toISOString(),
          });
        } else if (needsRosterPatch || state.realWorldVersion !== REAL_WORLD_VERSION || hasLegacyDuplicates) {
          // Migração automática: Patch 2026 + dados reais (425 times/seleções
          // + 2ª divisões EU), preservando IDs e a carreira em andamento.
          // Clube legado duplicado/removido sai do mundo e o perfil migra p/
          // o equivalente real; calendário regenerado quando a base mudou ou
          // ainda havia duplicado (fixtures/tabelas apontavam p/ ele).
          const patchedClubs = applyRealWorldData(applyRosterPatch2026(state.clubs));
          const migrateClubId = (clubId: string) => {
            const resolved = resolveLegacyClubId(clubId) || clubId;
            return patchedClubs[resolved] ? resolved : 'brasil_pel';
          };
          const updatedPlayerProfile = state.playerProfile
            ? { ...state.playerProfile, clubId: migrateClubId(state.playerProfile.clubId) }
            : state.playerProfile;
          const updatedManagerProfile = state.managerProfile
            ? { ...state.managerProfile, clubId: migrateClubId(state.managerProfile.clubId) }
            : state.managerProfile;
          if (updatedPlayerProfile && !updatedPlayerProfile.isYouthTeam && patchedClubs[updatedPlayerProfile.clubId]) {
            const pClub = patchedClubs[updatedPlayerProfile.clubId];
            const isReserve = (updatedPlayerProfile.squadStatus || 'reserve') === 'reserve';
            const organized = organizeRosterForFormation(pClub.roster || [], pClub.tactics?.formation || '4-3-3', {
              reservePlayerId: isReserve ? updatedPlayerProfile.id : undefined,
              forceStarterId: !isReserve ? updatedPlayerProfile.id : undefined,
              userSecondaryPositions: updatedPlayerProfile.secondaryPositions,
              userAdaptability: updatedPlayerProfile.positionAdaptability,
            });
            patchedClubs[updatedPlayerProfile.clubId] = {
              ...pClub,
              roster: organized,
              lineup: organized.slice(0, 11).map((p) => p.id),
            };
          }
          if (state.realWorldVersion !== REAL_WORLD_VERSION || hasLegacyDuplicates) {
            const freshCal = generateAnnualCalendar(patchedClubs, state.seasonYear || 2026, {
              userClubId: state.mode === 'player' ? updatedPlayerProfile?.clubId : updatedManagerProfile?.clubId,
              isYouthTeam: Boolean(updatedPlayerProfile?.isYouthTeam),
            });
            set({
              clubs: patchedClubs,
              rosterPatchVersion: ROSTER_PATCH_2026.version,
              realWorldVersion: REAL_WORLD_VERSION,
              leagues: freshCal.leagues,
              copaDoBrasil: freshCal.copaDoBrasil,
              sub20Tournament: freshCal.sub20Tournament,
              allFixtures: freshCal.allFixtures,
              playerProfile: updatedPlayerProfile,
              managerProfile: updatedManagerProfile,
              lastSavedAt: new Date().toISOString(),
            });
          } else {
            set({
              clubs: patchedClubs,
              rosterPatchVersion: ROSTER_PATCH_2026.version,
              realWorldVersion: REAL_WORLD_VERSION,
              playerProfile: updatedPlayerProfile,
              managerProfile: updatedManagerProfile,
              lastSavedAt: new Date().toISOString(),
            });
          }
        }
      },

      syncOfficialClubNames: () => {
        const state = get();
        const freshDb = generateBrazilDatabase();
        const freshEuropean = generateEuropeanClubs();
        const freshGlobal = generateGlobalClubs();
        const rawCombined = { ...freshDb.clubs, ...freshEuropean, ...freshGlobal };
        const patchedClubs = applyRealWorldData(applyRosterPatch2026(rawCombined));
        const migrateClubId = (clubId: string) => {
          const resolved = resolveLegacyClubId(clubId) || clubId;
          return patchedClubs[resolved] ? resolved : 'brasil_pel';
        };
        set({
          clubs: patchedClubs,
          rosterPatchVersion: ROSTER_PATCH_2026.version,
          realWorldVersion: REAL_WORLD_VERSION,
          playerProfile: state.playerProfile
            ? { ...state.playerProfile, clubId: migrateClubId(state.playerProfile.clubId) }
            : state.playerProfile,
          managerProfile: state.managerProfile
            ? { ...state.managerProfile, clubId: migrateClubId(state.managerProfile.clubId) }
            : state.managerProfile,
          lastSavedAt: new Date().toISOString(),
        });
      },

      setRoundResultModalOpen: (open: boolean) => {
        set({ roundResultModalOpen: open });
      },

      resetGame: () => {
        const combinedClubs = freshWorldClubs(undefined);
        const freshCal = generateAnnualCalendar(combinedClubs, 2026);
        set({
          ...freshCareerReset({
            id: `news-reset-${Date.now()}`,
            week: 1,
            seasonYear: 2026,
            category: 'club',
            headline: 'Nova era começa no futebol brasileiro',
            body: 'Tudo pronto para uma nova trajetória rumo ao estrelato ou à glória como treinador.',
          }),
          mode: 'player',
          planTier: get().planTier,
          playerProfile: undefined,
          managerProfile: undefined,
          clubs: combinedClubs,
          rosterPatchVersion: ROSTER_PATCH_2026.version,
          realWorldVersion: REAL_WORLD_VERSION,
          leagues: freshCal.leagues,
          copaDoBrasil: freshCal.copaDoBrasil,
          sub20Tournament: freshCal.sub20Tournament,
          allFixtures: freshCal.allFixtures,
          topScorers: defaultTopScorers,
          flashMissions: [],
          completedFlashMissionsLastMatch: [],
          onFireStreak: { currentStreak: 0, bestStreak: 0, isOnFire: false, multiplier: 1.0, lastMatchSuccess: false },
          specialMatchEvent: undefined,
          seasonRivalry: undefined,
          lastSavedAt: new Date().toISOString(),
        });
      },

      setGuestMode: (isGuest: boolean) => set({ isGuest }),

      setTrainingFocus: (focus: TrainingFocus) => {
        const state = get();
        if (state.playerProfile) {
          set({
            playerProfile: {
              ...state.playerProfile,
              trainingFocus: focus,
            },
          });
        }
      },

      closePromotionModal: () => set({ promotionModalOpen: false }),
      closeSeasonSummaryModal: () => set({ seasonSummaryModalOpen: false }),
      closeYearSummaryModal: () => set({ yearSummaryModalOpen: false }),
      cancelSeasonSimulation: () => {
        seasonSkipCancelRequested = true;
      },

      buyLifestyleAsset: (assetId: string) => {
        const state = get();
        const player = state.playerProfile;
        if (!player) {
          return { success: false, message: 'Disponível apenas no Modo Jogador.' };
        }

        const item = LIFESTYLE_CATALOG.find((i) => i.id === assetId);
        if (!item) {
          return { success: false, message: 'Item não encontrado no catálogo.' };
        }

        if (player.lifestyleAssets.includes(item.name) || player.lifestyleAssets.includes(item.id)) {
          return { success: false, message: 'Você já possui este patrimônio!' };
        }

        if (player.bankBalance < item.price) {
          return { success: false, message: 'Saldo insuficiente na sua conta bancária!' };
        }

        const updatedBalance = player.bankBalance - item.price;
        const updatedAssets = [...player.lifestyleAssets, item.name];
        const updatedMorale = Math.min(100, player.morale + item.moraleBonus);
        const updatedReputation = Math.min(100, player.reputation + item.fameBonus);
        const updatedFamily = item.familyBonus 
          ? Math.min(100, player.relationshipFamily + item.familyBonus) 
          : player.relationshipFamily;

        const assetNews: NewsItem = {
          id: `news-lifestyle-${Date.now()}`,
          week: state.currentWeek,
          seasonYear: state.seasonYear,
          category: 'achievement',
          headline: item.headline.replace(/Craque|Atleta/g, player.name),
          body: `${player.name} comemorou a nova conquista: ${item.desc}`,
          clubId: player.clubId,
        };

        set({
          playerProfile: {
            ...player,
            bankBalance: updatedBalance,
            lifestyleAssets: updatedAssets,
            morale: updatedMorale,
            reputation: updatedReputation,
            relationshipFamily: updatedFamily,
          },
          newsFeed: [assetNews, ...state.newsFeed.slice(0, 35)],
          lastSavedAt: new Date().toISOString(),
        });

        if (!state.isGuest) {
          get().syncWithSupabase();
        }

        return { 
          success: true, 
          message: `Parabéns! ${item.name} adquirido com sucesso (+${item.hallOfFamePoints} pts no Hall da Fama)!` 
        };
      },

      buyEnergyDrink: (count: number, totalCost: number, type: NRGType = 'classic') => {
        const state = get();
        const player = state.playerProfile;
        if (!player) return { success: false, message: 'Apenas no Modo Jogador.' };
        if (!Number.isInteger(count) || count <= 0 || !Number.isFinite(totalCost) || totalCost <= 0) {
          return { success: false, message: 'Quantidade ou valor inválido.' };
        }
        if (player.bankBalance < totalCost) return { success: false, message: 'Saldo bancário insuficiente!' };

        const currentInv: NRGInventory = player.nrgInventory || { 
          classic: player.energyDrinksCount || 0, 
          power: 0, 
          focus: 0, 
          gold: 0 
        };
        const updatedInv: NRGInventory = {
          ...currentInv,
          [type]: (currentInv[type] || 0) + count,
        };
        const totalCount = updatedInv.classic + updatedInv.power + updatedInv.focus + updatedInv.gold;

        const typeLabels: Record<NRGType, string> = {
          classic: 'NRG Clássico (Verde)',
          power: 'NRG Power Turbo (Azul)',
          focus: 'NRG Focus (Rosa)',
          gold: 'NRG Extreme Gold',
        };

        set({
          playerProfile: {
            ...player,
            bankBalance: player.bankBalance - totalCost,
            nrgInventory: updatedInv,
            energyDrinksCount: totalCount,
          },
          lastSavedAt: new Date().toISOString(),
        });
        if (!state.isGuest) get().syncWithSupabase();
        return { success: true, message: `${count}x ${typeLabels[type]} comprado(s) com sucesso!` };
      },

      drinkEnergyCan: (requestedType?: NRGType) => {
        const state = get();
        const player = state.playerProfile;
        if (!player) return { success: false, message: 'Apenas no Modo Jogador.' };

        const inv: NRGInventory = player.nrgInventory || { 
          classic: player.energyDrinksCount || 0, 
          power: 0, 
          focus: 0, 
          gold: 0 
        };

        let chosenType: NRGType | null = requestedType || null;
        if (!chosenType) {
          if (inv.classic > 0) chosenType = 'classic';
          else if (inv.power > 0) chosenType = 'power';
          else if (inv.focus > 0) chosenType = 'focus';
          else if (inv.gold > 0) chosenType = 'gold';
        }

        if (!chosenType || (inv[chosenType] || 0) <= 0) {
          return { success: false, message: 'Você não possui latinhas desse tipo no estoque! Compre na Loja.' };
        }
        if (player.energy >= 100) {
          return { success: false, message: 'Sua energia já está no máximo (100%)!' };
        }

        const specs: Record<NRGType, { energy: number; morale: number; label: string }> = {
          classic: { energy: 30, morale: 3, label: 'NRG Clássico (Verde)' },
          power: { energy: 55, morale: 6, label: 'NRG Power Turbo (Azul)' },
          focus: { energy: 80, morale: 10, label: 'NRG Focus Magenta (Rosa)' },
          gold: { energy: 100, morale: 20, label: 'NRG Extreme Gold (Ouro)' },
        };

        const chosenSpec = specs[chosenType];
        const newEnergy = Math.min(100, player.energy + chosenSpec.energy);
        const newMorale = Math.min(100, player.morale + chosenSpec.morale);

        const updatedInv: NRGInventory = {
          ...inv,
          [chosenType]: Math.max(0, inv[chosenType] - 1),
        };
        const totalCount = updatedInv.classic + updatedInv.power + updatedInv.focus + updatedInv.gold;

        set({
          playerProfile: {
            ...player,
            energy: newEnergy,
            morale: newMorale,
            nrgInventory: updatedInv,
            energyDrinksCount: totalCount,
          },
          lastSavedAt: new Date().toISOString(),
        });
        if (!state.isGuest) get().syncWithSupabase();
        return { 
          success: true, 
          message: `⚡ Você bebeu um ${chosenSpec.label}! +${chosenSpec.energy}% de Energia e +${chosenSpec.morale} de Moral recuperados!` 
        };
      },

      buyAndEquipBoot: (boot: BootItem) => {
        const state = get();
        const player = state.playerProfile;
        if (!player) return { success: false, message: 'Apenas no Modo Jogador.' };
        if (!boot || !Number.isFinite(boot.price) || boot.price <= 0) {
          return { success: false, message: 'Chuteira inválida.' };
        }
        if (player.bankBalance < boot.price) return { success: false, message: 'Saldo bancário insuficiente!' };

        const equippedBoot: BootItem = {
          ...boot,
          matchesRemaining: boot.durabilityMatches,
        };

        const currentAssets = player.lifestyleAssets || [];
        const updatedAssets = currentAssets.includes(boot.name) ? currentAssets : [...currentAssets, boot.name];

        set({
          playerProfile: {
            ...player,
            bankBalance: player.bankBalance - boot.price,
            activeBoot: equippedBoot,
            lifestyleAssets: updatedAssets,
          },
          lastSavedAt: new Date().toISOString(),
        });
        if (!state.isGuest) get().syncWithSupabase();
        return { success: true, message: `Chuteira ${boot.name} equipada com sucesso! (${boot.durabilityMatches} partidas de durabilidade)` };
      },

      hireStaffMember: (member: StaffMember) => {
        const state = get();
        const player = state.playerProfile;
        if (!player) return { success: false, message: 'Apenas no Modo Jogador.' };

        const updatedStaff = {
          ...(player.staff || {}),
          [member.role]: member,
        };

        set({
          playerProfile: {
            ...player,
            staff: updatedStaff,
          },
          lastSavedAt: new Date().toISOString(),
        });
        if (!state.isGuest) get().syncWithSupabase();
        return { success: true, message: `${member.name} contratado como seu ${member.title}! Custo: R$ ${member.weeklyCost}/sem.` };
      },

      fireStaffMember: (role: 'agent' | 'physio' | 'press') => {
        const state = get();
        const player = state.playerProfile;
        if (!player) return { success: false, message: 'Apenas no Modo Jogador.' };

        const updatedStaff = { ...(player.staff || {}) };
        delete updatedStaff[role];

        set({
          playerProfile: {
            ...player,
            staff: updatedStaff,
          },
          lastSavedAt: new Date().toISOString(),
        });
        if (!state.isGuest) get().syncWithSupabase();
        return { success: true, message: 'Membro da equipe dispensado com sucesso.' };
      },

      signSponsorContract: (contract: SponsorContract) => {
        const state = get();
        const player = state.playerProfile;
        if (!player) return { success: false, message: 'Apenas no Modo Jogador.' };

        // Oferta canônica do catálogo: valores vindos da UI não são confiáveis.
        const offer = SPONSOR_OFFERS.find((o) => o.id === contract.id);
        if (!offer) return { success: false, message: 'Oferta de patrocínio desconhecida.' };

        const eligibility = checkSponsorEligibility(offer, player);
        if (!eligibility.ok) return { success: false, message: eligibility.message };

        set({
          playerProfile: {
            ...player,
            sponsors: [...(player.sponsors || []), { ...offer }],
            reputation: Math.min(100, player.reputation + 2),
          },
          newsFeed: [
            {
              id: `news-spon-${Date.now()}`,
              week: state.currentWeek,
              seasonYear: state.seasonYear,
              category: 'achievement',
              headline: `${player.name} assina contrato com a marca ${offer.brandName}!`,
              body: `O atleta agora recebe R$ ${offer.weeklyPay}/semana mais bônus de R$ ${offer.goalBonus} por gol marcado.`,
              clubId: player.clubId,
            },
            ...state.newsFeed,
          ],
          lastSavedAt: new Date().toISOString(),
        });
        if (!state.isGuest) get().syncWithSupabase();
        return { success: true, message: `Contrato assinado com ${offer.brandName}! R$ ${offer.weeklyPay}/sem + R$ ${offer.goalBonus}/gol.` };
      },

      applyMinigameResult: ({ trainingSkill }) => {
        const state = get();
        const player = state.playerProfile;
        if (!player) return { success: false, message: 'Apenas no Modo Jogador.', remainingThisWeek: 0 };

        // Minigame de treino NÃO gera gol/assistência de carreira: só treina
        // atributo, com limite semanal de ganhos (anti-farm).
        const sameWeek =
          player.trainingGainsWeek === state.currentWeek &&
          player.trainingGainsSeasonYear === state.seasonYear;
        const gainsThisWeek = sameWeek ? (player.trainingGainsThisWeek || 0) : 0;
        const remaining = Math.max(0, TRAINING_WEEKLY_GAIN_LIMIT - gainsThisWeek);

        const attributeKey = trainingSkill ? TRAINING_SKILL_TO_ATTRIBUTE[trainingSkill] : undefined;
        if (!attributeKey) {
          return { success: false, message: 'Treino sem fundamento válido.', remainingThisWeek: remaining };
        }
        if (remaining <= 0) {
          return {
            success: false,
            message: `Limite semanal de treino atingido (${TRAINING_WEEKLY_GAIN_LIMIT} ganhos). Volte na próxima semana.`,
            remainingThisWeek: 0,
          };
        }

        const currentValue = (player.attributes as unknown as Record<string, number | undefined>)[attributeKey] || 50;
        const cap = trainingAttributeCap(player.potential || 90);
        if (currentValue >= cap) {
          return {
            success: false,
            message: `Atributo já no teto de treino (${cap}). Evolua jogando partidas.`,
            remainingThisWeek: remaining,
          };
        }
        // Ganho fracionário anti-farm (applyTrainingGain): antes +1 inteiro
        // × 3/semana farmava +144 pontos/temporada e quebrava a escada.
        // Técnico de elite faz a fração render quase dobrado às vezes.
        const playerClub = state.clubs[player.clubId];
        const coachBonus = Math.random() < coachTrainingBonusChance(playerClub?.coachRating)
          + coachDevelopmentBonusChance(playerClub?.coachRating, playerClub?.coachStyle, playerClub?.coachName, player.age);
        const gain = applyTrainingGain(player, attributeKey as AttributeKey, coachBonus);
        const newValue = (gain.updatedProfile.attributes as unknown as Record<string, number | undefined>)[attributeKey] || currentValue;

        set({
          playerProfile: {
            ...gain.updatedProfile,
            morale: Math.min(100, player.morale + 2),
            trainingGainsWeek: state.currentWeek,
            trainingGainsSeasonYear: state.seasonYear,
            trainingGainsThisWeek: gainsThisWeek + 1,
          },
          lastSavedAt: new Date().toISOString(),
        });
        if (!state.isGuest) get().syncWithSupabase();
        const progressPct = Math.round(gain.progress * 100);
        return {
          success: true,
          message: gain.applied > 0
            ? `Treino rendeu +${gain.applied} em ${attributeKey} (agora ${newValue})${coachBonus ? ` — mão do técnico ${playerClub?.coachName || ''}` : ''}. Restam ${remaining - 1} ganho(s) nesta semana.`
            : `Treino rendeu progresso em ${attributeKey}: ${progressPct}% rumo ao próximo ponto (atributo em ${newValue})${coachBonus ? ` — mão do técnico ${playerClub?.coachName || ''}` : ''}. Restam ${remaining - 1} ganho(s) nesta semana.`,
          remainingThisWeek: remaining - 1,
        };
      },

      applyFreestyleResult: ({ sessionId, score, bestChain, tricks, shells, wonBattle, mode, won }) => {
        const state = get();
        const player = state.playerProfile;
        if (!player) return { success: false, message: 'Freestyle é do Modo Jogador.' };
        const prev = player.freestyle ?? { bestScore: 0, bestChain: 0, sessions: 0 };
        if (prev.lastSessionId === sessionId) return { success: true, message: 'Sessão de freestyle já registrada.' };
        const safeScore = Math.max(0, Math.min(20000, Math.floor(score || 0)));
        const safeChain = Math.max(0, Math.min(99, Math.floor(bestChain || 0)));
        const careerReward = freestyleCareerReward({
          mode,
          score: safeScore,
          bestChain: safeChain,
          won: Boolean(won || wonBattle),
          rewardScore: freestyleRewardScoreForDivision(state.clubs[player.clubId]?.division),
          rewardChain: FREESTYLE_REWARD_CHAIN,
        });
        const eligible = careerReward.eligible;
        const rewardedThisWeek = prev.lastRewardWeek === state.currentWeek && prev.lastRewardSeasonYear === state.seasonYear;
        const sameShellWeek = prev.shellsWeek === state.currentWeek && prev.shellsWeekSeasonYear === state.seasonYear;
        const shellsEarnedThisWeek = sameShellWeek ? (prev.shellsEarnedThisWeek || 0) : 0;
        const shellGrant = Math.max(0, Math.min(4, Math.floor(shells || 0), 8 - shellsEarnedThisWeek));
        const freestyle = {
          bestScore: Math.max(prev.bestScore || 0, safeScore),
          bestChain: Math.max(prev.bestChain || 0, safeChain),
          sessions: (prev.sessions || 0) + 1,
          totalTricks: (prev.totalTricks || 0) + Math.max(0, Math.floor(tricks || 0)),
          shells: (prev.shells || 0) + shellGrant,
          shellsWeek: state.currentWeek,
          shellsWeekSeasonYear: state.seasonYear,
          shellsEarnedThisWeek: shellsEarnedThisWeek + shellGrant,
          battleWins: (prev.battleWins || 0) + (wonBattle ? 1 : 0),
          x1Wins: (prev.x1Wins || 0) + (mode === 'x1' && won ? 1 : 0),
          x2Wins: (prev.x2Wins || 0) + (mode === 'x2' && won ? 1 : 0),
          pannaWins: (prev.pannaWins || 0) + (mode === 'panna' && won ? 1 : 0),
          ruaWins: (prev.ruaWins || 0) + (mode === 'rua' && won ? 1 : 0),
          lastSessionId: sessionId,
          lastRewardWeek: eligible && !rewardedThisWeek ? state.currentWeek : prev.lastRewardWeek,
          lastRewardSeasonYear: eligible && !rewardedThisWeek ? state.seasonYear : prev.lastRewardSeasonYear,
          celebrationId: prev.celebrationId,
          tournamentTitles: prev.tournamentTitles,
          bestTournamentRound: prev.bestTournamentRound,
          customization: prev.customization,
          lifestyle: prev.lifestyle,
          lifeReputation: prev.lifeReputation,
          careerRisk: prev.careerRisk,
        };
        set({
          playerProfile: {
            ...player,
            freestyle,
            reputation: eligible && !rewardedThisWeek ? Math.min(100, player.reputation + 1) : player.reputation,
          },
          lastSavedAt: new Date().toISOString(),
        });
        let message = `Freestyle: ${safeScore} pts, sequência x${safeChain}, +${shellGrant} concha(s)${shellGrant < Math.max(0, Math.floor(shells || 0)) ? ' (teto semanal de conchas)' : ''}. Recorde ${freestyle.bestScore}.`;
        if (eligible && !rewardedThisWeek) {
          // Desempenho→carreira: atributo específico do modo pelo pool
          // semanal de treino + reputação; excelente ainda dá moral extra.
          const train = get().applyMinigameResult({ goalsScored: 0, ratingBonus: 0, trainingSkill: careerReward.trainingSkill });
          if (careerReward.moraleExtra > 0) {
            const current = get().playerProfile;
            if (current) {
              set({ playerProfile: { ...current, morale: Math.min(100, current.morale + careerReward.moraleExtra) } });
            }
          }
          message += ` Desempenho ${careerReward.tier} (${careerReward.focusLabel}): reputação +1${careerReward.moraleExtra ? `, moral +${careerReward.moraleExtra}` : ''}. ${train.message}`;
        } else if (eligible) {
          message += ' Recompensa da semana já resgatada — recorde e conchas valem.';
        }
        if (!state.isGuest) get().syncWithSupabase();
        return { success: true, message };
      },

      setCelebration: (celebrationId) => {
        const state = get();
        const player = state.playerProfile;
        if (!player) return { success: false, message: 'Comemoração é do Modo Jogador.' };
        const shells = player.freestyle?.shells ?? 0;
        const celebration = CELEBRATIONS.find((c) => c.id === celebrationId);
        if (!celebration) return { success: false, message: 'Comemoração não encontrada.' };
        if (shells < celebration.unlockShells) return { success: false, message: `"${celebration.name}" libera com ${celebration.unlockShells} conchas (você tem ${shells}).` };
        set({
          playerProfile: { ...player, freestyle: { bestScore: 0, bestChain: 0, sessions: 0, ...player.freestyle, celebrationId } },
          lastSavedAt: new Date().toISOString(),
        });
        if (!state.isGuest) get().syncWithSupabase();
        return { success: true, message: `Comemoração escolhida: ${celebration.name} ${celebration.icon}` };
      },

      updateFreestyleProfile: (patch) => {
        const state = get();
        const player = state.playerProfile;
        if (!player) return { success: false, message: 'Perfil é do Modo Jogador.' };
        set({
          playerProfile: {
            ...player,
            freestyle: { bestScore: 0, bestChain: 0, sessions: 0, ...player.freestyle, ...patch },
          },
          lastSavedAt: new Date().toISOString(),
        });
        if (!state.isGuest) get().syncWithSupabase();
        return { success: true, message: 'Perfil salvo.' };
      },

      dismissControversy: () => set({ pendingControversy: undefined }),

      triggerRandomControversy: () => {
        const state = get();
        const answeredIds = (state.controversyHistory || []).map((h) => h.event.id);
        const unvisited = HISTORICAL_CONTROVERSIES.filter((c) => !answeredIds.includes(c.id));
        const pool = unvisited.length > 0 ? unvisited : HISTORICAL_CONTROVERSIES;
        const selected = pool[Math.floor(Math.random() * pool.length)];
        set({ pendingControversy: selected });
      },

      answerControversy: (optionId: string) => {
        const state = get();
        const event = state.pendingControversy;
        if (!event) return;

        const opt = event.options.find((o) => o.id === optionId) || event.options[0];
        const currentActorName = state.playerProfile?.name || state.managerProfile?.name || 'Craque';
        const currentClubId = state.playerProfile?.clubId || state.managerProfile?.clubId;

        // Atualiza Perfil do Atleta
        let updatedPlayerProfile = state.playerProfile;
        if (updatedPlayerProfile) {
          const cons = opt.consequences;
          updatedPlayerProfile = {
            ...updatedPlayerProfile,
            morale: Math.min(100, Math.max(0, updatedPlayerProfile.morale + (cons.morale || 0))),
            relationshipManager: Math.min(100, Math.max(0, updatedPlayerProfile.relationshipManager + (cons.relationshipManager || 0))),
            relationshipFans: Math.min(100, Math.max(0, updatedPlayerProfile.relationshipFans + (cons.relationshipFans || 0))),
            relationshipFamily: Math.min(100, Math.max(0, updatedPlayerProfile.relationshipFamily + (cons.relationshipFamily || 0))),
            reputation: Math.min(100, Math.max(0, updatedPlayerProfile.reputation + (cons.reputation || 0))),
            bankBalance: Math.max(0, updatedPlayerProfile.bankBalance + (cons.bankBalance || 0)),
          };
        }

        // Atualiza Perfil do Treinador
        let updatedManagerProfile = state.managerProfile;
        if (updatedManagerProfile) {
          const cons = opt.consequences;
          updatedManagerProfile = {
            ...updatedManagerProfile,
            boardConfidence: Math.min(100, Math.max(0, updatedManagerProfile.boardConfidence + (cons.boardConfidence || cons.relationshipManager || 0))),
            fansConfidence: Math.min(100, Math.max(0, updatedManagerProfile.fansConfidence + (cons.relationshipFans || 0))),
            reputation: Math.min(100, Math.max(0, updatedManagerProfile.reputation + (cons.reputation || 0))),
          };
        }

        // Gera Notícia Polêmica de Impacto no Feed
        const formattedHeadline = opt.headline
          .replace(/Craque|Atleta/g, currentActorName)
          .replace(/Jogador/g, currentActorName);

        const controversyNewsItem: NewsItem = {
          id: `news-controversy-${Date.now()}`,
          week: state.currentWeek,
          seasonYear: state.seasonYear,
          category: 'drama',
          headline: formattedHeadline,
          body: opt.newsBody,
          quote: opt.quote,
          mediaCommentary: opt.mediaCommentary,
          realLifeInspiration: event.realLifeInspiration,
          clubId: currentClubId,
        };

        const newHistoryItem: AnsweredControversy = {
          event,
          chosenOption: opt,
          week: state.currentWeek,
          seasonYear: state.seasonYear,
          answeredAt: new Date().toISOString(),
        };

        const updatedHistory = [newHistoryItem, ...(state.controversyHistory || [])].slice(0, 40);

        set({
          playerProfile: updatedPlayerProfile,
          managerProfile: updatedManagerProfile,
          careerStory: storyFromLegacy({ ...state, playerProfile: updatedPlayerProfile, managerProfile: updatedManagerProfile }),
          pendingControversy: undefined,
          controversyHistory: updatedHistory,
          newsFeed: [controversyNewsItem, ...state.newsFeed.slice(0, 35)],
          lastSavedAt: new Date().toISOString(),
        });

        if (!state.isGuest) {
          get().syncWithSupabase();
        }
      },

      acceptTransferOffer: () => {
        const state = get();
        const offer = state.pendingTransferOffer;
        if (!offer) return;

        const targetClub = state.clubs[offer.fromClubId];
        // Proposta só vale dentro da janela e para clube de verdade (sem
        // seleção). Agente livre assina a qualquer momento (regra real).
        const freeAgentSigning = state.mode === 'player' && !!state.playerProfile?.isFreeAgent;
        if (!targetClub || targetClub.isNationalTeam || (!freeAgentSigning && !isTransferWindowOpen(state.currentWeek))) {
          set({ pendingTransferOffer: undefined });
          return;
        }

        if (state.mode === 'player' && state.playerProfile) {
          const profile = state.playerProfile;
          const oldClub = state.clubs[profile.clubId];
          if ((!oldClub && !profile.isFreeAgent) || (oldClub && oldClub.id === targetClub.id && !profile.isFreeAgent)) {
            set({ pendingTransferOffer: undefined });
            return;
          }

          const updatedPlayer = {
            ...profile,
            clubId: targetClub.id,
            isYouthTeam: false,
            weeklyWage: offer.weeklyWageOffer,
            bankBalance: profile.bankBalance + offer.signingBonus,
            reputation: Math.min(99, profile.reputation + 6),
            isFreeAgent: false,
            freeAgentSinceWeek: undefined,
            contractWeeksRemaining: offer.contractDurationYears * 48,
            morale: Math.min(100, profile.morale + 6),
          };

          // Move o atleta de verdade: sai do elenco/base do clube antigo
          // (sem fantasma marcando pelo clube anterior) e entra no novo.
          const userEntry: Player = {
            id: profile.id,
            name: profile.name,
            nickname: profile.nickname,
            age: profile.age,
            position: profile.position,
            attributes: profile.attributes,
            overall: profile.overall,
            potential: profile.potential,
            energy: profile.energy,
            morale: profile.morale,
            marketValue: 1500000,
            wage: offer.weeklyWageOffer,
            contractWeeks: offer.contractDurationYears * 48,
            isYouth: false,
            jerseyNumber: profile.jerseyNumber,
            stats: {
              goals: profile.stats?.goals || 0,
              assists: profile.stats?.assists || 0,
              matches: profile.stats?.matchesPlayed || 0,
              averageRating: profile.stats?.averageRating || 6.0,
            },
          };
          const stripUser = (list: Player[] | undefined) => (list || []).filter((pl) => pl.id !== profile.id);
          const updatedClubs = {
            ...state.clubs,
            ...(oldClub && oldClub.id !== targetClub.id ? {
              [oldClub.id]: {
                ...oldClub,
                roster: stripUser(oldClub.roster),
                youthRoster: stripUser(oldClub.youthRoster),
                lineup: (oldClub.lineup || []).filter((id) => id !== profile.id),
              },
            } : {}),
            [targetClub.id]: {
              ...targetClub,
              roster: [...stripUser(targetClub.roster), userEntry],
              youthRoster: stripUser(targetClub.youthRoster),
            },
          };

          const newsItem: NewsItem = {
            id: `news-transfer-${Date.now()}`,
            week: state.currentWeek,
            seasonYear: state.seasonYear,
            category: 'club',
            headline: `BOMBA NO MERCADO! ${updatedPlayer.name} assina com o ${targetClub.name}!`,
            body: `Em uma das transferências mais comentadas da janela, o ${targetClub.name} confirmou a chegada do atleta com luvas de R$ ${offer.signingBonus.toLocaleString('pt-BR')} e contrato de ${offer.contractDurationYears} temporadas.`,
            imageUrl: '/images/news/mercado.webp',
            imageCaption: `${updatedPlayer.name} veste o manto do ${targetClub.name} em apresentação oficial`,
            portalName: 'GE Globo Esporte',
            authorName: 'André Rizek',
            likesCount: 5200,
            commentsCount: 890,
          };

          set({
            clubs: updatedClubs,
            playerProfile: updatedPlayer,
            pendingTransferOffer: undefined,
            newsFeed: [newsItem, ...state.newsFeed].slice(0, 60),
            lastSavedAt: new Date().toISOString(),
          });
        } else if (state.mode === 'manager' && state.managerProfile) {
          const updatedManager = {
            ...state.managerProfile,
            clubId: targetClub.id,
            reputation: Math.min(99, state.managerProfile.reputation + 5),
            // Demitido que aceita novo clube volta ao comando de verdade.
            dismissed: false,
            dismissedReason: undefined,
            boardWarning: undefined,
            boardConfidence: Math.max(55, state.managerProfile.boardConfidence ?? 60),
            boardTrust: Math.max(55, state.managerProfile.boardConfidence ?? 60),
            fansConfidence: Math.max(50, state.managerProfile.fansConfidence ?? 60),
            fanApproval: Math.max(50, state.managerProfile.fanApproval ?? 60),
          };

          const newsItem: NewsItem = {
            id: `news-transfer-mgr-${Date.now()}`,
            week: state.currentWeek,
            seasonYear: state.seasonYear,
            category: 'club',
            headline: `NOVO COMANDANTE! ${updatedManager.name} assume a prancheta do ${targetClub.name}!`,
            body: `A diretoria agiu rápido no mercado e anunciou ${updatedManager.name} para liderar o novo projeto.`,
            imageUrl: '/images/news/coletiva.webp',
            imageCaption: 'Apresentação do novo treinador em coletiva de imprensa',
            portalName: 'UOL Esporte',
            authorName: 'Mauro Cezar',
            likesCount: 3800,
            commentsCount: 620,
          };

          set({
            managerProfile: updatedManager,
            // Luvas prometidas ao técnico entram como verba do clube novo.
            clubs: {
              ...state.clubs,
              [targetClub.id]: {
                ...targetClub,
                budget: (targetClub.budget || 0) + offer.signingBonus,
                transferBudget: (targetClub.transferBudget ?? targetClub.budget ?? 0) + offer.signingBonus,
              },
            },
            pendingTransferOffer: undefined,
            newsFeed: [newsItem, ...state.newsFeed].slice(0, 60),
            lastSavedAt: new Date().toISOString(),
          });
        }

        if (!state.isGuest) {
          get().syncWithSupabase();
        }
      },

      rejectTransferOffer: () => {
        // Recusar não libera sondagem imediata: o cooldown da sondagem vale.
        set({ pendingTransferOffer: undefined });
      },

      negotiateTransferOffer: () => {
        const state = get();
        const offer = state.pendingTransferOffer;
        if (!offer || state.mode !== 'player' || !state.playerProfile) {
          return { success: false, message: 'Nenhuma proposta pra negociar.' };
        }
        const club = state.clubs[offer.fromClubId];
        const result = negotiateWage({
          currentOffer: offer.weeklyWageOffer,
          division: offer.division,
          overall: state.playerProfile.overall,
          minOverallForClub: club ? clubMinOverallForInterest(club) : 60,
          roundsUsed: offer.negotiationRounds ?? 0,
        });
        set({
          pendingTransferOffer: {
            ...offer,
            weeklyWageOffer: result.weeklyWageOffer,
            negotiationRounds: (offer.negotiationRounds ?? 0) + 1,
          },
        });
        return { success: result.accepted, message: result.message };
      },

      requestRescission: () => {
        const state = get();
        if (state.mode !== 'player' || !state.playerProfile) {
          return { success: false, message: 'Rescisão é do modo jogador.' };
        }
        const profile = state.playerProfile;
        if (profile.isFreeAgent) {
          return { success: false, message: 'Você já está sem clube (agente livre). Sonde propostas no Mercado da Bola.' };
        }
        const club = state.clubs[profile.clubId];
        const quote = rescissionQuote({
          weeklyWage: profile.weeklyWage,
          contractWeeksRemaining: profile.contractWeeksRemaining,
          boardRelationship: profile.boardRelationship,
          relationshipFans: profile.relationshipFans,
          isYouthTeam: profile.isYouthTeam,
        });
        if (profile.bankBalance < quote.fine) {
          return {
            success: false,
            message: `Multa de R$ ${quote.fine.toLocaleString('pt-BR')} maior que seu saldo (R$ ${profile.bankBalance.toLocaleString('pt-BR')}). Junte grana ou espere proposta de transferência.`,
          };
        }
        const stripUser = (list: Player[] | undefined) => (list || []).filter((pl) => pl.id !== profile.id);
        const updatedClubs = club ? {
          ...state.clubs,
          [club.id]: {
            ...club,
            roster: stripUser(club.roster),
            youthRoster: stripUser(club.youthRoster),
            lineup: (club.lineup || []).filter((id) => id !== profile.id),
          },
        } : state.clubs;
        const clamp = (v: number) => Math.max(0, Math.min(100, v));
        const newsItem: NewsItem = {
          id: `news-rescisao-${Date.now()}`,
          week: state.currentWeek,
          seasonYear: state.seasonYear,
          category: 'club',
          headline: `${profile.name} rescinde com o ${club?.name || 'clube'} e fica livre no mercado!`,
          body: quote.fine > 0
            ? `O atleta pagou a multa de R$ ${quote.fine.toLocaleString('pt-BR')} e está sem clube. Torcida e diretoria não esconderam a mágoa.`
            : 'O atleta deixou o clube sem multa e está livre para assinar com quem quiser.',
          imageUrl: '/images/news/mercado.webp',
          imageCaption: `${profile.name} deixa o clube e vira agente livre`,
          portalName: 'GE Globo Esporte',
          authorName: 'André Rizek',
          likesCount: 2400,
          commentsCount: 610,
        };
        set({
          clubs: updatedClubs,
          playerProfile: {
            ...profile,
            isFreeAgent: true,
            freeAgentSinceWeek: state.currentWeek,
            contractWeeksRemaining: 0,
            weeklyWage: 0,
            bankBalance: profile.bankBalance - quote.fine,
            morale: clamp(profile.morale + quote.moraleDelta),
            boardRelationship: clamp((profile.boardRelationship ?? 60) + quote.boardDelta),
            relationshipFans: clamp(profile.relationshipFans + quote.fansDelta),
            fanApproval: clamp((profile.fanApproval ?? profile.relationshipFans) + quote.fansDelta),
            relationshipManager: clamp(profile.relationshipManager - 10),
            reputation: clamp(profile.reputation + quote.reputationDelta),
            isCaptain: false,
          },
          pendingTransferOffer: undefined,
          newsFeed: [newsItem, ...state.newsFeed].slice(0, 60),
          lastSavedAt: new Date().toISOString(),
        });
        if (!state.isGuest) get().syncWithSupabase();
        return { success: true, message: `Contrato rescindido. ${quote.message}` };
      },

      triggerTransferOffer: () => {
        const state = get();
        if (state.pendingTransferOffer) {
          return { success: true, message: 'Você já tem uma proposta na mesa.' };
        }
        const isFreeAgent = state.mode === 'player' && !!state.playerProfile?.isFreeAgent;
        if (!isFreeAgent && !isTransferWindowOpen(state.currentWeek)) {
          return {
            success: false,
            message: 'Janela de transferências fechada. Sondagens só nas semanas 1–6 e 22–26. (Agente livre pode assinar fora da janela.)',
          };
        }
        const nowAbs = absoluteWeek(state.seasonYear, state.currentWeek);
        if (state.lastTransferProbeWeek !== undefined && state.lastTransferProbeSeasonYear !== undefined) {
          const lastAbs = absoluteWeek(state.lastTransferProbeSeasonYear, state.lastTransferProbeWeek);
          const wait = TRANSFER_PROBE_COOLDOWN_WEEKS - (nowAbs - lastAbs);
          if (wait > 0) {
            return {
              success: false,
              message: `Seu empresário já sondou o mercado há pouco. Nova sondagem em ${wait} semana(s).`,
            };
          }
        }

        const isPlayerMode = state.mode === 'player' && !!state.playerProfile;
        const currentClubId = isPlayerMode ? state.playerProfile?.clubId : state.managerProfile?.clubId;
        const currentClub = currentClubId ? state.clubs[currentClubId] : undefined;
        const athleteOverall = isPlayerMode
          ? (state.playerProfile?.overall || 50)
          : (state.managerProfile?.reputation || 50);
        const currentWage = isPlayerMode ? (state.playerProfile?.isFreeAgent ? freeAgentBaseWage(state.playerProfile.overall) : (state.playerProfile?.weeklyWage || 1200)) : 0;

        // Só clubes com interesse real: nível compatível com o OVR, sem
        // seleção nacional e com teto salarial acima do salário atual.
        // No modo treinador, o "OVR" é a reputação e não há salário em jogo.
        const candidates = Object.values(state.clubs).filter((club) => {
          if (!isFreeAgent && currentClub && divisionRank(club.division) < divisionRank(currentClub.division)) return false;
          const interest = checkClubInterest(club, {
            overall: athleteOverall,
            // Agente livre não tem salário atual a cobrir: interesse é por OVR.
            weeklyWage: isPlayerMode && !isFreeAgent ? currentWage : 0,
            currentClubId: isFreeAgent ? undefined : currentClubId,
            reputation: state.playerProfile?.reputation,
            age: state.playerProfile?.age,
          });
          return interest.interested;
        });

        // A sondagem consome o cooldown mesmo sem proposta (anti-reroll).
        const probeStamp = {
          lastTransferProbeWeek: state.currentWeek,
          lastTransferProbeSeasonYear: state.seasonYear,
        };

        if (candidates.length === 0) {
          set(probeStamp);
          return {
            success: false,
            message: 'Nenhum clube demonstrou interesse agora. Suba seu OVR/reputação e tente na próxima janela.',
          };
        }

        const targetClub = pickTransferCandidate(
          candidates, currentClub ? divisionRank(currentClub.division) : 1,
        ) || candidates[0];
        const offerWage = isPlayerMode
          ? offeredWageFor(targetClub, currentWage, Math.random, {
              overall: athleteOverall, reputation: state.playerProfile?.reputation,
            })
          : 0;
        const offer: TransferOffer = {
          id: `offer-${Date.now()}`,
          fromClubId: targetClub.id,
          fromClubName: targetClub.name,
          division: targetClub.division,
          primaryColor: targetClub.primaryColor,
          secondaryColor: targetClub.secondaryColor,
          shortName: targetClub.shortName,
          weeklyWageOffer: offerWage,
          signingBonus: isPlayerMode ? signingBonusFor(offerWage) : 0,
          contractDurationYears: divisionRank(targetClub.division) >= 5 ? 4 : 3,
          roleOffered: divisionRank(targetClub.division) >= 5 ? 'Estrela Internacional' : 'Titular Absoluto',
          reason: `A diretoria e comissão técnica do ${targetClub.name} monitoram suas atuações e enxergam em você a peça que faltava para os objetivos do clube.`,
        };

        set({ pendingTransferOffer: offer, ...probeStamp });
        return { success: true, message: `Proposta do ${targetClub.name} na mesa!` };
      },

      setPlanTier: (tier: 'free' | 'pro') => {
        set({ planTier: tier });
      },

      setMatchSimSystem: (system: MatchSimSystem) => {
        const state = get();
        if (state.playerProfile) {
          set({
            playerProfile: {
              ...state.playerProfile,
              matchSimSystem: system,
            },
          });
        } else if (state.managerProfile) {
          set({
            managerProfile: {
              ...state.managerProfile,
              matchSimSystem: system,
            },
          });
        }
      },
      setGraphicsQuality: (quality) => {
        set({ graphicsQuality: quality });
        try { localStorage.setItem('bnr_graphics_quality', quality); } catch { /* segue */ }
      },
      setMatchPlayPreference: (pref) => {
        set({ matchPlayPreference: pref });
      },
      setLanguageMode: (mode) => {
        set({ languageMode: mode === 'sem-palavrao' ? 'sem-palavrao' : 'completa' });
      },
      setNavPreset: (preset) => {
        const ok = ['essencial', 'carreira', 'rapido', 'tecnico', 'amigos', 'completo'].includes(preset);
        set({ navPreset: ok ? preset : 'essencial' });
      },

      startPlayerCareer: ({ 
        name, 
        nickname, 
        age, 
        position, 
        style = 'artilheiro', 
        clubId,
        height = 178,
        weight = 74,
        preferredFoot = 'right',
        jerseyNumber = 9,
        specialties = ['finishing', 'speed', 'dribbling'],
        careerLength = 12,
        matchSimSystem = 'instant',
        nationality = 'Brasil',
        skinTone = 3,
        preferredKit = 'home',
        avatar,
        goldPlayStyle = 'rapid_gold',
        legendArchetype = 'neymar_joy',
        gender = 'masculino'
      }) => {
        const state = get();
        // Ambidestro é PRO: gate aqui, não só no botão (rebaixar depois
        // de selecionar na tela não pode criar ambidestro grátis).
        preferredFoot = resolvePreferredFoot(state.planTier, preferredFoot);
        // Trava de faixa na porta da store: campo da tela sem clamp (ex.:
        // camisa 1099 digitada) não pode virar dado da carreira.
        age = Math.max(14, Math.min(45, Math.round(age) || 17));
        height = Math.max(160, Math.min(205, Math.round(height) || 178));
        weight = Math.max(55, Math.min(105, Math.round(weight) || 74));
        jerseyNumber = Math.max(1, Math.min(99, Math.round(jerseyNumber) || 9));
        specialties = [...new Set(specialties)].slice(0, 3);
        // Pele: a cor do avatar manda no tom numérico (minigames leem o número).
        const SKIN_HEX_TO_ID: Record<string, number> = {
          '#fde5d2': 1, '#f5cba7': 2, '#c68b59': 3, '#9e673a': 4, '#6a3b1f': 5, '#3a1e12': 6,
        };
        if (avatar?.skinTone && SKIN_HEX_TO_ID[avatar.skinTone]) {
          skinTone = SKIN_HEX_TO_ID[avatar.skinTone];
        } else {
          skinTone = Math.max(1, Math.min(6, Math.round(skinTone) || 3));
        }
        if (avatar) avatar = { ...avatar, jerseyNumber };
        // Carreira nova = mundo novo: sem elenco/orçamento/divisão herdados
        // da carreira anterior (só clube customizado de pack sobrevive).
        const availableClubs = freshWorldClubs(state.clubs);

        // Clube legado de save antigo vira o equivalente no mundo limpo e
        // o gate free/pro valida na store: free só começa na Série D,
        // mesmo se a busca da UI entregar um gigante (ex.: Real Madrid).
        const club = resolveStartingClub(availableClubs, resolveLegacyClubId(clubId) || clubId, state.planTier) || Object.values(availableClubs)[0];
        const archetypeDef = getLegendArchetype(legendArchetype);

        // 1. Calibração do Overall pela Idade Inicial (14 Atributos Oficiais)
        const ageDelta = Math.round((age - 18) * 2.8);

        const baseAttrs: PlayerAttributes = {
          pace: Math.min(88, Math.max(38, 58 + ageDelta)),
          dribbling: Math.min(88, Math.max(38, 56 + ageDelta)),
          tackling: Math.min(88, Math.max(38, 48 + ageDelta)),
          defending: Math.min(88, Math.max(38, 48 + ageDelta)),
          attacking: Math.min(88, Math.max(38, 54 + ageDelta)),
          finishing: Math.min(88, Math.max(38, 54 + ageDelta)),
          passing: Math.min(88, Math.max(38, 54 + ageDelta)),
          positioning: Math.min(88, Math.max(38, 52 + ageDelta)),
          heading: Math.min(88, Math.max(38, 50 + ageDelta)),
          crossing: Math.min(88, Math.max(38, 52 + ageDelta)),
          shooting: Math.min(88, Math.max(38, 54 + ageDelta)),
          jumping: Math.min(88, Math.max(38, 52 + ageDelta)),
          playmaker: Math.min(88, Math.max(38, 53 + ageDelta)),
          elasticity: position === 'GOL' ? Math.min(90, Math.max(45, 62 + ageDelta)) : Math.min(80, Math.max(35, 48 + ageDelta)),
          // Legados
          physical: Math.min(84, Math.max(38, 52 + ageDelta)),
          vision: Math.min(84, Math.max(38, 53 + ageDelta)),
          composure: Math.min(84, Math.max(38, 52 + ageDelta)),
        };

        // Bônus do Arquétipo Lendário Inspirado
        if (archetypeDef.initialBoost) {
          const boostTarget = baseAttrs as unknown as Record<string, number | undefined>;
          Object.entries(archetypeDef.initialBoost).forEach(([attrKey, boostVal]) => {
            if (typeof boostTarget[attrKey] === 'number') {
              boostTarget[attrKey] = Math.min(92, (boostTarget[attrKey] || 50) + (boostVal || 0));
            }
          });
        }

        // 2. Impacto da Altura e Peso na Física do Jogador
        if (height >= 188) {
          baseAttrs.heading += 6;
          baseAttrs.jumping += 5;
          baseAttrs.pace = Math.max(36, baseAttrs.pace - 4);
          baseAttrs.dribbling = Math.max(36, baseAttrs.dribbling - 4);
        } else if (height <= 172) {
          baseAttrs.pace += 5;
          baseAttrs.dribbling += 6;
          baseAttrs.heading = Math.max(35, baseAttrs.heading - 4);
          baseAttrs.jumping = Math.max(35, baseAttrs.jumping - 4);
        }

        if (weight >= 82) {
          baseAttrs.tackling += 3;
          baseAttrs.defending += 3;
        } else if (weight <= 66) {
          baseAttrs.pace += 3;
          baseAttrs.dribbling += 3;
        }

        // 3. Impacto Tático do Pé Dominante x Posição (Pontos Positivos & Negativos)
        let tacticalRoleBonus = 'Posição Regular';
        const tacticalPros: string[] = [];
        const tacticalCons: string[] = [];

        if (position === 'PE') {
          if (preferredFoot === 'right') {
            baseAttrs.finishing += 6;
            baseAttrs.shooting += 4;
            baseAttrs.dribbling += 3;
            baseAttrs.crossing = Math.max(35, baseAttrs.crossing - 6);
            baseAttrs.pace = Math.max(35, baseAttrs.pace - 3);
            tacticalRoleBonus = 'Ponta Esquerda Invertido (Corte para dentro & Finalização)';
            tacticalPros.push('Corte seco para o meio e finalização colocada no ângulo (+6 Finalização, +4 Chute)');
            tacticalCons.push('Dificuldade de ir ao fundo na linha de cal e cruzar de primeira (-6 Cruzamento, -3 Velocidade na cal)');
          } else if (preferredFoot === 'left') {
            baseAttrs.crossing += 6;
            baseAttrs.pace += 4;
            baseAttrs.passing += 3;
            baseAttrs.finishing = Math.max(35, baseAttrs.finishing - 6);
            baseAttrs.shooting = Math.max(35, baseAttrs.shooting - 5);
            tacticalRoleBonus = 'Ponta Esquerda Clássico (Linha de fundo & Cruzamento)';
            tacticalPros.push('Arrancada profunda até a linha de cal com cruzamento venenoso de canhota (+6 Cruzamento, +4 Velocidade)');
            tacticalCons.push('Ângulo fechado para cortar pro meio e finalizar com a perna direita ruim (-6 Finalização, -5 Chute)');
          } else {
            // Ambidestro (PRO) - SÓ TEM BENEFÍCIOS!
            baseAttrs.finishing += 6;
            baseAttrs.crossing += 6;
            baseAttrs.dribbling += 5;
            baseAttrs.passing += 4;
            tacticalRoleBonus = 'Ponta Esquerda Ambidestro Perfeito (PRO: Zero pontos negativos)';
            tacticalPros.push('Ambidestria Suprema: corta para finalizar ou vai ao fundo cruzar com 100% de precisão nos dois pés!');
          }
        } else if (position === 'PD') {
          if (preferredFoot === 'left') {
            baseAttrs.finishing += 6;
            baseAttrs.shooting += 4;
            baseAttrs.dribbling += 3;
            baseAttrs.crossing = Math.max(35, baseAttrs.crossing - 6);
            baseAttrs.pace = Math.max(35, baseAttrs.pace - 3);
            tacticalRoleBonus = 'Ponta Direita Invertido (Corte para dentro & Canhota)';
            tacticalPros.push('Corte fatal da direita pro meio e chute colocado de canhota (+6 Finalização, +4 Chute)');
            tacticalCons.push('Linha de fundo travada para cruzar com o pé direito ruim (-6 Cruzamento)');
          } else if (preferredFoot === 'right') {
            baseAttrs.crossing += 6;
            baseAttrs.passing += 4;
            baseAttrs.pace += 3;
            baseAttrs.finishing = Math.max(35, baseAttrs.finishing - 6);
            baseAttrs.shooting = Math.max(35, baseAttrs.shooting - 5);
            tacticalRoleBonus = 'Ponta Direita Clássico (Linha de fundo & Assistências)';
            tacticalPros.push('Ponta clássico: ganha na corrida e serve os atacantes de pé direito (+6 Cruzamento, +4 Passe)');
            tacticalCons.push('Finalização prejudicada ao cortar para o meio com a perna esquerda ruim (-6 Finalização, -5 Chute)');
          } else {
            // Ambidestro (PRO) - SÓ TEM BENEFÍCIOS!
            baseAttrs.finishing += 6;
            baseAttrs.crossing += 6;
            baseAttrs.dribbling += 5;
            baseAttrs.passing += 4;
            tacticalRoleBonus = 'Ponta Direita Ambidestro Perfeito (PRO: Zero pontos negativos)';
            tacticalPros.push('Ambidestria Suprema: sem pé fraco, perigo constante de finalização e cruzamento!');
          }
        } else if (position === 'LE') {
          if (preferredFoot === 'left') {
            baseAttrs.crossing += 5;
            baseAttrs.positioning += 3;
            tacticalPros.push('Lateral natural com apoio e cruzamentos calibrados (+5 Cruzamento)');
          } else if (preferredFoot === 'right') {
            baseAttrs.crossing = Math.max(35, baseAttrs.crossing - 6);
            baseAttrs.passing += 4;
            baseAttrs.defending += 3;
            tacticalPros.push('Lateral construtor por dentro (+4 Passe)');
            tacticalCons.push('Dificuldade de cruzamento de primeira na linha de cal (-6 Cruzamento)');
          } else {
            baseAttrs.crossing += 6;
            baseAttrs.passing += 5;
            tacticalPros.push('Lateral ambidestro: apoia e cruza com os dois pés com maestria!');
          }
        } else if (position === 'LD') {
          if (preferredFoot === 'right') {
            baseAttrs.crossing += 5;
            baseAttrs.positioning += 3;
            tacticalPros.push('Lateral natural com apoio e cruzamentos calibrados (+5 Cruzamento)');
          } else if (preferredFoot === 'left') {
            baseAttrs.crossing = Math.max(35, baseAttrs.crossing - 6);
            baseAttrs.passing += 4;
            baseAttrs.defending += 3;
            tacticalPros.push('Lateral construtor por dentro (+4 Passe)');
            tacticalCons.push('Dificuldade de cruzamento de primeira na linha de cal (-6 Cruzamento)');
          } else {
            baseAttrs.crossing += 6;
            baseAttrs.passing += 5;
            tacticalPros.push('Lateral ambidestro: apoia e cruza com os dois pés com maestria!');
          }
        } else if (preferredFoot === 'both') {
          baseAttrs.finishing += 4;
          baseAttrs.passing += 4;
          baseAttrs.dribbling += 4;
          tacticalPros.push('Recurso Ambidestro PRO: Domínio pleno dos dois pés sem ângulo cego!');
        }

        // 4. Bônus da Habilidade de Ouro (PlayStyle Selecionado)
        let goldValueBonus = 0;
        if (goldPlayStyle) {
          const goldObj = getPlayStyleGoldById(goldPlayStyle);
          if (goldObj) {
            goldValueBonus = goldObj.value;
            const boostTarget = baseAttrs as unknown as Record<string, number | undefined>;
            Object.entries(goldObj.initialBoost).forEach(([attrKey, val]) => {
              if (attrKey in boostTarget && typeof val === 'number') {
                boostTarget[attrKey] = (boostTarget[attrKey] || 0) + val;
              }
            });
          }
        }

        // Bônus das Habilidades Selecionadas (Specialties)
        specialties.forEach((spec) => {
          if (spec === 'finishing' || spec === 'attacking') { baseAttrs.shooting += 4; baseAttrs.finishing += 4; }
          if (spec === 'speed') baseAttrs.pace += 4;
          if (spec === 'dribbling') baseAttrs.dribbling += 4;
          if (spec === 'passing') baseAttrs.passing += 4;
          if (spec === 'crossing') baseAttrs.crossing += 4;
          if (spec === 'defending') baseAttrs.defending += 4;
          if (spec === 'tackling') baseAttrs.tackling += 4;
          if (spec === 'playmaker') { baseAttrs.playmaker += 5; baseAttrs.passing += 3; }
          if (spec === 'heading') baseAttrs.heading += 4;
          if (spec === 'jumping') baseAttrs.jumping += 4;
          if (spec === 'positioning') baseAttrs.positioning += 4;
        });

        // Bônus de estilo
        if (style === 'artilheiro') {
          baseAttrs.shooting += 6;
          baseAttrs.finishing += 4;
          baseAttrs.attacking += 4;
        } else if (style === 'velocista') {
          baseAttrs.pace += 6;
          baseAttrs.dribbling += 4;
        } else if (style === 'maestro') {
          baseAttrs.passing += 6;
          baseAttrs.playmaker += 5;
        } else if (style === 'paredao') {
          baseAttrs.defending += 6;
          baseAttrs.tackling += 5;
          if (position === 'GOL') {
            baseAttrs.elasticity = (baseAttrs.elasticity || 58) + 8;
          }
        }

        const overall = calculateOverall(position, baseAttrs);
        const calculatedPotential = Math.min(98, Math.max(overall + 5, 96 - (age - 16) * 2));
        const isSeniorStarter = club.division !== 'D' || age >= 21;

        const playerProfile: PlayerCareerProfile = {
          id: `player-user-${Date.now()}`,
          name,
          gender,
          nickname: nickname || name.split(' ')[0],
          age,
          position,
          style,
          clubId: club.id,
          isYouthTeam: !isSeniorStarter,
          trainingFocus: packFor(position).recommendedFocus,
          trainingProgress: {},
          careerRecords: { hatTricks: 0, derbyPlayed: 0, derbyWins: 0, invincibleStreak: 0, bestInvincibleStreak: 0, promotedToSenior: false },
          nationalTeam: { status: 'none', caps: 0, goals: 0, assists: 0, trophies: [] },
          height,
          weight,
          preferredFoot,
          nationality,
          skinTone,
          preferredKit,
          tacticalRoleBonus,
          tacticalPros,
          tacticalCons,
          goldPlayStyle,
          jerseyNumber,
          specialties,
          careerLength,
          matchSimSystem,
          squadStatus: 'reserve',
          starterContention: 50,
          tacticalStance: 'attack',
          legendArchetype: legendArchetype || 'neymar_joy',
          signatureTraits: [archetypeDef.defaultTraitId],
          energyDrinksCount: 4,
          nrgInventory: {
            classic: 2,
            power: 1,
            focus: 1,
            gold: 0,
          },
          activeBoot: {
            id: 'boot_ns_basic',
            name: 'NS-Basic (Chuteira Raiz Preta)',
            price: 0,
            durabilityMatches: 15,
            matchesRemaining: 15,
            color: '#18181b',
            bonus: { shooting: 8, pace: 5, power: 8, technique: 5 },
            icon: '👟',
          },
          staff: {},
          sponsors: [],
          attributes: baseAttrs,
          overall,
          potential: calculatedPotential,
          energy: 100,
          morale: 95,
          weeklyWage: isSeniorStarter ? 4500 : 1200,
          contractWeeksRemaining: 96,
          bankBalance: 5000,
          reputation: isSeniorStarter ? 35 : 15,
          relationshipManager: 70,
          relationshipFans: 60,
          relationshipFamily: 95,
          stats: {
            matchesPlayed: 0,
            goals: 0,
            assists: 0,
            cleanSheets: 0,
            yellowCards: 0,
            redCards: 0,
            averageRating: 6.0,
          },
          positionStats: emptyPositionStats(),
          positionHistory: [],
          lifestyleAssets: ['Chuteira Básica de Treino', 'Celular Simples'],
          avatar: avatar ? { ...avatar, jerseyNumber } : {
            skinTone: '#c68b59',
            hairStyle: 'undercut',
            hairColor: '#18181b',
            facialHair: 'none',
            clothingStyle: 'jersey',
            jerseyNumber,
          },
          freestyle: {
            bestScore: 0, bestChain: 0, sessions: 0, shells: 0,
            customization: customizationFromAvatar(avatar, jerseyNumber, nickname || name.split(' ')[0]),
          },
        };

        const initialNews: NewsItem = {
          id: `news-debut-${Date.now()}`,
          week: 1,
          seasonYear: 2026,
          category: 'achievement',
          headline: `Promessa da base: ${playerProfile.name} assina com o ${club.name}!`,
          body: `O jovem de ${age} anos (${nationality}, ${height}cm, camisa ${jerseyNumber}) iniciará sua trajetória no ${club.name}. Diagnóstico tático: ${tacticalRoleBonus}.`,
          clubId: club.id,
        };

        // Insere o jogador no elenco oficial do clube
        const userAsPlayer: Player = {
          id: playerProfile.id,
          name: playerProfile.name,
          nickname: playerProfile.nickname,
          age: playerProfile.age,
          position: playerProfile.position,
          attributes: playerProfile.attributes,
          overall: playerProfile.overall,
          potential: playerProfile.potential,
          energy: playerProfile.energy,
          morale: playerProfile.morale,
          marketValue: 1500000,
          wage: playerProfile.weeklyWage,
          contractWeeks: 52,
          isYouth: playerProfile.isYouthTeam,
          jerseyNumber: playerProfile.jerseyNumber,
          stats: {
            goals: 0,
            assists: 0,
            matches: 0,
            averageRating: 6.0,
          },
        };

        const rawSeniorRoster = [userAsPlayer, ...(club.roster || []).filter((p) => p.id !== userAsPlayer.id)];
        const organizedSeniorRoster = playerProfile.isYouthTeam
          ? (club.roster || [])
          : organizeRosterForFormation(rawSeniorRoster, club.tactics?.formation || '4-3-3', {
              reservePlayerId: playerProfile.squadStatus === 'reserve' ? userAsPlayer.id : undefined,
              forceStarterId: playerProfile.squadStatus !== 'reserve' ? userAsPlayer.id : undefined,
              userSecondaryPositions: playerProfile.secondaryPositions,
              userAdaptability: playerProfile.positionAdaptability,
            });

        const updatedClubs = {
          ...availableClubs,
          [club.id]: {
            ...club,
            roster: organizedSeniorRoster,
            lineup: organizedSeniorRoster.slice(0, 11).map((p) => p.id),
            youthRoster: playerProfile.isYouthTeam ? [userAsPlayer, ...(club.youthRoster || []).filter(p => p.id !== userAsPlayer.id)] : (club.youthRoster || []),
          },
        };

        // Calendário novo da carreira (não herda fixtures da anterior), com
        // partida do usuário garantida na semana 1 — base Sub-20 inclusa.
        const cal = generateAnnualCalendar(updatedClubs, 2026, {
          userClubId: club.id,
          isYouthTeam: playerProfile.isYouthTeam,
        });

        const initialMissions = generateFlashMissions('player', playerProfile.position, false);
        const initialRivalry = initializeSeasonRivalry(2026, 'player', club, updatedClubs);

        set({
          mode: 'player',
          clubs: updatedClubs,
          playerProfile,
          managerProfile: undefined,
          rosterPatchVersion: ROSTER_PATCH_2026.version,
            realWorldVersion: REAL_WORLD_VERSION,
          flashMissions: initialMissions,
          completedFlashMissionsLastMatch: [],
          onFireStreak: {
            currentStreak: 0,
            bestStreak: 0,
            isOnFire: false,
            multiplier: 1.0,
            lastMatchSuccess: false,
          },
          specialMatchEvent: undefined,
          seasonRivalry: initialRivalry,
          leagues: cal.leagues,
          copaDoBrasil: cal.copaDoBrasil,
          sub20Tournament: cal.sub20Tournament,
          allFixtures: cal.allFixtures,
          topScorers: defaultTopScorers,
          ...freshCareerReset(initialNews),
          lastSavedAt: new Date().toISOString(),
        });
      },


      continueAsHeir: (childName) => {
        const state = get();
        const parent = state.playerProfile;
        if (!parent?.retired) return { success: false, message: 'Só depois de aposentar.' };
        const club = state.clubs[parent.clubId];
        if (!club) return { success: false, message: 'Clube não encontrado.' };
        const heir = buildHeirInheritance(parent, state.trophies.length);
        const rawName = (childName || '').trim() || heir.suggestedName;
        const name = rawName.includes(' ') ? rawName : `${rawName} ${heir.surname}`;
        const attrs = { ...parent.attributes };
        // Filho nasce jovem: base 16 anos + genes nos atributos fortes do pai.
        (Object.keys(attrs) as (keyof typeof attrs)[]).forEach((k) => {
          const v = attrs[k] as number | undefined;
          if (typeof v === 'number') (attrs as Record<string, number>)[k] = Math.max(36, Math.min(66, Math.round(44 + (v - 55) * 0.28)));
        });
        Object.entries(heir.attributeBoosts).forEach(([k, boost]) => {
          const cur = (attrs as Record<string, number | undefined>)[k];
          if (typeof cur === 'number') (attrs as Record<string, number>)[k] = Math.min(72, cur + (boost || 0));
        });
        const overall = calculateOverall(parent.position, attrs);
        const childProfile: PlayerCareerProfile = {
          ...parent,
          id: `player-heir-${Date.now()}`,
          name,
          nickname: name.split(' ')[0],
          age: heir.age,
          isYouthTeam: ['A', 'B', 'C', 'D'].includes(club.division),
          attributes: attrs,
          overall,
          potential: heir.potential,
          energy: 100, morale: 85,
          weeklyWage: 1200,
          contractWeeksRemaining: 96,
          bankBalance: heir.inheritedMoney,
          reputation: heir.startingReputation,
          relationshipFans: Math.min(90, 45 + heir.startingReputation / 2),
          stats: { matchesPlayed: 0, goals: 0, assists: 0, cleanSheets: 0, yellowCards: 0, redCards: 0, averageRating: 6 },
          careerStats: { matchesPlayed: 0, goals: 0, assists: 0, cleanSheets: 0, yellowCards: 0, redCards: 0, averageRating: 0 },
          positionStats: emptyPositionStats(),
          trainingProgress: {},
          overallHistory: [],
          sponsors: [], staff: {},
          isInjured: false, injuryWeeks: 0, careerInjuries: 0,
          retired: false, retiredAge: undefined,
          isCaptain: false,
          isFreeAgent: false,
          freeAgentSinceWeek: undefined,
          suspensionMatches: 0,
          yellowAccumulation: 0,
          lifestyleAssets: [],
          unlockedEpicSkills: [],
          activeBoot: undefined,
          secondaryPositions: [],
          positionAdaptability: {},
          dynasty: {
            generation: (state.generation || 1) + 1,
            surname: heir.surname,
            parentName: parent.name,
            parentGoals: parent.careerStats?.goals ?? 0,
            parentMatches: parent.careerStats?.matchesPlayed ?? 0,
            parentTrophies: state.trophies.length,
            ancestors: [
              ...(parent.dynasty?.ancestors ?? []),
              { name: parent.name, goals: parent.careerStats?.goals ?? 0,
                matches: parent.careerStats?.matchesPlayed ?? 0, trophies: state.trophies.length },
            ],
          },
          squadStatus: 'reserve', starterContention: 50,
          careerRecords: { hatTricks: 0, derbyPlayed: 0, derbyWins: 0, invincibleStreak: 0, bestInvincibleStreak: 0, promotedToSenior: false },
          nationalTeam: { status: 'none', caps: 0, goals: 0, assists: 0, trophies: [] },
        };
        const childAsPlayer: Player = {
          id: childProfile.id, name, nickname: childProfile.nickname, age: heir.age,
          position: parent.position, attributes: attrs, overall, potential: heir.potential,
          energy: 100, morale: 85, marketValue: 800000, wage: 1200, contractWeeks: 96,
          isYouth: true, jerseyNumber: parent.jerseyNumber,
          stats: { goals: 0, assists: 0, matches: 0, averageRating: 6 },
        };
        set({
          mode: 'player',
          generation: (state.generation || 1) + 1,
          playerProfile: childProfile,
          clubs: { ...state.clubs, [club.id]: {
            ...club,
            roster: (club.roster || []).filter((pl) => pl.id !== parent.id),
            youthRoster: [childAsPlayer, ...(club.youthRoster || []).filter((pl) => pl.id !== parent.id)],
          } },
          newsFeed: [{
            id: `news-heir-${Date.now()}`, week: state.currentWeek, seasonYear: state.seasonYear,
            category: 'destaque' as const,
            headline: `Dinastia ${heir.surname}: ${name}, filho de ${parent.name}, entra na base do ${club.name}!`,
            body: `${heir.legacyLabel}. Genes, fama e estrutura herdados — agora é provar em campo.`,
            clubId: club.id,
          }, ...state.newsFeed].slice(0, 40),
          lastSavedAt: new Date().toISOString(),
        });
        if (!state.isGuest) get().syncWithSupabase();
        return { success: true, message: `${name} assumiu o lugar na base do ${club.name}.` };
      },

      continueAsManager: (clubId) => {
        const state = get();
        const parent = state.playerProfile;
        if (!parent?.retired) return { success: false, message: 'Só depois de aposentar.' };
        const offers = legacyManagerOffers(parent, state.trophies.length, state.clubs);
        const offer = offers.find((o) => o.clubId === clubId) || offers[0];
        const club = offer ? state.clubs[offer.clubId] : undefined;
        if (!club) return { success: false, message: 'Nenhuma oferta de técnico pelo legado atual.' };
        const legacyRep = Math.max(35, Math.min(92, Math.round(parent.reputation * 0.75 + state.trophies.length * 4 + Math.max(0, parent.overall - 65))));
        const managerProfile: ManagerCareerProfile = {
          id: `mgr-legacy-${Date.now()}`,
          name: parent.name,
          age: parent.age,
          archetype: 'motivator',
          philosophy: 'balanced',
          formation: club.tactics?.formation || '4-3-3',
          clubId: club.id,
          careerLength: 12,
          matchSimSystem: parent.matchSimSystem,
          reputation: legacyRep,
          boardConfidence: Math.min(95, 70 + state.trophies.length * 3),
          fansConfidence: Math.min(96, 65 + parent.reputation / 3),
          boardTrust: Math.min(95, 70 + state.trophies.length * 3),
          fanApproval: Math.min(96, 65 + parent.reputation / 3),
          squadMorale: 75,
          mediaReputation: legacyRep,
          tacticalFamiliarity: 55,
          tacticalPoints: 100,
          entrosamento: 65,
          scoutingLevel: 1,
          medicalLevel: 1,
          stats: { matchesPlayed: 0, wins: 0, draws: 0, losses: 0, titlesWon: 0 },
          financeLedger: emptyFinanceLedger(state.seasonYear),
          boardObjective: boardObjectiveFor(club).label,
          careerRecords: { derbyPlayed: 0, derbyWins: 0, invincibleStreak: 0, bestInvincibleStreak: 0 },
          avatar: parent.avatar,
        };
        const updatedClubsForManager = { ...state.clubs };
        const oldClub = updatedClubsForManager[parent.clubId];
        if (oldClub) {
          updatedClubsForManager[parent.clubId] = {
            ...oldClub,
            roster: (oldClub.roster || []).filter((pl) => pl.id !== parent.id),
            youthRoster: (oldClub.youthRoster || []).filter((pl) => pl.id !== parent.id),
            lineup: oldClub.lineup?.filter((id) => id !== parent.id),
          };
        }
        updatedClubsForManager[club.id] = {
          ...updatedClubsForManager[club.id],
          roster: (updatedClubsForManager[club.id]?.roster || []).filter((pl) => pl.id !== parent.id),
        };
        set({
          mode: 'manager',
          managerProfile,
          playerProfile: undefined,
          // Estado de atleta não vaza pra carreira de técnico (C1).
          flashMissions: generateFlashMissions('manager', 'ATA', false),
          completedFlashMissionsLastMatch: [],
          seasonRivalry: initializeSeasonRivalry(state.seasonYear, 'manager', club, state.clubs),
          onFireStreak: { currentStreak: 0, bestStreak: 0, isOnFire: false, multiplier: 1.0, lastMatchSuccess: false },
          specialMatchEvent: undefined,
          pendingTransferOffer: undefined,
          pendingControversy: undefined,
          pendingDilemma: null,
          lastRoundResult: undefined,
          roundResultModalOpen: false,
          clubs: updatedClubsForManager,
          newsFeed: [{
            id: `news-mgr-legacy-${Date.now()}`, week: state.currentWeek, seasonYear: state.seasonYear,
            category: 'destaque' as const,
            headline: `${parent.name} pendura as chuteiras e assume o ${club.name} como treinador!`,
            body: `${offer.reason}. O legado de ${state.trophies.length} título(s) pesou na escolha da diretoria.`,
            clubId: club.id,
          }, ...state.newsFeed].slice(0, 40),
          lastSavedAt: new Date().toISOString(),
        });
        if (!state.isGuest) get().syncWithSupabase();
        return { success: true, message: `Você assumiu o ${club.name} como treinador.` };
      },

      startManagerCareer: ({ 
        name, 
        age, 
        archetype = 'strategist',
        philosophy, 
        formation, 
        clubId,
        careerLength = 12,
        matchSimSystem = 'instant',
        avatar,
        goldPlayStyle = 'mastermind_gold',
        gender = 'masculino'
      }) => {
        const state = get();
        // Carreira nova = mundo novo: sem elenco/orçamento/divisão herdados
        // da carreira anterior (só clube customizado de pack sobrevive).
        const availableClubs = freshWorldClubs(state.clubs);

        // Clube legado de save antigo vira o equivalente no mundo limpo e
        // o gate free/pro valida na store: free só começa na Série D,
        // mesmo se a busca da UI entregar um gigante (ex.: Real Madrid).
        const club = resolveStartingClub(availableClubs, resolveLegacyClubId(clubId) || clubId, state.planTier) || Object.values(availableClubs)[0];

        // Arquétipos conferem bônus iniciais
        let initialBoard = 80;
        let initialReputation = club.division === 'A' ? 65 : club.division === 'B' ? 55 : club.division === 'C' ? 45 : 35;
        if (archetype === 'pragmatic') {
          initialBoard = 88; // Diretoria mais paciente
        } else if (archetype === 'motivator') {
          initialReputation += 5;
        }

        // Bônus da Habilidade de Ouro do Treinador
        let initialMorale = 70;
        let initialFans = 75;
        let initialEntrosamento = 65;
        if (goldPlayStyle === 'inspire_gold') {
          initialMorale = 85;
          initialFans = 80;
        } else if (goldPlayStyle === 'mastermind_gold') {
          initialReputation += 6;
          initialBoard += 6;
        } else if (goldPlayStyle === 'derby_king_gold') {
          initialFans = 85;
        } else if (goldPlayStyle === 'heavy_press_gold') {
          initialEntrosamento = 75;
        } else if (goldPlayStyle === 'iron_wall_gold') {
          initialBoard += 8;
        }

        const managerProfile: ManagerCareerProfile = {
          id: `mgr-user-${Date.now()}`,
          name,
          gender,
          age,
          archetype,
          philosophy,
          formation,
          clubId: club.id,
          careerLength,
          matchSimSystem,
          reputation: initialReputation,
          boardConfidence: initialBoard,
          fansConfidence: initialFans,
          boardTrust: initialBoard,
          fanApproval: initialFans,
          squadMorale: initialMorale,
          mediaReputation: initialReputation,
          goldPlayStyle,
          tacticalFamiliarity: 60,
          tacticalPoints: 100,
          entrosamento: initialEntrosamento,
          highPressure: goldPlayStyle === 'heavy_press_gold',
          scoutingLevel: (archetype === 'talent_developer' || goldPlayStyle === 'scout_gold') ? 2 : 1,
          medicalLevel: 1,
          stats: {
            matchesPlayed: 0,
            wins: 0,
            draws: 0,
            losses: 0,
            titlesWon: 0,
          },
          financeLedger: emptyFinanceLedger(2026),
          boardObjective: boardObjectiveFor(club).label,
          careerRecords: { derbyPlayed: 0, derbyWins: 0, invincibleStreak: 0, bestInvincibleStreak: 0 },
          avatar: avatar || {
            skinTone: '#c68b59',
            hairStyle: 'short',
            hairColor: '#18181b',
            facialHair: 'beard',
            clothingStyle: 'suit',
          },
        };

        const archetypeLabel = {
          strategist: 'Estrategista',
          motivator: 'Motivador',
          talent_developer: 'Formador de Talentos',
          pragmatic: 'Pragmático',
          financial_manager: 'Gestor Financeiro'
        }[archetype];

        const initialNews: NewsItem = {
          id: `news-mgr-debut-${Date.now()}`,
          week: 1,
          seasonYear: 2026,
          category: 'club',
          headline: `${name} é anunciado como novo treinador do ${club.name}!`,
          body: `Com perfil de ${archetypeLabel} e tática ${philosophy === 'attacking' ? 'ofensiva' : philosophy === 'possession' ? 'de posse de bola' : philosophy === 'defensive' ? 'de retranca sólida' : 'equilibrada'}, o novo comandante assume a equipe na Série ${club.division}.`,
          clubId: club.id,
        };

        const organizedClubRoster = organizeRosterForFormation(club.roster || [], formation);
        const clubsWithManagerFormation = {
          ...availableClubs,
          [club.id]: {
            ...club,
            roster: organizedClubRoster,
            lineup: organizedClubRoster.slice(0, 11).map((p) => p.id),
            tactics: {
              ...(club.tactics || { philosophy: 'balanced' }),
              formation,
            },
          },
        };

        // Calendário novo da carreira, com partida do clube na semana 1.
        const cal = generateAnnualCalendar(clubsWithManagerFormation, 2026, {
          userClubId: club.id,
          isYouthTeam: false,
        });

        const initialMissions = generateFlashMissions('manager', 'ATA', false);
        const initialRivalry = initializeSeasonRivalry(2026, 'manager', clubsWithManagerFormation[club.id], clubsWithManagerFormation);

        set({
          mode: 'manager',
          clubs: clubsWithManagerFormation,
          managerProfile,
          playerProfile: undefined,
          rosterPatchVersion: ROSTER_PATCH_2026.version,
            realWorldVersion: REAL_WORLD_VERSION,
          flashMissions: initialMissions,
          completedFlashMissionsLastMatch: [],
          onFireStreak: {
            currentStreak: 0,
            bestStreak: 0,
            isOnFire: false,
            multiplier: 1.0,
            lastMatchSuccess: false,
          },
          specialMatchEvent: undefined,
          seasonRivalry: initialRivalry,
          leagues: cal.leagues,
          copaDoBrasil: cal.copaDoBrasil,
          sub20Tournament: cal.sub20Tournament,
          allFixtures: cal.allFixtures,
          topScorers: defaultTopScorers,
          ...freshCareerReset(initialNews),
          lastSavedAt: new Date().toISOString(),
        });
      },

      updateManagerTacticalFamiliarity: (delta: number) => {
        const state = get();
        if (!state.managerProfile) return;
        const currentFam = state.managerProfile.tacticalFamiliarity ?? 50;
        const currentEntro = state.managerProfile.entrosamento ?? 65;
        set({
          managerProfile: {
            ...state.managerProfile,
            tacticalFamiliarity: Math.min(100, Math.max(0, currentFam + delta)),
            entrosamento: Math.min(100, Math.max(0, currentEntro + delta)),
          },
          lastSavedAt: new Date().toISOString(),
        });
      },

      updateManagerMorale: (delta: number) => {
        const state = get();
        if (!state.managerProfile) return;
        const currentMorale = state.managerProfile.squadMorale ?? 65;
        const currentFans = state.managerProfile.fanApproval ?? 75;
        set({
          managerProfile: {
            ...state.managerProfile,
            squadMorale: Math.min(100, Math.max(0, currentMorale + delta)),
            fanApproval: Math.min(100, Math.max(0, currentFans + Math.round(delta * 0.3))),
          },
          lastSavedAt: new Date().toISOString(),
        });
      },

      updateManagerDeep: (patch, budgetDelta = 0) => {
        const state = get();
        if (!state.managerProfile) return { success: false, message: 'Sem perfil de treinador.' };
        const club = state.clubs[state.managerProfile.clubId];
        if (budgetDelta > 0) return { success: false, message: 'Orçamento não nasce de clique.' };
        if (budgetDelta < 0 && club && club.budget + budgetDelta < 0) return { success: false, message: 'Orçamento insuficiente pra essa obra.' };
        set({
          managerProfile: { ...state.managerProfile, ...patch },
          clubs: club && budgetDelta !== 0
            ? { ...state.clubs, [club.id]: { ...club, budget: Math.max(0, club.budget + budgetDelta) } }
            : state.clubs,
          lastSavedAt: new Date().toISOString(),
        });
        if (!state.isGuest) get().syncWithSupabase();
        return { success: true, message: 'Salvo.' };
      },

      promoteYouthProspect: (prospect) => {
        const state = get();
        if (!state.managerProfile) return { success: false, message: 'Sem perfil de treinador.' };
        const club = state.clubs[state.managerProfile.clubId];
        if (!club) return { success: false, message: 'Clube não encontrado.' };
        if ((state.managerProfile.promotedYouth || []).includes(prospect.id)
          || club.roster.some((pl) => pl.id === prospect.id)) {
          return { success: false, message: 'Esse jovem já foi promovido.' };
        }
        const ovr = Math.max(40, Math.min(90, Math.round(prospect.overall)));
        const attr = (delta: number) => Math.max(30, Math.min(95, ovr + delta));
        const player: Player = {
          id: prospect.id,
          name: prospect.name,
          age: Math.max(15, Math.min(21, prospect.age)),
          position: (['GOL','ZAG','LD','LE','VOL','MC','MEI','PD','PE','ATA'].includes(prospect.position) ? prospect.position : 'MC') as Position,
          attributes: {
            pace: attr(4), dribbling: attr(2), tackling: attr(-4), defending: attr(-4),
            attacking: attr(0), finishing: attr(-2), passing: attr(0), positioning: attr(-2),
            heading: attr(-4), crossing: attr(-2), shooting: attr(-2), jumping: attr(0),
            playmaker: attr(-2), elasticity: attr(-6), physical: attr(-4), vision: attr(-2), composure: attr(-6),
          },
          overall: ovr,
          potential: Math.max(ovr, Math.min(96, Math.round(prospect.potential))),
          energy: 90, morale: 75,
          marketValue: ovr * ovr * 120,
          wage: 1500 + ovr * 40,
          contractWeeks: 144,
          isYouth: false,
          stats: { goals: 0, assists: 0, matches: 0, averageRating: 0 },
        };
        set({
          clubs: { ...state.clubs, [club.id]: { ...club, roster: [...club.roster, player] } },
          managerProfile: {
            ...state.managerProfile,
            promotedYouth: [...(state.managerProfile.promotedYouth || []), prospect.id],
            squadMorale: Math.min(100, (state.managerProfile.squadMorale ?? 65) + 2),
          },
          lastSavedAt: new Date().toISOString(),
        });
        return { success: true, message: `${prospect.name} promovido e já está no elenco profissional!` };
      },

      setManagerGoldPlayStyle: (styleId: ManagerPlayStyleGoldId) => {
        const state = get();
        if (!state.managerProfile) return;
        set({
          managerProfile: {
            ...state.managerProfile,
            goldPlayStyle: styleId,
          },
          lastSavedAt: new Date().toISOString(),
        });
      },

      updateClub: (clubId, clubData) => {
        // P0 21/12: Editor é benefício PRO vendido assim — gate na store,
        // não só na rota (free exportava patch e editava elenco).
        if (get().planTier !== 'pro') return;
        const state = get();
        const currentClub = state.clubs[clubId];
        if (!currentClub) return;

        set({
          clubs: {
            ...state.clubs,
            [clubId]: {
              ...currentClub,
              ...clubData,
            },
          },
          lastSavedAt: new Date().toISOString(),
        });
      },

      updatePlayer: (clubId, playerId, isYouth, playerData) => {
        if (get().planTier !== 'pro') return;
        const state = get();
        const club = state.clubs[clubId];
        if (!club) return;

        const rosterKey = isYouth ? 'youthRoster' : 'roster';
        const currentList = club[rosterKey];

        const updatedList = currentList.map((player) => {
          if (player.id !== playerId) return player;
          const merged = { ...player, ...playerData };
          if (playerData.attributes || playerData.position) {
            merged.overall = calculateOverall(merged.position, merged.attributes);
          }
          return merged;
        });

        set({
          clubs: {
            ...state.clubs,
            [clubId]: {
              ...club,
              [rosterKey]: updatedList,
            },
          },
          lastSavedAt: new Date().toISOString(),
        });
      },

      setManagerFormation: (formation) => {
        const { managerProfile, clubs } = get();
        if (!managerProfile) return;
        const club = clubs[managerProfile.clubId];
        const updatedClubs = { ...clubs };
        if (club) {
          const organized = organizeRosterForFormation(club.roster || [], formation);
          updatedClubs[club.id] = {
            ...club,
            roster: organized,
            lineup: organized.slice(0, 11).map((p) => p.id),
            tactics: {
              ...(club.tactics || { philosophy: 'balanced' }),
              formation,
            },
          };
        }
        set({
          clubs: updatedClubs,
          managerProfile: {
            ...managerProfile,
            formation,
          },
          lastSavedAt: new Date().toISOString(),
        });
      },

      swapPlayersInRoster: (clubId, indexA, indexB) => {
        const { clubs } = get();
        const club = clubs[clubId];
        if (!club || !club.roster) return;
        if (indexA < 0 || indexA >= club.roster.length || indexB < 0 || indexB >= club.roster.length) return;

        const newRoster = [...club.roster];
        const temp = newRoster[indexA];
        newRoster[indexA] = newRoster[indexB];
        newRoster[indexB] = temp;

        set({
          clubs: {
            ...clubs,
            [clubId]: {
              ...club,
              roster: newRoster,
            },
          },
          lastSavedAt: new Date().toISOString(),
        });
      },

      setClubTacticalRoles: (clubId, roles) => {
        const { clubs, playerProfile } = get();
        const club = clubs[clubId];
        if (!club) return;

        const updatedClub = {
          ...club,
          captainPlayerId: roles.captainPlayerId !== undefined ? roles.captainPlayerId : club.captainPlayerId,
          penaltyTakerPlayerId: roles.penaltyTakerPlayerId !== undefined ? roles.penaltyTakerPlayerId : club.penaltyTakerPlayerId,
          freeKickTakerPlayerId: roles.freeKickTakerPlayerId !== undefined ? roles.freeKickTakerPlayerId : club.freeKickTakerPlayerId,
          cornerTakerPlayerId: roles.cornerTakerPlayerId !== undefined ? roles.cornerTakerPlayerId : club.cornerTakerPlayerId,
        };

        let updatedPlayerProfile = playerProfile;
        if (playerProfile && playerProfile.clubId === clubId) {
          const isUserCaptain = updatedClub.captainPlayerId === playerProfile.id;
          const isUserPenalty = updatedClub.penaltyTakerPlayerId === playerProfile.id;
          const isUserFreeKick = updatedClub.freeKickTakerPlayerId === playerProfile.id;
          const isUserCorner = updatedClub.cornerTakerPlayerId === playerProfile.id;

          const currentEpics = playerProfile.unlockedEpicSkills || [];
          const newEpics = [...currentEpics];
          if (isUserCaptain && !newEpics.includes('epic_faixa_capitao')) newEpics.push('epic_faixa_capitao');
          if (isUserPenalty && !newEpics.includes('epic_cobrador_penalti')) newEpics.push('epic_cobrador_penalti');
          if (isUserFreeKick && !newEpics.includes('epic_cobrador_falta')) newEpics.push('epic_cobrador_falta');

          updatedPlayerProfile = {
            ...playerProfile,
            isCaptain: isUserCaptain,
            isPenaltyTaker: isUserPenalty,
            isFreeKickTaker: isUserFreeKick,
            isCornerTaker: isUserCorner,
            unlockedEpicSkills: newEpics,
          };
        }

        set({
          clubs: {
            ...clubs,
            [clubId]: updatedClub,
          },
          playerProfile: updatedPlayerProfile,
          lastSavedAt: new Date().toISOString(),
        });
      },

      togglePlayerTacticalRole: (role) => {
        const { clubs, playerProfile } = get();
        if (!playerProfile) return { success: false, message: 'Apenas no Modo Jogador.' };
        const club = clubs[playerProfile.clubId];
        if (!club) return { success: false, message: 'Clube não encontrado.' };

        const kind: TeamRoleKind = role === 'freekick' ? 'freeKick' : role;
        const field = {
          captain: 'captainPlayerId',
          penalty: 'penaltyTakerPlayerId',
          freeKick: 'freeKickTakerPlayerId',
          corner: 'cornerTakerPlayerId',
        }[kind] as 'captainPlayerId' | 'penaltyTakerPlayerId' | 'freeKickTakerPlayerId' | 'cornerTakerPlayerId';
        const flag = {
          captain: 'isCaptain',
          penalty: 'isPenaltyTaker',
          freeKick: 'isFreeKickTaker',
          corner: 'isCornerTaker',
        }[kind] as 'isCaptain' | 'isPenaltyTaker' | 'isFreeKickTaker' | 'isCornerTaker';
        const epic = {
          captain: 'epic_faixa_capitao',
          penalty: 'epic_cobrador_penalti',
          freeKick: 'epic_cobrador_falta',
          corner: undefined,
        }[kind] as string | undefined;
        const isOwner = Boolean(playerProfile[flag]) || club[field] === playerProfile.id;
        const optOut = new Set(playerProfile.roleMeritOptOut || []);

        if (!isOwner) {
          // Mérito manda: só assume quem passou o dono atual e cumpre os gates.
          const merit = evaluateRoleMerit(club, playerProfile, kind);
          if (!merit.eligible) {
            return {
              success: false,
              message: `${ROLE_ICON[kind]} Ainda não: ${merit.missing.join(' · ')}. Progresso ${merit.progress}%.`,
            };
          }
          optOut.delete(kind);
          const epics = [...(playerProfile.unlockedEpicSkills || [])];
          if (epic && !epics.includes(epic)) epics.push(epic);
          set({
            playerProfile: {
              ...playerProfile,
              [flag]: true,
              unlockedEpicSkills: epics,
              roleMeritOptOut: [...optOut],
              morale: Math.min(100, playerProfile.morale + 5),
            },
            clubs: { ...clubs, [club.id]: { ...club, [field]: playerProfile.id } },
            lastSavedAt: new Date().toISOString(),
          });
          return {
            success: true,
            message: `${ROLE_ICON[kind]} Mérito reconhecido: você é o novo ${ROLE_LABEL[kind]} da equipe!`,
          };
        }

        // Dispensar: papel volta pro dono real/melhor do elenco e a revisão
        // semanal não devolve sozinha (opt-out).
        optOut.add(kind);
        const cleared = { ...club, [field]: undefined };
        const resolvedId = resolveTeamRoles(cleared)[field];
        set({
          playerProfile: {
            ...playerProfile,
            [flag]: false,
            roleMeritOptOut: [...optOut],
          },
          clubs: {
            ...clubs,
            [club.id]: {
              ...club,
              [field]: resolvedId && resolvedId !== playerProfile.id ? resolvedId : undefined,
            },
          },
          lastSavedAt: new Date().toISOString(),
        });
        return {
          success: true,
          message: `Você dispensou o papel de ${ROLE_LABEL[kind]}. Ele volta pra quem o técnico escolher.`,
        };
      },

      unlockEpicSkill: (skillId) => {
        const { playerProfile } = get();
        if (!playerProfile) return;
        const currentEpics = playerProfile.unlockedEpicSkills || [];
        if (currentEpics.includes(skillId)) return;
        set({
          playerProfile: {
            ...playerProfile,
            unlockedEpicSkills: [...currentEpics, skillId],
          },
          lastSavedAt: new Date().toISOString(),
        });
      },

      buyPlayerForClub: (targetClubId, player, fee) => {
        const state = get();
        // Gate de papel (auditoria 21/12): atleta não comanda o mercado do
        // clube. Comprar é do Modo Treinador, e só pro clube que ele comanda.
        if (state.mode !== 'manager' || state.managerProfile?.clubId !== targetClubId) {
          return { success: false, message: 'Contratar reforço é decisão do treinador. No Modo Jogador, cuide da sua carreira: propostas, contrato e rescisão.' };
        }
        const { clubs, newsFeed, seasonYear, currentWeek } = state;
        const buyer = clubs[targetClubId];
        if (!buyer) return { success: false, message: 'Clube não encontrado.' };

        // Registro canônico: elenco do vendedor ou catálogo de agentes livres.
        // O objeto vindo da UI (valor/OVR adulterável) nunca é a fonte.
        let seller: Club | null = null;
        let canonical: Player | undefined;
        for (const club of Object.values(clubs)) {
          const found = [...(club.roster || []), ...(club.youthRoster || [])].find((pl) => pl.id === player.id);
          if (found) {
            seller = club;
            canonical = found;
            break;
          }
        }
        const isFreeAgent = !canonical;
        if (isFreeAgent) {
          canonical = FREE_AGENTS.find((pl) => pl.id === player.id);
        }
        if (!canonical) {
          return { success: false, message: 'Jogador não está no mercado (já foi negociado ou não existe).' };
        }
        // Emprestado não se compra do clube que o recebeu: o passe é do
        // clube dono e ele volta pra lá no fim do prazo.
        if (isOnLoan(canonical)) {
          return { success: false, message: `${canonical.name} está emprestado e volta ao clube dono no fim do prazo — não está à venda.` };
        }

        const check = checkManagerBuy({
          buyer,
          seller,
          player: canonical,
          fee,
          week: currentWeek,
          alreadySignedFreeAgent: isFreeAgent && (state.signedFreeAgentIds || []).includes(canonical.id),
        });
        if (!check.ok) return { success: false, message: check.message };

        const signedPlayer: Player = {
          ...canonical,
          isYouth: false,
          contractWeeks: 96,
          // Agente livre ganha valor de mercado ao assinar (não sai de graça depois).
          marketValue: canonical.marketValue > 0
            ? canonical.marketValue
            : calculateMarketValue(canonical.overall, canonical.potential, canonical.age),
        };
        const updatedClubs: Record<string, Club> = {
          ...clubs,
          [buyer.id]: {
            ...buyer,
            budget: buyer.budget - fee,
            roster: [...(buyer.roster || []), signedPlayer],
          },
        };
        if (seller) {
          // Sai do vendedor de verdade (sem clone) e o vendedor recebe o valor.
          updatedClubs[seller.id] = {
            ...seller,
            budget: seller.budget + fee,
            roster: (seller.roster || []).filter((pl) => pl.id !== canonical!.id),
            youthRoster: (seller.youthRoster || []).filter((pl) => pl.id !== canonical!.id),
            lineup: (seller.lineup || []).filter((id) => id !== canonical!.id),
          };
        }

        const newsItem: NewsItem = {
          id: `news-transf-${Date.now()}`,
          headline: `💣 BOMBA NO MERCADO! ${buyer.name} anuncia a contratação de ${canonical.name}!`,
          body: seller
            ? `O clube desembolsou R$ ${fee.toLocaleString('pt-BR')} junto ao ${seller.name} para reforçar seu elenco com o atleta de overall ${canonical.overall}.`
            : `Agente livre, o atleta de overall ${canonical.overall} assinou com luvas de R$ ${fee.toLocaleString('pt-BR')}.`,
          category: 'transfer',
          week: currentWeek,
          seasonYear: seasonYear || 2026,
          clubId: targetClubId,
        };

        const buyLedger = state.managerProfile && state.managerProfile.clubId === buyer.id
          ? {
              ...state.managerProfile,
              financeLedger: {
                ...(state.managerProfile.financeLedger?.seasonYear === (seasonYear || 2026)
                  ? state.managerProfile.financeLedger
                  : emptyFinanceLedger(seasonYear || 2026)),
                playerPurchases: ((state.managerProfile.financeLedger?.seasonYear === (seasonYear || 2026)
                  ? state.managerProfile.financeLedger.playerPurchases : 0) || 0) + fee,
              },
            }
          : state.managerProfile;
        set({
          clubs: updatedClubs,
          managerProfile: buyLedger,
          signedFreeAgentIds: isFreeAgent
            ? [...(state.signedFreeAgentIds || []), canonical.id]
            : state.signedFreeAgentIds,
          newsFeed: [newsItem, ...(newsFeed || [])].slice(0, 60),
          lastSavedAt: new Date().toISOString(),
        });

        return {
          success: true,
          message: `Contratação de ${canonical.name} confirmada por R$ ${fee.toLocaleString('pt-BR')}!`,
        };
      },

      loanPlayerForClub: (targetClubId, player) => {
        const state = get();
        // Mesmo gate de papel da compra: empréstimo é decisão do treinador,
        // e só pro clube que ele comanda.
        if (state.mode !== 'manager' || state.managerProfile?.clubId !== targetClubId) {
          return { success: false, message: 'Trazer reforço por empréstimo é decisão do treinador. No Modo Jogador, cuide da sua carreira: propostas, contrato e rescisão.' };
        }
        const { clubs, newsFeed, seasonYear, currentWeek } = state;
        const borrower = clubs[targetClubId];
        if (!borrower) return { success: false, message: 'Clube não encontrado.' };

        // Registro canônico do elenco do clube dono, igual à compra: o
        // objeto da UI (valor/OVR adulterável) nunca é a fonte. Agente
        // livre não tem dono pra emprestar.
        let lender: Club | null = null;
        let canonical: Player | undefined;
        for (const club of Object.values(clubs)) {
          const found = [...(club.roster || []), ...(club.youthRoster || [])].find((pl) => pl.id === player.id);
          if (found) {
            lender = club;
            canonical = found;
            break;
          }
        }
        if (!canonical || !lender) {
          return { success: false, message: 'Agente livre não se empresta: sem clube dono, é contratação definitiva (botão Contratar).' };
        }

        const quote = loanQuote({
          borrower,
          lender,
          player: canonical,
          week: currentWeek,
          seasonYear: seasonYear || 2026,
        });
        if (!quote.ok) return { success: false, message: quote.message };

        const accepted = loanAccept({ borrower, lender, player: canonical, quote });
        const newsItem: NewsItem = {
          id: `news-loan-${Date.now()}`,
          headline: `🤝 EMPRÉSTIMO FECHADO! ${borrower.name} traz ${canonical.name} do ${lender.name}!`,
          body: `Taxa de empréstimo de R$ ${quote.fee.toLocaleString('pt-BR')}, salário de R$ ${quote.weeklyWage.toLocaleString('pt-BR')}/semana por conta do ${borrower.name} e retorno automático ao ${lender.name} em ${quote.durationWeeks} semanas.`,
          category: 'transfer',
          week: currentWeek,
          seasonYear: seasonYear || 2026,
          clubId: targetClubId,
        };

        const loanLedger = state.managerProfile && state.managerProfile.clubId === borrower.id
          ? {
              ...state.managerProfile,
              financeLedger: {
                ...(state.managerProfile.financeLedger?.seasonYear === (seasonYear || 2026)
                  ? state.managerProfile.financeLedger
                  : emptyFinanceLedger(seasonYear || 2026)),
                playerPurchases: ((state.managerProfile.financeLedger?.seasonYear === (seasonYear || 2026)
                  ? state.managerProfile.financeLedger.playerPurchases : 0) || 0) + quote.fee,
              },
            }
          : state.managerProfile;
        set({
          clubs: {
            ...clubs,
            [borrower.id]: accepted.borrower,
            [lender.id]: accepted.lender,
          },
          managerProfile: loanLedger,
          newsFeed: [newsItem, ...(newsFeed || [])].slice(0, 60),
          lastSavedAt: new Date().toISOString(),
        });

        return {
          success: true,
          message: `${canonical.name} emprestado por ${quote.durationWeeks} semanas (taxa de R$ ${quote.fee.toLocaleString('pt-BR')}, salário por sua conta). Volta ao ${lender.name} automaticamente no fim do prazo.`,
        };
      },

      sellPlayerFromClub: (clubId, playerId, fee) => {
        const sellState = get();
        if (sellState.mode !== 'manager' || sellState.managerProfile?.clubId !== clubId) {
          return { success: false, message: 'Vender atleta do elenco é decisão do treinador. No Modo Jogador você não vende companheiro.' };
        }
        const { clubs, newsFeed, seasonYear, currentWeek } = sellState;
        const club = clubs[clubId];
        if (!club) return { success: false, message: 'Clube não encontrado.' };

        const playerToSell = (club.roster || []).find((pl) => pl.id === playerId);
        if (!playerToSell) return { success: false, message: 'Jogador não encontrado no elenco.' };
        // Emprestado não se vende: o passe é do clube dono (senão o
        // empréstimo barato vira venda cara e o dono fica sem o atleta).
        if (isOnLoan(playerToSell)) {
          const ownerName = clubs[(playerToSell as LoanedPlayer).loanFromClubId as string]?.name || 'clube dono';
          return { success: false, message: `${playerToSell.name} está emprestado pelo ${ownerName} e volta pra lá no fim do prazo — não pode ser vendido.` };
        }

        const check = checkManagerSell({ club, player: playerToSell, fee, week: currentWeek });
        if (!check.ok) return { success: false, message: check.message };

        const newsItem: NewsItem = {
          id: `news-sold-${Date.now()}`,
          headline: `💰 MERCADO DA BOLA: ${club.name} vende ${playerToSell.name} por R$ ${fee.toLocaleString('pt-BR')}!`,
          body: `O atleta foi negociado no mercado profissional, injetando recursos vitais no caixa do clube.`,
          category: 'transfer',
          week: currentWeek,
          seasonYear: seasonYear || 2026,
          clubId,
        };

        set({
          managerProfile: sellState.managerProfile && sellState.managerProfile.clubId === clubId
            ? {
                ...sellState.managerProfile,
                financeLedger: {
                  ...(sellState.managerProfile.financeLedger?.seasonYear === (seasonYear || 2026)
                    ? sellState.managerProfile.financeLedger
                    : emptyFinanceLedger(seasonYear || 2026)),
                  playerSales: ((sellState.managerProfile.financeLedger?.seasonYear === (seasonYear || 2026)
                    ? sellState.managerProfile.financeLedger.playerSales : 0) || 0) + fee,
                },
              }
            : sellState.managerProfile,
          clubs: {
            ...clubs,
            [clubId]: {
              ...club,
              budget: club.budget + fee,
              roster: (club.roster || []).filter((pl) => pl.id !== playerId),
              lineup: (club.lineup || []).filter((id) => id !== playerId),
            },
          },
          newsFeed: [newsItem, ...(newsFeed || [])].slice(0, 60),
          lastSavedAt: new Date().toISOString(),
        });

        return {
          success: true,
          message: `${playerToSell.name} foi vendido com sucesso por R$ ${fee.toLocaleString('pt-BR')}!`,
        };
      },

      importCommunityPack: (pack) => {
        if (get().planTier !== 'pro') {
          return { success: false, message: 'Editor de clubes e elencos é benefício PRO. Ative o PRO para importar patches.' };
        }
        if (!pack || !pack.clubs || !Array.isArray(pack.clubs)) {
          return { success: false, message: 'Arquivo JSON inválido: nenhum clube encontrado.' };
        }

        const state = get();
        const validDivisions: Division[] = ['A', 'B', 'C', 'D', 'EUROPA'];
        const newClubs = { ...state.clubs };
        let importedCount = 0;

        const hexOr = (v: unknown, fallback: string) =>
          typeof v === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(v) ? v : fallback;
        const clampPack = (v: unknown, min: number, max: number, fallback: number) => {
          const n = Number(v);
          return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
        };
        const sanitizeRoster = (roster: unknown) => (Array.isArray(roster) ? roster : [])
          .slice(0, 60)
          .filter((pl) => pl && typeof pl === 'object')
          .map((pl) => {
            const p = pl as Player;
            return {
              ...p,
              name: String(p.name || 'Atleta').slice(0, 60),
              overall: clampPack(p.overall, 1, 99, 50),
              potential: clampPack(p.potential, 1, 99, 60),
              age: clampPack(p.age, 12, 60, 25),
              marketValue: clampPack(p.marketValue, 0, 500_000_000, 0),
              wage: clampPack(p.wage, 0, 5_000_000, 0),
            };
          });
        pack.clubs.slice(0, 1000).forEach((incomingClub) => {
          const safeId = typeof incomingClub?.id === 'string'
            ? incomingClub.id.replace(/[^a-zA-Z0-9_-]/g, '')
            : '';
          if (
            incomingClub &&
            safeId &&
            !['__proto__', 'constructor', 'prototype'].includes(safeId) &&
            typeof incomingClub.name === 'string' &&
            validDivisions.includes(incomingClub.division)
          ) {
            newClubs[safeId] = {
              ...incomingClub,
              id: safeId,
              name: String(incomingClub.name).slice(0, 50),
              shortName: String(incomingClub.shortName || 'BNR').slice(0, 4).toUpperCase(),
              primaryColor: hexOr(incomingClub.primaryColor, '#10b981'),
              secondaryColor: hexOr(incomingClub.secondaryColor, '#ffffff'),
              stadiumName: String(incomingClub.stadiumName || 'Estádio Municipal').slice(0, 50),
              stadiumCapacity: clampPack(incomingClub.stadiumCapacity, 500, 200_000, 10000),
              stadiumLevel: clampPack(incomingClub.stadiumLevel, 1, 10, 1),
              budget: clampPack(incomingClub.budget, 0, 2_000_000_000, 1000000),
              wageBudget: clampPack(incomingClub.wageBudget, 0, 100_000_000, 100000),
              reputation: clampPack(incomingClub.reputation, 1, 100, 50),
              roster: sanitizeRoster(incomingClub.roster),
              youthRoster: sanitizeRoster(incomingClub.youthRoster),
            };
            importedCount++;
          }
        });

        if (importedCount === 0) {
          return { success: false, message: 'Nenhum clube válido encontrado no arquivo fornecido.' };
        }

        set({
          clubs: newClubs,
          newsFeed: [
            {
              id: `news-pack-${Date.now()}`,
              week: state.currentWeek,
              seasonYear: state.seasonYear,
              category: 'club',
              headline: `Pacote comunitário "${String(pack.title || 'Patch').slice(0, 40)}" importado!`,
              body: `Base de dados atualizada com ${importedCount} clubes customizados por ${String(pack.author || 'Comunidade').slice(0, 30)}.`,
            },
            ...state.newsFeed,
          ],
          lastSavedAt: new Date().toISOString(),
        });

        return { 
          success: true, 
          message: `Sucesso: ${importedCount} clubes foram validados e importados com segurança!` 
        };
      },

      exportCommunityPack: (title, author, description) => {
        if (get().planTier !== 'pro') return null;
        const state = get();
        return {
          id: `pack-${Date.now()}`,
          title: title || 'Pacote Customizado Bola na Rede',
          author: author || 'Comunidade',
          description: description || 'Clubes e elencos personalizados.',
          version: '1.0.0',
          clubs: Object.values(state.clubs),
          updatedAt: new Date().toISOString(),
        };
      },

      advanceWeek: (customUserMatchResult?: CustomUserMatchResult, options?: { silent?: boolean; decisionSim?: boolean }) => {
        let state = get();
        if (state.mode === 'player' && state.playerProfile?.retired) return;
        if (state.mode === 'manager' && state.managerProfile?.dismissed) return;

        // Empréstimo vencido volta pro clube dono antes de simular a
        // semana (e antes da virada de temporada): quem emprestou não
        // joga a semana extra e o dono já conta com ele. Sem vencido,
        // returnExpiredLoans devolve o mesmo objeto e nada muda.
        {
          const loanReturns = returnExpiredLoans(state.clubs, state.seasonYear || 2026, state.currentWeek);
          if (loanReturns.clubs !== state.clubs) {
            const returnNews: NewsItem[] = loanReturns.returns.map((r) => ({
              id: `news-loan-return-${r.playerId}-${state.seasonYear}-${state.currentWeek}`,
              headline: `↩️ FIM DO EMPRÉSTIMO: ${r.playerName} volta ao ${r.toClubName}!`,
              body: `O prazo de empréstimo junto ao ${r.fromClubName} acabou e o atleta retorna automaticamente ao clube dono do passe.`,
              category: 'transfer',
              week: state.currentWeek,
              seasonYear: state.seasonYear || 2026,
              clubId: r.fromClubId,
            }));
            set({
              clubs: loanReturns.clubs,
              ...(returnNews.length > 0
                ? { newsFeed: [...returnNews, ...(state.newsFeed || [])].slice(0, 60) }
                : {}),
            });
            state = get();
          }
        }
        // silent = simulação da temporada inteira: sem modal a cada rodada,
        // sem coletiva/dilema novo e sem sync a cada semana (só no fim).
        // decisionSim = simular até a próxima decisão: entrevista de jogo
        // importante nasce mesmo no silêncio, p/ a simulação pausar nela.
        const silent = Boolean(options?.silent);
        const decisionSim = Boolean(options?.decisionSim);
        // Onda C: cartão de objetivo do jogo desta semana (antes de simular).
        const objectiveCardBefore = buildObjectiveCard(state);

        // 1. VIRADA DE TEMPORADA: a semana 48 é simulada como qualquer outra
        // (final do Mundial de Seleções); só depois dela (semana 49) a
        // temporada encerra, com todas as tabelas completas.
        if (state.currentWeek > 48) {
          const { nextState } = processSeasonEnd(state);
          set(silent ? { ...nextState, seasonSummaryModalOpen: false } : nextState);
          if (!state.isGuest && !silent) {
            get().syncWithSupabase();
          }
          return;
        }

        // Auto-heal: Garante que o atleta do usuário esteja no elenco do clube
        let healedClubs = state.clubs;
        if (state.playerProfile && state.clubs?.[state.playerProfile.clubId]) {
          const club = state.clubs[state.playerProfile.clubId];
          const hasUser = (club.roster || []).some((p) => p.id === state.playerProfile!.id) ||
                          (club.youthRoster || []).some((p) => p.id === state.playerProfile!.id);
          if (!hasUser) {
            const userAsPlayer: Player = {
              id: state.playerProfile.id,
              name: state.playerProfile.name,
              nickname: state.playerProfile.nickname,
              age: state.playerProfile.age,
              position: state.playerProfile.position,
              attributes: state.playerProfile.attributes,
              overall: state.playerProfile.overall,
              potential: state.playerProfile.potential,
              energy: state.playerProfile.energy,
              morale: state.playerProfile.morale,
              marketValue: 1500000,
              wage: state.playerProfile.weeklyWage,
              contractWeeks: 52,
              isYouth: state.playerProfile.isYouthTeam,
              jerseyNumber: state.playerProfile.jerseyNumber,
              stats: {
                goals: state.playerProfile.stats?.goals || 0,
                assists: state.playerProfile.stats?.assists || 0,
                matches: state.playerProfile.stats?.matchesPlayed || 0,
                averageRating: state.playerProfile.stats?.averageRating || 6.0,
              },
            };
            const rawHealRoster = state.playerProfile.isYouthTeam
              ? (club.roster || [])
              : [userAsPlayer, ...(club.roster || [])];
            const organizedHealRoster = state.playerProfile.isYouthTeam
              ? rawHealRoster
              : organizeRosterForFormation(rawHealRoster, club.tactics?.formation || '4-3-3', {
                  reservePlayerId: (state.playerProfile.squadStatus || 'reserve') === 'reserve' ? userAsPlayer.id : undefined,
                  forceStarterId: (state.playerProfile.squadStatus || 'reserve') !== 'reserve' ? userAsPlayer.id : undefined,
                  userSecondaryPositions: state.playerProfile.secondaryPositions,
                  userAdaptability: state.playerProfile.positionAdaptability,
                });
            healedClubs = {
              ...state.clubs,
              [club.id]: {
                ...club,
                roster: organizedHealRoster,
                lineup: organizedHealRoster.slice(0, 11).map((p) => p.id),
                youthRoster: state.playerProfile.isYouthTeam ? [userAsPlayer, ...(club.youthRoster || [])] : (club.youthRoster || []),
              },
            };
          }
        }

        // 1b. ONDA B: convocação por desempenho (antes da simulação, p/
        // convocado entrar em campo pela seleção nesta semana) e treino
        // individual do treinador aplicando XP de verdade no elenco.
        let preSimPlayerProfile = state.playerProfile;
        let firstCallUp = false;
        if (preSimPlayerProfile) {
          const selecoesRanking = nationalTeamRanking(state);
          const refreshed = refreshNationalTeamStatus(preSimPlayerProfile, {
            brazilRank: selecoesRanking.findIndex((r) => r.clubId === BRAZIL_NATIONAL_TEAM_ID) + 1 || undefined,
            totalTeams: selecoesRanking.length,
          });
          firstCallUp = refreshed.firstCallUp;
          preSimPlayerProfile = {
            ...preSimPlayerProfile,
            nationalTeam: refreshed.nationalTeam,
            ...(firstCallUp
              ? {
                  reputation: Math.min(100, preSimPlayerProfile.reputation + 5),
                  morale: Math.min(100, preSimPlayerProfile.morale + 5),
                }
              : {}),
          };
        }
        if (state.managerProfile && !state.managerProfile.dismissed && healedClubs[state.managerProfile.clubId]) {
          const mgrClub = healedClubs[state.managerProfile.clubId];
          const trained = applyManagerTraining(
            mgrClub,
            state.managerProfile.trainingUpgrades?.playerFocus || {},
            {
              ctLevel: state.managerProfile.trainingUpgrades?.ctLevel || 1,
              archetype: state.managerProfile.archetype,
              goldPlayStyle: state.managerProfile.goldPlayStyle,
            },
          );
          healedClubs = { ...healedClubs, [mgrClub.id]: trained.club };
        }
        // Lesão de NPC conta semanas e cura (antes nunca decrementava).
        {
          // Só recria clube/lista de quem tem lesionado: mapear os 466
          // clubes toda semana gerava milhões de arrays descartáveis numa
          // carreira simulada (pressão de memória no celular).
          const healList = (list: Player[]) => {
            if (!list.some((pl) => pl.isInjured || (pl.injuryWeeks && pl.injuryWeeks > 0))) return list;
            return list.map((pl) => {
              if (!pl.isInjured && !(pl.injuryWeeks && pl.injuryWeeks > 0)) return pl;
              const weeks = Math.max(0, (pl.injuryWeeks ?? 1) - 1);
              return { ...pl, injuryWeeks: weeks, isInjured: weeks > 0 };
            });
          };
          let nextClubs: typeof healedClubs | null = null;
          for (const [id, club] of Object.entries(healedClubs)) {
            const roster = healList(club.roster || []);
            const youthRoster = healList(club.youthRoster || []);
            if (roster !== club.roster || youthRoster !== club.youthRoster) {
              nextClubs ??= { ...healedClubs };
              nextClubs[id] = { ...club, roster, youthRoster };
            }
          }
          if (nextClubs) healedClubs = nextClubs;
        }

        let contractExpiryNews: NewsItem | undefined;

        // 2. SIMULAÇÃO MATEMÁTICA DAS PARTIDAS DA SEMANA ATUAL
        const {
          updatedFixtures,
          updatedLeagues,
          updatedSub20,
          updatedCopa,
          updatedTopScorers,
        } = simulateWeekMatches(
          { ...state, clubs: healedClubs, playerProfile: preSimPlayerProfile },
          customUserMatchResult,
        );

        const thisWeekFixtures = updatedFixtures.filter((f) => f.week === state.currentWeek);

        // Disciplina NPC: quem estava suspenso cumpriu 1 jogo nesta semana;
        // cartão desta rodada gera suspensão/acúmulo p/ a próxima (antes
        // isSuspended nunca era setado — vermelho não tinha consequência).
        {
          const cardByPlayer = new Map<string, { clubId: string; yellows: number; secondYellowReds: number; directReds: number; directRedReasons: string[] }>();
          for (const f of thisWeekFixtures) {
            for (const c of f.cards || []) {
              if (c.playerId === state.playerProfile?.id) continue; // usuário tratado no perfil
              const entry = cardByPlayer.get(c.playerId) ?? {
                clubId: c.clubId, yellows: 0, secondYellowReds: 0, directReds: 0, directRedReasons: [],
              };
              if (c.type === 'yellow') entry.yellows += 1;
              else if (/segundo/i.test(c.reason || '')) entry.secondYellowReds += 1;
              else { entry.directReds += 1; entry.directRedReasons.push(c.reason || ''); }
              cardByPlayer.set(c.playerId, entry);
            }
          }
          // Idem: só clube com suspenso cumprindo ou cartão na rodada muda.
          const applyList = (list: Player[], id: string) => {
            if (!list.some((pl) => (pl.suspensionMatches ?? 0) > 0 || cardByPlayer.get(pl.id)?.clubId === id)) return list;
            return list.map((pl) => {
              let suspension = Math.max(0, (pl.suspensionMatches ?? 0) - ((pl.suspensionMatches ?? 0) > 0 ? 1 : 0));
              let accumulation = pl.yellowAccumulation ?? 0;
              const tally = cardByPlayer.get(pl.id);
              if (tally && tally.clubId === id) {
                const result = suspensionForCards({ ...tally, yellowsThisMatch: tally.yellows, accumulatedYellowsBefore: accumulation });
                suspension += result.suspensionMatches;
                accumulation = result.accumulatedYellows;
              }
              if (suspension === (pl.suspensionMatches ?? 0) && accumulation === (pl.yellowAccumulation ?? 0)) return pl;
              return { ...pl, suspensionMatches: suspension, isSuspended: suspension > 0, yellowAccumulation: accumulation };
            });
          };
          let nextClubs: typeof healedClubs | null = null;
          for (const [id, club] of Object.entries(healedClubs)) {
            const roster = applyList(club.roster || [], id);
            const youthRoster = applyList(club.youthRoster || [], id);
            if (roster !== club.roster || youthRoster !== club.youthRoster) {
              nextClubs ??= { ...healedClubs };
              nextClubs[id] = { ...club, roster, youthRoster };
            }
          }
          if (nextClubs) healedClubs = nextClubs;
        }

        // 3. EVOLUÇÃO DE ATRIBUTOS E PROMOÇÃO DO JOGADOR
        let updatedPlayerProfile = preSimPlayerProfile;
        let promoted = false;

        if (updatedPlayerProfile) {
          // Verifica se o clube do atleta jogou nesta semana (profissional ou base)
          const userClubFixture = thisWeekFixtures.find((f) =>
            (f.homeClubId === updatedPlayerProfile?.clubId || f.awayClubId === updatedPlayerProfile?.clubId) &&
            (updatedPlayerProfile?.isYouthTeam ? f.isYouth || f.competition === 'sub_20' : !f.isYouth)
          );
          // Lesionado/suspenso não entra em campo: o clube joga, mas o jogo
          // não conta p/ ele. Suspensão cumpre 1 jogo por fixture do clube.
          const userSuspended = (updatedPlayerProfile.suspensionMatches ?? 0) > 0;
          const userClubMatch = updatedPlayerProfile.isInjured || userSuspended || updatedPlayerProfile.isFreeAgent ? undefined : userClubFixture;
          const suspensionAfterServing = userSuspended && userClubFixture && !updatedPlayerProfile.isInjured
            ? Math.max(0, (updatedPlayerProfile.suspensionMatches ?? 0) - 1)
            : (updatedPlayerProfile.suspensionMatches ?? 0);

          const userRating = userClubMatch?.ratings?.[updatedPlayerProfile.id];

          let matchesPlayed = updatedPlayerProfile.stats.matchesPlayed;
          let goals = updatedPlayerProfile.stats.goals;
          let assists = updatedPlayerProfile.stats.assists;
          let yellowCards = updatedPlayerProfile.stats.yellowCards || 0;
          let redCards = updatedPlayerProfile.stats.redCards || 0;
          let suspensionMatches = suspensionAfterServing;
          let yellowAccumulation = updatedPlayerProfile.yellowAccumulation ?? 0;

          if (userClubMatch) {
            matchesPlayed += 1;
            const userGoals = (userClubMatch.scorers || []).filter(
              (s) => s.playerId === updatedPlayerProfile?.id
            ).length;
            const userAssists = (userClubMatch.scorers || []).filter(
              (s) => s.assistPlayerId === updatedPlayerProfile?.id
            ).length;
            const userYellows = (userClubMatch.cards || []).filter(
              (c) => c.playerId === updatedPlayerProfile?.id && c.type === 'yellow'
            ).length;
            const userReds = (userClubMatch.cards || []).filter(
              (c) => c.playerId === updatedPlayerProfile?.id && c.type === 'red'
            ).length;

            goals += userGoals;
            assists += userAssists;
            yellowCards += userYellows;
            redCards += userReds;

            // Suspensão de verdade: vermelho fora do próximo, 3 amarelos idem.
            const userCardEvents = (userClubMatch.cards || []).filter(
              (c) => c.playerId === updatedPlayerProfile?.id,
            );
            const discipline = suspensionForCards({
              yellowsThisMatch: userYellows,
              secondYellowReds: userCardEvents.filter((c) => c.type === 'red' && /segundo/i.test(c.reason || '')).length,
              directReds: userCardEvents.filter((c) => c.type === 'red' && !/segundo/i.test(c.reason || '')).length,
              directRedReasons: userCardEvents.filter((c) => c.type === 'red').map((c) => c.reason || ''),
              accumulatedYellowsBefore: yellowAccumulation,
            });
            suspensionMatches += discipline.suspensionMatches;
            yellowAccumulation = discipline.accumulatedYellows;
          }

          // Estatísticas do pacote da posição + clean sheet de verdade
          // (antes cleanSheets nunca incrementava).
          const oppGoalsThisMatch = userClubMatch
            ? (userClubMatch.homeClubId === updatedPlayerProfile.clubId
              ? userClubMatch.awayGoals || 0
              : userClubMatch.homeGoals || 0)
            : 0;
          const updatedPositionStats = userClubMatch
            ? accumulatePositionStats(updatedPlayerProfile.positionStats, {
                position: updatedPlayerProfile.position,
                rating: userRating,
                goals: (userClubMatch.scorers || []).filter((sc) => sc.playerId === updatedPlayerProfile?.id).length,
                assists: (userClubMatch.scorers || []).filter((sc) => sc.assistPlayerId === updatedPlayerProfile?.id).length,
                oppGoals: oppGoalsThisMatch,
                attributes: updatedPlayerProfile.attributes,
              })
            : updatedPlayerProfile.positionStats;
          const cleanSheets = (updatedPlayerProfile.stats.cleanSheets || 0)
            + (userClubMatch && oppGoalsThisMatch === 0 ? 1 : 0);

          const equippedLegend = (state.unlockedLegendCardIds || []).includes(state.equippedLegendCardId || '')
            ? getLegendCard(state.equippedLegendCardId)
            : undefined;
          const prog = progressPlayerAttributes(
            {
              ...updatedPlayerProfile,
              positionStats: updatedPositionStats,
              overallHistory: [
                ...(updatedPlayerProfile.overallHistory || []).slice(-95),
                { seasonYear: state.seasonYear, week: state.currentWeek, overall: updatedPlayerProfile.overall },
              ],
              stats: {
                ...updatedPlayerProfile.stats,
                matchesPlayed,
                goals,
                assists,
                cleanSheets,
                yellowCards,
                redCards,
                // Estreia = a própria nota (a fórmula antiga gerava 13+).
                averageRating: nextAverageRating(
                  updatedPlayerProfile.stats.averageRating,
                  updatedPlayerProfile.stats.matchesPlayed,
                  userClubMatch ? userRating : undefined,
                ),
              },
            },
            userRating,
            { legendCardBonus: equippedLegend ? effectiveTrainingBonus(equippedLegend, updatedPlayerProfile.position) : undefined, playedMatch: !!userClubMatch },
          );

          // Benefícios do Staff & Patrocinadores estilo NSS
          const hasAgent = !!updatedPlayerProfile.staff?.agent;
          const hasPhysio = !!updatedPlayerProfile.staff?.physio;
          const hasPress = !!updatedPlayerProfile.staff?.press;

          // Bônus de empresário (+20% de salário)
          const effectiveWeeklyWage = hasAgent 
            ? Math.round(prog.updatedProfile.weeklyWage * 1.2) 
            : prog.updatedProfile.weeklyWage;

          // Custos do Staff
          const staffWeeklyCost = (
            (updatedPlayerProfile.staff?.agent?.weeklyCost || 0) +
            (updatedPlayerProfile.staff?.physio?.weeklyCost || 0) +
            (updatedPlayerProfile.staff?.press?.weeklyCost || 0)
          );

          // Rendimentos de Patrocínio: 1 contrato pago por categoria
          // (saves antigos com vários da mesma categoria não somam tudo).
          const userGoalsThisWeek = userClubMatch
            ? (userClubMatch.scorers || []).filter((s) => s.playerId === updatedPlayerProfile?.id).length
            : 0;
          const sponsorIncome = sponsorWeeklyIncome(updatedPlayerProfile.sponsors, userGoalsThisWeek);

          const updatedSponsors = (updatedPlayerProfile.sponsors || [])
            .map((s) => ({ ...s, weeksRemaining: s.weeksRemaining - 1 }))
            .filter((s) => s.weeksRemaining > 0);

          // Desgaste da Chuteira
          let updatedBoot = updatedPlayerProfile.activeBoot;
          if (updatedBoot && userClubMatch) {
            const rem = updatedBoot.matchesRemaining - 1;
            if (rem <= 0) {
              updatedBoot = undefined; // Chuteira arrebentou
            } else {
              updatedBoot = { ...updatedBoot, matchesRemaining: rem };
            }
          }

          // Bônus do Fisioterapeuta na Energia
          let updatedEnergy = prog.updatedProfile.energy;
          if (hasPhysio) {
            updatedEnergy = Math.min(100, updatedEnergy + 12);
          }

          const netWeeklyEarnings = effectiveWeeklyWage + sponsorIncome - staffWeeklyCost - weeklyLivingCost(effectiveWeeklyWage);

          // Progressão da Disputa pela Vaga (Reserva -> Titular -> Estrela)
          let currentContention = updatedPlayerProfile.starterContention ?? 50;
          let currentSquadStatus = updatedPlayerProfile.squadStatus ?? 'reserve';

          if (userRating) {
            if (userRating >= 8.0) {
              currentContention = Math.min(100, currentContention + 12);
            } else if (userRating >= 7.0) {
              currentContention = Math.min(100, currentContention + 6);
            } else if (userRating < 6.0) {
              currentContention = Math.max(10, currentContention - 8);
            }

            if (goals > (updatedPlayerProfile.stats.goals || 0) || assists > (updatedPlayerProfile.stats.assists || 0)) {
              currentContention = Math.min(100, currentContention + 8);
            }

            // Promoção e Rebaixamento de Status no Clube
            if (currentContention >= 90) {
              currentSquadStatus = 'key_player';
            } else if (currentContention >= 70) {
              currentSquadStatus = 'starter';
            } else if (currentContention < 45) {
              currentSquadStatus = 'reserve';
            }
          }

          // === MEDIDOR DE FELICIDADE (HAPPINESS SYSTEM) ===
          let currentHappiness = updatedPlayerProfile.happiness ?? 65;
          if (currentSquadStatus === 'reserve') currentHappiness -= 3;
          if (currentSquadStatus === 'key_player') currentHappiness += 2;
          if (userClubMatch) {
            const isHome = userClubMatch.homeClubId === updatedPlayerProfile.clubId;
            const myGoals = isHome ? (userClubMatch.homeGoals || 0) : (userClubMatch.awayGoals || 0);
            const oppGoals = isHome ? (userClubMatch.awayGoals || 0) : (userClubMatch.homeGoals || 0);
            if (myGoals > oppGoals) currentHappiness += 4;
            else if (myGoals < oppGoals) currentHappiness -= 3;
          }
          if (effectiveWeeklyWage > 100000) currentHappiness += 1;
          if ((updatedPlayerProfile.family || []).length > 0) currentHappiness += 1;
          currentHappiness = Math.max(0, Math.min(100, currentHappiness));

          // Impacto de Felicidade na Recuperação de Energia
          if (currentHappiness >= 80) {
            updatedEnergy = Math.min(100, updatedEnergy + 3);
          } else if (currentHappiness <= 30) {
            updatedEnergy = Math.max(10, updatedEnergy - 5);
          }

          // Lesão também no caminho simulado (antes só no modal interativo:
          // 0 lesões em 21 temporadas simuladas).
          const injuryNew = userClubMatch && !prog.updatedProfile.isInjured
            ? rollMatchInjuryDetail(prog.updatedProfile.age, Math.random(), Math.random(), Math.random())
            : null;
          updatedPlayerProfile = {
            ...prog.updatedProfile,
            suspensionMatches,
            yellowAccumulation,
            ...(injuryNew
              ? {
                  isInjured: true,
                  injuryWeeks: injuryNew.weeks,
                  injuryType: injuryNew.label,
                  injurySeverity: injuryNew.severity,
                  careerInjuries: (prog.updatedProfile.careerInjuries ?? 0) + 1,
                }
              : {}),
            squadStatus: currentSquadStatus,
            starterContention: currentContention,
            happiness: currentHappiness,
            energy: updatedEnergy,
            activeBoot: updatedBoot,
            sponsors: updatedSponsors,
            bankBalance: Math.max(0, prog.updatedProfile.bankBalance + netWeeklyEarnings),
            contractWeeksRemaining: Math.max(0, (prog.updatedProfile.contractWeeksRemaining ?? 48) - 1),
          };

          // Fim de contrato: renova quem rende, dispensa quem não rende
          // (antes zerava e o salário continuava eterno sem contrato).
          if (
            updatedPlayerProfile.contractWeeksRemaining === 0
            && !updatedPlayerProfile.isFreeAgent
            && !updatedPlayerProfile.isYouthTeam
            && !updatedPlayerProfile.retired
          ) {
            const expiryClub = healedClubs[updatedPlayerProfile.clubId];
            const outcome = contractExpiryOutcome({
              overall: updatedPlayerProfile.overall,
              clubReputation: expiryClub?.reputation ?? 55,
              currentWage: updatedPlayerProfile.weeklyWage,
              averageRating: updatedPlayerProfile.stats.averageRating || 0,
              squadStatus: currentSquadStatus,
            });
            updatedPlayerProfile = {
              ...updatedPlayerProfile,
              contractWeeksRemaining: outcome.contractWeeks,
              weeklyWage: outcome.weeklyWage,
              isFreeAgent: !outcome.renewed,
              freeAgentSinceWeek: outcome.renewed ? undefined : state.currentWeek,
              isCaptain: outcome.renewed ? updatedPlayerProfile.isCaptain : false,
              morale: Math.max(5, Math.min(100, updatedPlayerProfile.morale + (outcome.renewed ? 4 : -12))),
            };
            if (!outcome.renewed && expiryClub) {
              const uid = updatedPlayerProfile.id;
              healedClubs[expiryClub.id] = {
                ...expiryClub,
                roster: expiryClub.roster.filter((p) => p.id !== uid),
                youthRoster: (expiryClub.youthRoster || []).filter((p) => p.id !== uid),
                lineup: expiryClub.lineup?.filter((id) => id !== uid),
              };
            }
            contractExpiryNews = {
              id: `news-contrato-${Date.now()}`,
              week: state.currentWeek,
              seasonYear: state.seasonYear,
              category: 'transfer',
              headline: outcome.renewed
                ? `${updatedPlayerProfile.name} renova com o ${expiryClub?.name ?? 'clube'}`
                : `${expiryClub?.name ?? 'Clube'} não renova e ${updatedPlayerProfile.name} vira agente livre`,
              body: outcome.message,
              clubId: updatedPlayerProfile.clubId,
            };
          }

          if (prog.promotedToSenior) {
            promoted = true;
          }

          // Atualiza posicionamento do atleta no elenco conforme status (Titular vs Banco)
          if (!updatedPlayerProfile.isYouthTeam && !updatedPlayerProfile.isFreeAgent && healedClubs[updatedPlayerProfile.clubId]) {
            const uClub = healedClubs[updatedPlayerProfile.clubId];
            const isReserve = currentSquadStatus === 'reserve';
            const organized = organizeRosterForFormation(
              uClub.roster || [],
              uClub.tactics?.formation || '4-3-3',
              {
                reservePlayerId: isReserve ? updatedPlayerProfile.id : undefined,
                forceStarterId: !isReserve ? updatedPlayerProfile.id : undefined,
                userSecondaryPositions: updatedPlayerProfile.secondaryPositions,
                userAdaptability: updatedPlayerProfile.positionAdaptability,
              }
            );
            healedClubs[updatedPlayerProfile.clubId] = {
              ...uClub,
              roster: organized,
              lineup: organized.slice(0, 11).map((p) => p.id),
            };
          }

          // ONDA B: recordes reais p/ conquistas + seleção jogável.
          {
            const records = {
              hatTricks: updatedPlayerProfile.careerRecords?.hatTricks ?? 0,
              derbyPlayed: updatedPlayerProfile.careerRecords?.derbyPlayed ?? 0,
              derbyWins: updatedPlayerProfile.careerRecords?.derbyWins ?? 0,
              invincibleStreak: updatedPlayerProfile.careerRecords?.invincibleStreak ?? 0,
              bestInvincibleStreak: updatedPlayerProfile.careerRecords?.bestInvincibleStreak ?? 0,
              promotedToSenior: updatedPlayerProfile.careerRecords?.promotedToSenior ?? false,
            };
            if (userClubMatch) {
              const isHome = userClubMatch.homeClubId === updatedPlayerProfile.clubId;
              const myGoals = isHome ? (userClubMatch.homeGoals || 0) : (userClubMatch.awayGoals || 0);
              const oppGoals = isHome ? (userClubMatch.awayGoals || 0) : (userClubMatch.homeGoals || 0);
              const oppId = isHome ? userClubMatch.awayClubId : userClubMatch.homeClubId;
              const myClub = healedClubs[updatedPlayerProfile.clubId];
              const isDerby = Boolean(myClub?.rivalClubIds?.includes(oppId));
              if (userGoalsThisWeek >= 3) records.hatTricks += 1;
              if (isDerby) {
                records.derbyPlayed += 1;
                if (myGoals > oppGoals) records.derbyWins += 1;
              }
              records.invincibleStreak = myGoals >= oppGoals ? records.invincibleStreak + 1 : 0;
              records.bestInvincibleStreak = Math.max(records.bestInvincibleStreak, records.invincibleStreak);
            }
            // Jogo de seleção desta semana: cap/gol/assistência reais.
            const nationalMatch = thisWeekFixtures.find(
              (f) => isUserNationalFixture(f, updatedPlayerProfile) && f.isPlayed,
            );
            let nationalTeam = updatedPlayerProfile.nationalTeam;
            if (nationalMatch && nationalTeam) {
              nationalTeam = {
                ...nationalTeam,
                caps: nationalTeam.caps + 1,
                goals: nationalTeam.goals + (nationalMatch.scorers || []).filter((s) => s.playerId === updatedPlayerProfile!.id).length,
                assists: nationalTeam.assists + (nationalMatch.scorers || []).filter((s) => s.assistPlayerId === updatedPlayerProfile!.id).length,
              };
            }
            updatedPlayerProfile = { ...updatedPlayerProfile, careerRecords: records, nationalTeam };
          }
        }

        // 4. TREINADOR: resultado, finanças reais, diretoria e elenco
        let updatedManagerProfile = state.managerProfile;
        let boardNews: NewsItem | undefined;
        if (updatedManagerProfile && !updatedManagerProfile.dismissed) {
          const mgrMatch = thisWeekFixtures.find((f) =>
            (f.homeClubId === updatedManagerProfile?.clubId || f.awayClubId === updatedManagerProfile?.clubId)
            && !f.isYouth && f.competition !== 'sub_20' && f.competition !== 'selecoes'
          );
          const mgrClub = healedClubs[updatedManagerProfile.clubId];

          if (mgrMatch && mgrClub) {
            const isHome = mgrMatch.homeClubId === updatedManagerProfile.clubId;
            const myGoals = isHome ? (mgrMatch.homeGoals || 0) : (mgrMatch.awayGoals || 0);
            const oppGoals = isHome ? (mgrMatch.awayGoals || 0) : (mgrMatch.homeGoals || 0);
            const isWin = myGoals > oppGoals;
            const isDraw = myGoals === oppGoals;
            const oppId = isHome ? mgrMatch.awayClubId : mgrMatch.homeClubId;
            const isDerby = Boolean(mgrClub.rivalClubIds?.includes(oppId));

            // Finanças da semana entram no caixa do clube de verdade.
            const finances = weeklyClubFinances({
              club: mgrClub,
              manager: updatedManagerProfile,
              seasonYear: state.seasonYear,
              playedHome: isHome,
              won: isWin,
              drew: isDraw,
            });
            const newBudget = (mgrClub.budget || 0) + finances.budgetDelta;

            // Energia/moral do elenco reagem ao jogo (titular cansa, moral
            // segue o resultado) — e alimentam a força da próxima rodada.
            const starterIds = new Set(mgrClub.lineup || []);
            const moraleDelta = isWin ? 4 : isDraw ? 1 : -4;
            const updatedRoster = (mgrClub.roster || []).map((pl) => ({
              ...pl,
              energy: Math.max(35, Math.min(100, (pl.energy ?? 80) + (starterIds.has(pl.id) ? -11 : 12))),
              morale: Math.max(20, Math.min(100, (pl.morale ?? 70) + moraleDelta)),
            }));
            healedClubs = {
              ...healedClubs,
              [mgrClub.id]: { ...mgrClub, budget: newBudget, roster: updatedRoster },
            };

            // Diretoria: posição × objetivo + caixa -> confiança/aviso/demissão.
            const divisionLeague = updatedLeagues[mgrClub.division];
            const standings = divisionLeague?.standings || [];
            const positionIndex = standings.findIndex((s) => s.clubId === mgrClub.id);
            const board = evaluateBoard({
              manager: updatedManagerProfile,
              club: mgrClub,
              position: positionIndex >= 0 ? positionIndex + 1 : undefined,
              tableSize: standings.length || undefined,
              won: isWin,
              drew: isDraw,
              week: state.currentWeek,
              budget: newBudget,
            });

            const records = {
              derbyPlayed: (updatedManagerProfile.careerRecords?.derbyPlayed ?? 0) + (isDerby ? 1 : 0),
              derbyWins: (updatedManagerProfile.careerRecords?.derbyWins ?? 0) + (isDerby && isWin ? 1 : 0),
              invincibleStreak: myGoals >= oppGoals
                ? (updatedManagerProfile.careerRecords?.invincibleStreak ?? 0) + 1
                : 0,
              bestInvincibleStreak: 0,
            };
            records.bestInvincibleStreak = Math.max(
              updatedManagerProfile.careerRecords?.bestInvincibleStreak ?? 0,
              records.invincibleStreak,
            );

            let mgrHappiness = updatedManagerProfile.happiness ?? 65;
            if (isWin) mgrHappiness += 5;
            else if (!isDraw) mgrHappiness -= 4;
            mgrHappiness = Math.max(0, Math.min(100, mgrHappiness));

            const squadMorale = Math.max(15, Math.min(100,
              (updatedManagerProfile.squadMorale ?? 65) + (isWin ? 3 : isDraw ? 0 : -3)));
            const fanApproval = Math.max(0, Math.min(100, evaluateFans({
              current: updatedManagerProfile.fanApproval ?? updatedManagerProfile.fansConfidence ?? 70,
              won: isWin, drew: isDraw, isDerby,
            }) + finances.breakdown.fanDelta));

            updatedManagerProfile = {
              ...updatedManagerProfile,
              stats: {
                ...updatedManagerProfile.stats,
                matchesPlayed: updatedManagerProfile.stats.matchesPlayed + 1,
                wins: updatedManagerProfile.stats.wins + (isWin ? 1 : 0),
                draws: updatedManagerProfile.stats.draws + (isDraw ? 1 : 0),
                losses: updatedManagerProfile.stats.losses + (!isWin && !isDraw ? 1 : 0),
              },
              happiness: mgrHappiness,
              boardConfidence: board.boardConfidence,
              boardTrust: board.boardConfidence,
              boardObjective: boardObjectiveFor(mgrClub).label,
              boardWarning: board.warning,
              boardWarningWeek: board.warning ? state.currentWeek : updatedManagerProfile.boardWarningWeek,
              dismissed: board.dismissed,
              dismissedReason: board.dismissedReason,
              financeLedger: finances.ledger,
              careerRecords: records,
              squadMorale,
              fanApproval,
              fansConfidence: fanApproval,
              reputation: nextManagerReputation({
                current: updatedManagerProfile.reputation ?? 50,
                boardConfidence: board.boardConfidence,
                fanApproval,
                won: isWin, drew: isDraw, dismissed: board.dismissed,
              }),
              entrosamento: Math.min(100, (updatedManagerProfile.entrosamento ?? 65) + 0.6),
              tacticalFamiliarity: Math.min(100, (updatedManagerProfile.tacticalFamiliarity ?? 55) + 0.8),
            };

            if (board.dismissed && !state.managerProfile?.dismissed) {
              updatedManagerProfile = {
                ...updatedManagerProfile,
                jobHistory: [...(updatedManagerProfile.jobHistory || []), {
                  clubId: mgrClub.id, clubName: mgrClub.name,
                  seasonYear: state.seasonYear, reason: board.dismissedReason || 'Demitido pela diretoria',
                }].slice(-12),
              };
              boardNews = {
                id: `news-board-dismissed-${Date.now()}`,
                week: state.currentWeek,
                seasonYear: state.seasonYear,
                category: 'club',
                headline: `${mgrClub.name} demite ${updatedManagerProfile.name}`,
                body: board.dismissedReason || 'A diretoria decidiu trocar o comando técnico.',
                clubId: mgrClub.id,
              };
            } else if (board.warning && state.managerProfile?.boardWarning !== board.warning) {
              boardNews = {
                id: `news-board-warning-${Date.now()}`,
                week: state.currentWeek,
                seasonYear: state.seasonYear,
                category: 'club',
                headline: `Diretoria do ${mgrClub.name} cobra resultados`,
                body: board.warning,
                clubId: mgrClub.id,
              };
            }
          }
        }

        // 5. ENCONTRA A PARTIDA DO USUÁRIO E OUTROS JOGOS DA RODADA
        const userMatch = (customUserMatchResult?.fixtureId ? thisWeekFixtures.find((f) => f.id === customUserMatchResult.fixtureId) : undefined) || (updatedPlayerProfile ? thisWeekFixtures.find((f) => 
          (f.homeClubId === updatedPlayerProfile?.clubId || f.awayClubId === updatedPlayerProfile?.clubId) &&
          (updatedPlayerProfile?.isYouthTeam ? f.isYouth || f.competition === 'sub_20' : !f.isYouth)
        ) : undefined) || (updatedManagerProfile ? thisWeekFixtures.find((f) => 
          f.homeClubId === updatedManagerProfile?.clubId || f.awayClubId === updatedManagerProfile?.clubId
        ) : undefined);

        const targetCompetition = userMatch?.competition || 'serie_a';
        const otherFixtures = thisWeekFixtures.filter(
          (f) => f.id !== userMatch?.id && f.competition === targetCompetition
        ).slice(0, 8);

        const userGoalsThisWeek = countUserPlayerEvents(state.mode, updatedPlayerProfile?.id, userMatch?.scorers, 'goal');
        const userAssistsThisWeek = countUserPlayerEvents(state.mode, updatedPlayerProfile?.id, userMatch?.scorers, 'assist');
        const userYellowsThisWeek = userMatch ? (userMatch.cards || []).filter((c) => isUserPlayerEvent(state.mode, updatedPlayerProfile?.id, c.playerId) && c.type === 'yellow').length : 0;
        const userRedsThisWeek = userMatch ? (userMatch.cards || []).filter((c) => isUserPlayerEvent(state.mode, updatedPlayerProfile?.id, c.playerId) && c.type === 'red').length : 0;
        const userRatingThisWeek = state.mode === 'player'
          ? (userMatch?.ratings?.[updatedPlayerProfile?.id || ''] || 6.0)
          : 0; // técnico não tem nota individual (C14)

        const isUserWin = userMatch?.isPlayed && ((userMatch.homeClubId === (updatedPlayerProfile?.clubId || updatedManagerProfile?.clubId) && (userMatch.homeGoals || 0) > (userMatch.awayGoals || 0)) || (userMatch.awayClubId === (updatedPlayerProfile?.clubId || updatedManagerProfile?.clubId) && (userMatch.awayGoals || 0) > (userMatch.homeGoals || 0)));
        const isUserLoss = userMatch?.isPlayed && ((userMatch.homeClubId === (updatedPlayerProfile?.clubId || updatedManagerProfile?.clubId) && (userMatch.homeGoals || 0) < (userMatch.awayGoals || 0)) || (userMatch.awayClubId === (updatedPlayerProfile?.clubId || updatedManagerProfile?.clubId) && (userMatch.awayGoals || 0) < (userMatch.homeGoals || 0)));

        // 6. TREINAMENTO DE POSIÇÃO SECUNDÁRIA (VERSATILIDADE POSICIONAL)
        if (updatedPlayerProfile?.trainingPosition) {
          const tPos = updatedPlayerProfile.trainingPosition;
          const currentAdap = updatedPlayerProfile.positionAdaptability?.[tPos] || 0;
          const { newProgress, isCompleted } = progressPositionTraining(currentAdap, 1);
          
          const updatedAdaptabilityMap = {
            ...(updatedPlayerProfile.positionAdaptability || {}),
            [tPos]: newProgress,
          };

          const newSecPositions = [...(updatedPlayerProfile.secondaryPositions || [])];
          if (isCompleted && !newSecPositions.includes(tPos)) {
            newSecPositions.push(tPos);
          }

          updatedPlayerProfile = {
            ...updatedPlayerProfile,
            positionAdaptability: updatedAdaptabilityMap,
            secondaryPositions: newSecPositions,
            trainingPosition: isCompleted ? undefined : tPos,
          };
        }

        // 7. MISSÕES RELÂMPAGO PRÉ-JOGO: AVALIAÇÃO E RECOMPENSA IMEDIATA
        const missionsDoModo = (state.flashMissions || []).filter((m) => missionBelongsToMode(m, state.mode));
        const activeMissions = missionsDoModo.length > 0
          ? missionsDoModo
          : generateFlashMissions(state.mode, updatedPlayerProfile?.position || 'ATA', false);

        const missionEval = evaluateFlashMissions(activeMissions, {
          mode: state.mode,
          playerId: updatedPlayerProfile?.id,
          clubId: updatedPlayerProfile?.clubId || updatedManagerProfile?.clubId,
          userFixture: userMatch,
          userRating: userRatingThisWeek,
          userGoals: userGoalsThisWeek,
          userAssists: userAssistsThisWeek,
          userCards: { yellow: userYellowsThisWeek, red: userRedsThisWeek },
        });

        if (state.mode === 'manager' && updatedManagerProfile && (missionEval.totalRewardMoney > 0 || missionEval.totalRewardXP > 0 || missionEval.totalRewardMorale > 0)) {
          // Prêmio de missão do técnico tem destino real: verba do clube,
          // moral do elenco e pontos táticos (antes o modal mostrava +R$
          // que não caía em lugar nenhum).
          const mgrClubNow = healedClubs[updatedManagerProfile.clubId];
          if (mgrClubNow && missionEval.totalRewardMoney > 0) {
            healedClubs = {
              ...healedClubs,
              [mgrClubNow.id]: {
                ...mgrClubNow,
                budget: (mgrClubNow.budget || 0) + missionEval.totalRewardMoney,
                transferBudget: (mgrClubNow.transferBudget ?? mgrClubNow.budget ?? 0) + missionEval.totalRewardMoney,
              },
            };
          }
          updatedManagerProfile = {
            ...updatedManagerProfile,
            squadMorale: Math.min(100, (updatedManagerProfile.squadMorale ?? updatedManagerProfile.entrosamento ?? 65) + missionEval.totalRewardMorale),
            tacticalPoints: (updatedManagerProfile.tacticalPoints ?? 0) + missionEval.totalRewardXP,
          };
        }

        if (state.mode === 'player' && updatedPlayerProfile && (missionEval.totalRewardMoney > 0 || missionEval.totalRewardXP > 0)) {
          // XP de missão vira progresso de treino (antes era só exibido).
          updatedPlayerProfile = applyMissionXp(
            {
              ...updatedPlayerProfile,
              bankBalance: updatedPlayerProfile.bankBalance + missionEval.totalRewardMoney,
              morale: Math.min(100, updatedPlayerProfile.morale + missionEval.totalRewardMorale),
            },
            missionEval.totalRewardXP,
          );
        }

        const nextWeek = state.currentWeek + 1;
        const windowOpenNextWeek = isTransferWindowOpen(nextWeek);
        const nextFlashMissions = generateFlashMissions(
          state.mode,
          updatedPlayerProfile?.position || 'ATA',
          false,
          activeMissions.map((m) => m.type)
        );

        // 8. SISTEMA DE SEQUÊNCIA ("EM CHAMAS 🔥")
        const isMatchSuccess = state.mode === 'player'
          ? (userGoalsThisWeek > 0 || userAssistsThisWeek > 0 || userRatingThisWeek >= 7.5)
          : Boolean(userMatch?.isPlayed && isUserWin);

        const actorName = state.mode === 'player' 
          ? (updatedPlayerProfile?.name || 'Seu Atleta') 
          : (updatedManagerProfile?.name || 'Seu Treinador');
        const myClubName = state.clubs[updatedPlayerProfile?.clubId || updatedManagerProfile?.clubId || '']?.name || 'Seu Clube';

        const streakResult = evaluateOnFireStreak(
          state.onFireStreak,
          Boolean(isMatchSuccess),
          actorName,
          myClubName,
          state.currentWeek,
          state.seasonYear
        );

        // 9. REVIRAVOLTAS E JOGOS ESPECIAIS (PLOT TWISTS)
        let newTransferOffer = state.pendingTransferOffer;
        if (state.specialMatchEvent) {
          const resSpecial = resolveSpecialMatchEvent(
            state.specialMatchEvent,
            Boolean(isUserWin),
            userRatingThisWeek,
            state.mode
          );
          if ((resSpecial.bonusMoney > 0 || resSpecial.bonusXP > 0) && state.mode === 'player' && updatedPlayerProfile) {
            updatedPlayerProfile = applyMissionXp({
              ...updatedPlayerProfile,
              bankBalance: updatedPlayerProfile.bankBalance + resSpecial.bonusMoney,
              morale: Math.min(100, updatedPlayerProfile.morale + resSpecial.bonusMorale),
            }, resSpecial.bonusXP);
          } else if ((resSpecial.bonusMoney > 0 || resSpecial.bonusXP > 0) && state.mode === 'manager' && updatedManagerProfile) {
            // Bônus do técnico: verba do clube + moral do elenco.
            const mgrClubSpecial = healedClubs[updatedManagerProfile.clubId];
            if (mgrClubSpecial) {
              healedClubs = {
                ...healedClubs,
                [mgrClubSpecial.id]: {
                  ...mgrClubSpecial,
                  budget: (mgrClubSpecial.budget || 0) + resSpecial.bonusMoney,
                  transferBudget: (mgrClubSpecial.transferBudget ?? mgrClubSpecial.budget ?? 0) + resSpecial.bonusMoney,
                },
              };
            }
            updatedManagerProfile = {
              ...updatedManagerProfile,
              squadMorale: Math.min(100, (updatedManagerProfile.squadMorale ?? updatedManagerProfile.entrosamento ?? 65) + resSpecial.bonusMorale),
              tacticalPoints: (updatedManagerProfile.tacticalPoints ?? 0) + resSpecial.bonusXP,
            };
          }
          if (resSpecial.transferOfferToTrigger && !newTransferOffer) {
            // Olheiro não fura as regras: proposta só na janela, com
            // interesse real do clube pelo OVR e respeitando o cooldown.
            const scoutOffer = resSpecial.transferOfferToTrigger;
            const scoutClub = state.clubs[scoutOffer.fromClubId];
            const cooldownActive =
              state.lastTransferProbeWeek !== undefined &&
              state.lastTransferProbeSeasonYear !== undefined &&
              absoluteWeek(state.seasonYear, state.currentWeek) -
                absoluteWeek(state.lastTransferProbeSeasonYear, state.lastTransferProbeWeek) <
                TRANSFER_PROBE_COOLDOWN_WEEKS;
            const scoutInterest = scoutClub && updatedPlayerProfile
              ? checkClubInterest(scoutClub, {
                  overall: updatedPlayerProfile.overall,
                  weeklyWage: updatedPlayerProfile.weeklyWage,
                  currentClubId: updatedPlayerProfile.clubId,
                  reputation: updatedPlayerProfile.reputation,
                  age: updatedPlayerProfile.age,
                }).interested
              : false;
            if (scoutClub && scoutInterest && !cooldownActive && isTransferWindowOpen(nextWeek)) {
              const scoutWage = offeredWageFor(scoutClub, updatedPlayerProfile?.weeklyWage || 1200, Math.random, {
                overall: updatedPlayerProfile?.overall || 50,
                reputation: updatedPlayerProfile?.reputation,
              });
              newTransferOffer = {
                ...scoutOffer,
                fromClubName: scoutClub.name,
                division: scoutClub.division,
                primaryColor: scoutClub.primaryColor,
                secondaryColor: scoutClub.secondaryColor,
                shortName: scoutClub.shortName,
                weeklyWageOffer: scoutWage,
                signingBonus: signingBonusFor(scoutWage),
              };
            }
          }
        }

        // Gera novo evento especial para próximas rodadas se aplicável
        let nextSpecialMatchEvent: SpecialMatchEvent | undefined;
        if (!silent && shouldTriggerSpecialEvent(nextWeek, state.specialMatchEvent?.activeWeek)) {
          const myClub = state.clubs[updatedPlayerProfile?.clubId || updatedManagerProfile?.clubId || ''];
          const nextFixture = state.allFixtures?.find((f) => f.week === nextWeek && (f.homeClubId === myClub?.id || f.awayClubId === myClub?.id));
          const oppClubId = nextFixture ? (nextFixture.homeClubId === myClub?.id ? nextFixture.awayClubId : nextFixture.homeClubId) : undefined;
          const oppClub = oppClubId ? state.clubs[oppClubId] : myClub;
          if (myClub && oppClub) {
            const isDerbyNext = Boolean(myClub.rivalClubIds?.includes(oppClub.id));
            nextSpecialMatchEvent = generateSpecialMatchEvent(nextWeek, state.mode, myClub, oppClub, isDerbyNext, state.specialMatchEvent?.type);
          }
        }

        // 10. DUELO DA TEMPORADA (RIVALIDADE PESSOAL)
        let updatedRivalry = state.seasonRivalry;
        if (!updatedRivalry) {
          const myClub = state.clubs[updatedPlayerProfile?.clubId || updatedManagerProfile?.clubId || ''];
          if (myClub) {
            updatedRivalry = initializeSeasonRivalry(state.seasonYear, state.mode, myClub, state.clubs);
          }
        }
        if (updatedRivalry) {
          const teamGoalsThisWeek = userMatch
            ? (userMatch.homeClubId === (updatedManagerProfile?.clubId || updatedPlayerProfile?.clubId) ? (userMatch.homeGoals || 0) : (userMatch.awayGoals || 0))
            : 0;
          updatedRivalry = updateSeasonRivalryRound(
            updatedRivalry,
            state.mode === 'manager'
              ? {
                  goals: teamGoalsThisWeek,
                  assists: 0,
                  rating: isUserWin ? 7.5 : isUserLoss ? 6.0 : 6.8,
                  isWin: Boolean(isUserWin),
                }
              : {
                  goals: userGoalsThisWeek,
                  assists: userAssistsThisWeek,
                  rating: userRatingThisWeek,
                  isWin: Boolean(isUserWin),
                },
            nextWeek > 48
          );
        }

        // 11. CONQUISTAS PELO ENUNCIADO + CARTAS DE LENDA (Onda B)
        const currentAchs = state.tieredAchievements && state.tieredAchievements.length > 0
          ? state.tieredAchievements
          : INITIAL_TIERED_ACHIEVEMENTS;
        const achievementStats = achievementStatsFromProfiles({
          mode: state.mode,
          playerProfile: updatedPlayerProfile,
          managerProfile: updatedManagerProfile,
          trophiesCount: (state.trophies || []).length,
          bestStreak: streakResult.updatedStreak.bestStreak,
        });
        const updatedAchs = evaluateAchievements(currentAchs, achievementStats);
        const points = legacyPoints(achievementStats);
        const previousLegendIds = state.unlockedLegendCardIds || [];
        const nextLegendIds = unlockedLegendCards(points, previousLegendIds);
        const newlyUnlockedLegends = nextLegendIds.filter((id) => !previousLegendIds.includes(id));

        // 12. GERAÇÃO DINÂMICA DE NOTÍCIAS DA RODADA (COM COOLDOWN ANTI-TÉDIO)
        const { news: weeklyNews, updatedRecentTemplates } = generateWeeklyNews(
          state,
          thisWeekFixtures,
          promoted ? updatedPlayerProfile?.name : undefined
        );

        // 12b. NOTÍCIAS DE RECORDE REAL (aproximando/quebrado, 1x por marco)
        const recordCheck = checkRecordNews({
          ...state,
          playerProfile: updatedPlayerProfile,
          managerProfile: updatedManagerProfile,
        });
        for (const item of recordCheck.news) weeklyNews.unshift(item);

        if (streakResult.newsItem) {
          weeklyNews.unshift(streakResult.newsItem);
        }
        if (updatedPlayerProfile) { const rh = relationshipHeadline(updatedPlayerProfile.name, updatedPlayerProfile.relationshipManager, updatedPlayerProfile.relationshipFans); if (rh && state.currentWeek % 4 === 0) weeklyNews.unshift({ id:`news-relation-${state.seasonYear}-${state.currentWeek}`, week: state.currentWeek, seasonYear: state.seasonYear, category:'achievement', headline: rh, body:'Relação com técnico e torcida mexe na moral e nas chances de jogar.', clubId: updatedPlayerProfile.clubId }); }
        if (boardNews) weeklyNews.unshift(boardNews);
        if (contractExpiryNews) weeklyNews.unshift(contractExpiryNews);
        if (firstCallUp && updatedPlayerProfile) {
          weeklyNews.unshift({
            id: `news-callup-${Date.now()}`,
            week: state.currentWeek,
            seasonYear: state.seasonYear,
            category: 'achievement',
            headline: `${updatedPlayerProfile.name} é convocado para a Seleção!`,
            body: 'Convocação por desempenho: ele entra em campo nos jogos do Mundial de Seleções e acumula caps de verdade.',
            clubId: updatedPlayerProfile.clubId,
          });
        }
        if (newlyUnlockedLegends.length > 0) {
          const card = getLegendCard(newlyUnlockedLegends[newlyUnlockedLegends.length - 1]);
          if (card) {
            weeklyNews.unshift({
              id: `news-legend-card-${Date.now()}`,
              week: state.currentWeek,
              seasonYear: state.seasonYear,
              category: 'achievement',
              headline: newlyUnlockedLegends.length > 1
                ? `${newlyUnlockedLegends.length} cartas de lenda desbloqueadas — a maior: ${card.name} (${card.rating})`
                : `Carta de lenda desbloqueada: ${card.name} (${card.rating})`,
              body: 'Desbloqueada jogando, sem compra. Equipe na Central de Conquistas: carta da tua posição rende o bônus de treino cheio.',
            });
          }
        }

        // 13. COLETIVA DE IMPRENSA OBRIGATÓRIA PÓS-JOGO & DILEMAS DE CARREIRA
        // No pulo de temporada, decisões interativas não nascem no meio do
        // caminho: a confirmação avisa que elas são puladas neste ano.
        let nextPendingControversy = silent ? undefined : state.pendingControversy;
        // Ritmo narrativo: polêmica era TODA rodada (22/temporada, pool de
        // 9 = repetição + pilha de modal). Agora é tempero: ~1 em 4 jogos
        // e nunca na mesma semana de um dilema novo.
        if (!silent && state.mode === 'player' && userMatch && !nextPendingControversy && !state.pendingDilemma && Math.random() < 0.25) {
          const answeredIds = (state.controversyHistory || []).map((h) => h.event.id);
          const unvisited = HISTORICAL_CONTROVERSIES.filter((c) => !answeredIds.includes(c.id));
          const pool = unvisited.length > 0 ? unvisited : HISTORICAL_CONTROVERSIES;
          nextPendingControversy = pool[Math.floor(Math.random() * pool.length)];
        }

        let nextDilemma = silent ? null : state.pendingDilemma;
        let updatedRecentDilemmas = state.recentDilemmaIds || [];
        if (!silent && !nextDilemma && Math.random() < 0.5) {
          nextDilemma = evaluateDilemmaTrigger(
            { ...state, playerProfile: updatedPlayerProfile, managerProfile: updatedManagerProfile },
            {
              isDerby: (userMatch as { isDerby?: boolean } | undefined)?.isDerby,
              matchResult: isUserWin ? 'win' : isUserLoss ? 'loss' : 'draw',
            }
          );
          if (nextDilemma) {
            updatedRecentDilemmas = [...updatedRecentDilemmas, nextDilemma.id].slice(-10);
          }
        }

        // 14. ONDA C: HISTÓRIA DA CARREIRA (relações, objetivo, capítulos,
        // entrevista). Relações mexem no gameplay: disputa por vaga,
        // moral/energia e força do time (quickSim) leem os medidores.
        let careerStory = ensureCareerStory(state);
        {
          const storyState: GameState = {
            ...state,
            clubs: healedClubs,
            allFixtures: updatedFixtures,
            playerProfile: updatedPlayerProfile,
            managerProfile: updatedManagerProfile,
            careerStory,
          };
          const myClubId = updatedPlayerProfile?.clubId || updatedManagerProfile?.clubId;
          const oppId = userMatch
            ? (userMatch.homeClubId === myClubId ? userMatch.awayClubId : userMatch.homeClubId)
            : undefined;
          const isDerbyMatch = Boolean(myClubId && oppId && healedClubs[myClubId]?.rivalClubIds?.includes(oppId));

          // Objetivo do jogo importante desta semana.
          let objectiveResult = null as ReturnType<typeof evaluateObjectiveCard> | null;
          if (objectiveCardBefore && userMatch && objectiveCardBefore.fixtureId === userMatch.id && userMatch.isPlayed) {
            objectiveResult = evaluateObjectiveCard(objectiveCardBefore, userMatch, storyState);
            careerStory = {
              ...careerStory,
              objectiveHistory: [objectiveResult, ...careerStory.objectiveHistory].slice(0, 20),
              objectiveStars: careerStory.objectiveStars + objectiveResult.stars,
            };
            if (objectiveResult.primaryDone) {
              weeklyNews.unshift({
                id: `news-objective-${Date.now()}`,
                week: state.currentWeek,
                seasonYear: state.seasonYear,
                category: 'achievement',
                headline: `Objetivo cumprido: ${objectiveCardBefore.title}`,
                body: objectiveResult.summary,
                clubId: myClubId,
              });
            }
          }

          if (userMatch?.isPlayed) {
            const weekly = weeklyRelationshipDelta({
              won: Boolean(isUserWin),
              drew: !isUserWin && !isUserLoss,
              isDerby: isDerbyMatch,
              rating: state.mode === 'player' ? userRatingThisWeek : undefined,
              goals: userGoalsThisWeek,
              assists: userAssistsThisWeek,
              mode: state.mode,
            });
            // Treinador: torcida/diretoria/elenco já se moveram nos sistemas
            // da Onda B (bilheteria, diretoria, moral) — aqui só a comissão
            // técnica e a recompensa do objetivo, sem contar duas vezes.
            const delta = state.mode === 'manager'
              ? { tecnico: weekly.delta.tecnico || 0, ...(objectiveResult?.rewardDelta || {}) }
              : { ...weekly.delta };
            if (state.mode === 'player' && objectiveResult) {
              (Object.keys(objectiveResult.rewardDelta) as (keyof typeof objectiveResult.rewardDelta)[]).forEach((k) => {
                delta[k] = (delta[k] || 0) + (objectiveResult!.rewardDelta[k] || 0);
              });
            }
            // Base dos medidores: treinador parte dos campos já atualizados
            // na semana; jogador parte da story (fonte única).
            const baseStory = state.mode === 'manager' && updatedManagerProfile
              ? {
                  ...careerStory,
                  relationships: {
                    elenco: Math.round(updatedManagerProfile.squadMorale ?? careerStory.relationships.elenco),
                    tecnico: Math.round(updatedManagerProfile.tacticalFamiliarity ?? careerStory.relationships.tecnico),
                    torcida: Math.round(updatedManagerProfile.fanApproval ?? careerStory.relationships.torcida),
                    diretoria: Math.round(updatedManagerProfile.boardConfidence ?? careerStory.relationships.diretoria),
                  },
                }
              : careerStory;
            const applied = applyRelationshipDelta(
              { ...storyState, careerStory: baseStory },
              delta,
              objectiveResult?.primaryDone ? `${weekly.reason} + objetivo cumprido` : weekly.reason,
            );
            careerStory = applied.careerStory;
            if (applied.playerProfile) updatedPlayerProfile = applied.playerProfile;
            if (applied.managerProfile) updatedManagerProfile = applied.managerProfile;

            // Efeito semanal dos medidores no atleta.
            if (state.mode === 'player' && updatedPlayerProfile) {
              const fx = relationshipGameplayEffects(careerStory.relationships);
              updatedPlayerProfile = {
                ...updatedPlayerProfile,
                starterContention: Math.max(10, Math.min(100, (updatedPlayerProfile.starterContention ?? 50) + fx.contentionPerWeek)),
                morale: Math.max(10, Math.min(100, updatedPlayerProfile.morale + fx.moralePerWeek)),
                energy: Math.max(10, Math.min(100, updatedPlayerProfile.energy + fx.energyRecovery)),
              };
            }
          }

          // Entrevista/coletiva: jogo importante sempre chama; boa/má fase
          // chama às vezes. No pulo de temporada inteiro ela não nasce;
          // no "até a próxima decisão" nasce e pausa a simulação.
          if (userMatch?.isPlayed && (!silent || decisionSim) && !careerStory.pendingInterview) {
            const important = objectiveCardBefore && objectiveCardBefore.fixtureId === userMatch.id
              ? objectiveCardBefore.reason
              : classifyImportantMatch({ ...state, allFixtures: state.allFixtures }, state.allFixtures.find((f) => f.id === userMatch.id))?.reason ?? null;
            const context = interviewContextFor({
              reason: important,
              won: Boolean(isUserWin),
              drew: !isUserWin && !isUserLoss,
              rating: state.mode === 'player' ? userRatingThisWeek : undefined,
              firstCallUp,
              hasTransferOffer: Boolean(newTransferOffer),
            });
            if (context && (important || firstCallUp || Math.random() < 0.35)) {
              const interview = selectInterview(
                { ...storyState, careerStory, playerProfile: updatedPlayerProfile, managerProfile: updatedManagerProfile },
                context,
                userMatch.id,
              );
              if (interview) careerStory = { ...careerStory, pendingInterview: interview };
            }
          }

          // Capítulos da carreira (preserva data da 1ª abertura).
          careerStory = {
            ...careerStory,
            chaptersUnlocked: mergeChapters({
              ...storyState,
              careerStory,
              playerProfile: updatedPlayerProfile,
              managerProfile: updatedManagerProfile,
            }),
          };
        }

        // Mérito de papel: técnico revisa capitão/batedores toda semana.
        if (updatedPlayerProfile && healedClubs[updatedPlayerProfile.clubId]) {
          const review = reviewUserRoles(
            healedClubs[updatedPlayerProfile.clubId],
            updatedPlayerProfile,
          );
          if (review.changes.length > 0) {
            healedClubs = { ...healedClubs, [review.club.id]: review.club };
            updatedPlayerProfile = review.profile;
            for (const change of review.changes) {
              weeklyNews.unshift({
                id: `news-role-merit-${change.role}-${Date.now()}`,
                week: state.currentWeek,
                seasonYear: state.seasonYear,
                category: 'achievement',
                headline: change.kind === 'ganhou'
                  ? `${ROLE_ICON[change.role]} ${updatedPlayerProfile.name} vira ${ROLE_LABEL[change.role]} por mérito`
                  : `${ROLE_ICON[change.role]} ${updatedPlayerProfile.name} perde o papel de ${ROLE_LABEL[change.role]}`,
                body: change.kind === 'ganhou'
                  ? `Desempenho, atributo e confiança do técnico colocaram ele na frente${change.previousName ? ` de ${change.previousName}` : ''}.`
                  : 'Queda de desempenho/confiança fez o técnico passar o papel pra outro jogador.',
                clubId: updatedPlayerProfile.clubId,
              });
            }
          }
        }

        set({
          currentWeek: nextWeek,
          careerStory,
          transferWindowStatus: windowOpenNextWeek ? 'open' : 'closed',
          clubs: healedClubs,
          allFixtures: updatedFixtures,
          leagues: updatedLeagues,
          sub20Tournament: updatedSub20,
          copaDoBrasil: updatedCopa,
          topScorers: updatedTopScorers,
          playerProfile: updatedPlayerProfile,
          managerProfile: updatedManagerProfile,
          pendingControversy: nextPendingControversy,
          pendingDilemma: nextDilemma,
          // Proposta expira quando a janela fecha.
          pendingTransferOffer: (isTransferWindowOpen(nextWeek) || updatedPlayerProfile?.isFreeAgent) ? newTransferOffer : undefined,
          // Partida da semana resolvida: snapshot ao vivo não sobrevive.
          liveMatchSnapshot: undefined,
          recentDilemmaIds: updatedRecentDilemmas,
          recentNewsTemplates: updatedRecentTemplates,
          recordNewsSeen: recordCheck.seenKeys,
          flashMissions: nextFlashMissions,
          completedFlashMissionsLastMatch: missionEval.updatedMissions.filter((m) => m.completed),
          onFireStreak: streakResult.updatedStreak,
          specialMatchEvent: nextSpecialMatchEvent,
          seasonRivalry: updatedRivalry,
          tieredAchievements: updatedAchs,
          unlockedLegendCardIds: nextLegendIds,
          newsFeed: [...dedupeNewsAgainstFeed(weeklyNews, state.newsFeed), ...state.newsFeed.slice(0, 30)],
          promotionModalOpen: silent ? false : promoted ? true : state.promotionModalOpen,
          lastRoundResult: {
            week: state.currentWeek,
            userFixture: userMatch,
            otherFixtures,
          },
          roundResultModalOpen: !silent,
          lastSavedAt: new Date().toISOString(),
        });

        // 6. AUTO-SAVE NO SUPABASE
        if (!state.isGuest && !silent) {
          get().syncWithSupabase();
        }
      },

      advanceToNextMatchWeek: () => {
        // Série D tem ~37 semanas sem jogo/ano: um toque atravessa o vazio.
        // Para na semana do próximo jogo do clube, numa proposta na mesa,
        // demissão/aposentadoria ou fim de temporada — nunca pula decisão.
        let weeksAdvanced = 0;
        const startYear = get().seasonYear;
        while (weeksAdvanced < 48) {
          const s = get();
          if (s.seasonYear !== startYear || s.currentWeek > 48) break;
          if (s.pendingTransferOffer || s.pendingDilemma) break;
          if (s.mode === 'player' && (s.playerProfile?.retired || s.playerProfile?.isFreeAgent)) break;
          if (s.mode === 'manager' && s.managerProfile?.dismissed) break;
          const clubId = s.mode === 'player' ? s.playerProfile?.clubId : s.managerProfile?.clubId;
          const isYouth = s.mode === 'player' && Boolean(s.playerProfile?.isYouthTeam);
          const next = findNextUserFixture(s.allFixtures, clubId, isYouth, s.currentWeek);
          if (!next || next.week <= s.currentWeek) break;
          get().advanceWeek();
          weeksAdvanced += 1;
          const after = get();
          if (after.pendingTransferOffer || after.pendingDilemma) break;
        }
        const s = get();
        // Não deixa modal de resultado de semana vazia aberto por cima.
        if (weeksAdvanced > 0) set({ roundResultModalOpen: false });
        return {
          weeksAdvanced,
          message: weeksAdvanced === 0
            ? 'Já é semana de jogo (ou há decisão esperando você).'
            : s.pendingTransferOffer
              ? `Avancei ${weeksAdvanced} semana(s) sem jogo — e chegou proposta pra você analisar.`
              : `Avancei ${weeksAdvanced} semana(s) sem jogo até a semana ${Math.min(s.currentWeek, 48)}.`,
        };
      },

      simulateSeason: async () => {
        const { summary } = await runLongSimulation(get, set, 'season');
        return summary;
      },

      simulateUntilDecision: async () => {
        const { decision } = await runLongSimulation(get, set, 'decision');
        return decision;
      },

      answerInterview: (optionId: string) => {
        const state = get();
        const story = ensureCareerStory(state);
        const interview = story.pendingInterview;
        if (!interview) return { success: false, message: 'Nenhuma entrevista esperando resposta.' };
        const option = interview.options.find((o) => o.id === optionId);
        if (!option) return { success: false, message: 'Resposta não encontrada.' };

        const applied = applyRelationshipDelta(state, option.delta, `Entrevista: ${interview.title}`);
        let playerProfile = applied.playerProfile;
        let managerProfile = applied.managerProfile;
        if (playerProfile) {
          playerProfile = {
            ...playerProfile,
            morale: Math.max(10, Math.min(100, playerProfile.morale + (option.morale || 0))),
            reputation: Math.max(1, Math.min(99, playerProfile.reputation + (option.reputation || 0))),
          };
        }
        if (managerProfile) {
          managerProfile = {
            ...managerProfile,
            reputation: Math.max(1, Math.min(99, managerProfile.reputation + (option.reputation || 0))),
            mediaReputation: Math.max(1, Math.min(99, (managerProfile.mediaReputation ?? managerProfile.reputation) + (option.reputation || 0))),
          };
        }
        const actorName = state.playerProfile?.name || state.managerProfile?.name || 'Craque';
        const news: NewsItem = {
          id: `news-interview-${Date.now()}`,
          week: state.currentWeek,
          seasonYear: state.seasonYear,
          category: 'entrevista',
          headline: option.headline,
          body: `"${option.quote}" — ${actorName}, em entrevista.`,
          clubId: state.playerProfile?.clubId || state.managerProfile?.clubId,
        };
        set({
          careerStory: {
            ...applied.careerStory,
            pendingInterview: undefined,
            interviewHistory: [
              ...applied.careerStory.interviewHistory,
              { interviewId: interview.id, optionId, week: state.currentWeek, seasonYear: state.seasonYear },
            ].slice(-30),
          },
          playerProfile,
          managerProfile,
          newsFeed: [news, ...state.newsFeed.slice(0, 35)],
          lastSavedAt: new Date().toISOString(),
        });
        if (!state.isGuest) get().syncWithSupabase();
        return { success: true, message: 'Entrevista respondida. As relações reagiram.' };
      },

      dismissInterview: () => {
        const state = get();
        const story = ensureCareerStory(state);
        if (!story.pendingInterview) return;
        // Fugir da coletiva também é uma escolha — e tem preço pequeno.
        const applied = applyRelationshipDelta(
          state,
          { torcida: -2, tecnico: 1 },
          'Saiu sem declarar na coletiva',
        );
        set({
          careerStory: {
            ...applied.careerStory,
            pendingInterview: undefined,
            interviewHistory: [
              ...applied.careerStory.interviewHistory,
              { interviewId: story.pendingInterview.id, optionId: 'sem_declarar', week: state.currentWeek, seasonYear: state.seasonYear },
            ].slice(-30),
          },
          playerProfile: applied.playerProfile,
          managerProfile: applied.managerProfile,
          lastSavedAt: new Date().toISOString(),
        });
      },

      dismissDecisionPause: () => {
        const state = get();
        set({
          careerStory: { ...ensureCareerStory(state), lastDecisionPause: undefined },
        });
      },

      syncWithSupabase: async () => {
        const state = get();
        if (state.isGuest) {
          return { success: false, message: 'Modo Visitante: o progresso é mantido apenas localmente no navegador.' };
        }

        if (!isSupabaseConfigured()) {
          return { success: false, message: 'Supabase não configurado no servidor.' };
        }

        const supabase = await getSupabase();
        if (!supabase) {
          return { success: false, message: 'Falha ao inicializar conexão com o banco de dados.' };
        }

        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          return { success: false, message: 'Usuário não autenticado.' };
        }

        // Entitlement: logado, profiles.plan manda (ativação manual do PRO
        // é gravada lá). Sem perfil/erro de rede, mantém o plano local.
        const serverPlan = await fetchServerPlan(supabase, user.id);
        const resolvedPlanTier = resolvePlanTier(state.planTier, serverPlan?.plan ?? null, serverPlan?.proExpiresAt ?? null);
        if (resolvedPlanTier !== state.planTier) {
          set({ planTier: resolvedPlanTier });
        }

        // Nuvem por slot: cada slot local (1–3) tem sua linha na nuvem,
        // pra uma carreira não sobrescrever a outra ao sincronizar.
        let activeSlot = 1;
        try {
          if (typeof localStorage !== 'undefined') activeSlot = readActiveSlot(localStorage);
        } catch { /* sem storage legível, slot 1 — nunca perde o save */ }

        // Trava de conflito: se a nuvem deste slot mudou desde a última
        // sincronização deste aparelho (outro aparelho jogou), não
        // sobrescreve com o save local velho. O local fica intacto.
        const existingQuery = supabase
          .from('saves')
          .select('updated_at')
          .eq('user_id', user.id)
          .eq('slot_number', activeSlot)
          .maybeSingle();
        let { data: existing, error: existingError } = await existingQuery;
        if (existingError && isMissingSlotSchemaError(existingError)) {
          ({ data: existing, error: existingError } = await supabase
            .from('saves')
            .select('updated_at')
            .eq('user_id', user.id)
            .maybeSingle());
        }
        if (!existingError) {
          const baseUpdatedAt = typeof localStorage !== 'undefined'
            ? readCloudBase(localStorage, user.id, activeSlot)
            : null;
          const decision = decideCloudSync({
            cloudUpdatedAt: existing?.updated_at ?? null,
            baseUpdatedAt,
            localLastSavedAt: state.lastSavedAt ?? null,
          });
          if (decision === 'conflict') {
            return {
              success: false,
              message: 'A nuvem tem um save mais novo deste slot (outro aparelho jogou). Nada foi sobrescrito: teu save local continua aqui.',
            };
          }
        }
        // Erro ao ler a nuvem não trava: segue pro upsert como antes,
        // pra falha de rede não virar perda de sincronização.

        const payload = {
          user_id: user.id,
          slot_number: activeSlot,
          slot_name: state.mode === 'player' ? (state.playerProfile?.name || 'Carreira Jogador') : (state.managerProfile?.name || 'Carreira Treinador'),
          current_mode: state.mode,
          season_year: state.seasonYear,
          generation: state.generation,
          game_state: {
            mode: state.mode,
            generation: state.generation,
            seasonYear: state.seasonYear,
            currentWeek: state.currentWeek,
            planTier: resolvedPlanTier,
            playerProfile: state.playerProfile,
            managerProfile: state.managerProfile,
            clubs: state.clubs,
            leagues: state.leagues,
            copaDoBrasil: state.copaDoBrasil,
            sub20Tournament: state.sub20Tournament,
            allFixtures: state.allFixtures,
            topScorers: state.topScorers,
            newsFeed: state.newsFeed,
            trophies: state.trophies,
          },
          updated_at: new Date().toISOString(),
        };

        let { error } = await supabase
          .from('saves')
          .upsert(payload, { onConflict: 'user_id,slot_number' });

        if (error && isMissingSlotSchemaError(error)) {
          // Migração de slot_number ainda não aplicada no Supabase: cai
          // pro payload antigo (um save por usuário) em vez de perder a
          // sincronização. Quando a migração entrar, o caminho novo passa
          // a valer sozinho.
          const { slot_number: _slotNumber, ...legacyPayload } = payload;
          ({ error } = await supabase
            .from('saves')
            .upsert(legacyPayload, { onConflict: 'user_id' }));
        }

        if (error) {
          return { success: false, message: `Erro ao salvar: ${error.message}` };
        }

        // Ranking Online: mesma fórmula do syncCareerToLeaderboard
        // (calculateCareerScore) — antes cada caminho gravava uma escala
        // diferente na mesma linha e o ranking oscilava. Falha aqui não
        // desfaz o save na nuvem, que já foi gravado acima.
        const clubName = state.mode === 'player'
          ? (state.playerProfile?.clubId ? state.clubs[state.playerProfile.clubId]?.name : 'Base')
          : (state.managerProfile?.clubId ? state.clubs[state.managerProfile.clubId]?.name : 'Clube');

        await submitLeaderboard(supabase, user.id, {
          username: state.mode === 'player' ? (state.playerProfile?.name || 'Jogador') : (state.managerProfile?.name || 'Treinador'),
          mode: state.mode,
          trophiesCount: state.trophies.length,
          points: calculateCareerScore(state).totalPoints,
          clubName: String(clubName || ''),
          seasonYear: state.seasonYear,
        });

        if (typeof localStorage !== 'undefined') {
          writeCloudBase(localStorage, user.id, activeSlot, payload.updated_at);
        }
        set({ lastSavedAt: new Date().toISOString() });
        return { success: true, message: 'Carreira salva na nuvem com sucesso!' };
      },

      loadSaveFromSupabase: async (saveId) => {
        const supabase = await getSupabase();
        if (!supabase) {
          return { success: false, message: 'Banco de dados não disponível.' };
        }

        const { data: { user } } = await supabase.auth.getUser();
        let query = supabase
          .from('saves')
          .select('game_state, updated_at')
          .eq('id', saveId);
        if (user) {
          query = query.eq('user_id', user.id);
        }
        const { data, error } = await query.single();

        if (error || !data) {
          return { success: false, message: 'Não foi possível carregar o save especificado.' };
        }

        const loadedState = data.game_state as Partial<GameState>;
        // planTier dentro do JSON da nuvem não é entitlement: quem manda
        // é profiles.plan da conta logada (sem perfil, mantém o local).
        const serverPlan = user ? await fetchServerPlan(supabase, user.id) : null;
        const replaced = buildReplacementState(
          get() as unknown as Record<string, unknown>,
          loadedState as unknown as Record<string, unknown>,
        ) as Partial<GameState>;
        set({
          ...replaced,
          planTier: resolvePlanTier(get().planTier, serverPlan?.plan ?? null, serverPlan?.proExpiresAt ?? null),
          isGuest: false,
          lastSavedAt: new Date().toISOString(),
        });
        // Carregou da nuvem: a base da trava passa a ser essa versão,
        // pra próxima sincronização não acusar conflito consigo mesma.
        if (user && data.updated_at && typeof localStorage !== 'undefined') {
          let slot = 1;
          try { slot = readActiveSlot(localStorage); } catch { /* slot 1 */ }
          writeCloudBase(localStorage, user.id, slot, data.updated_at);
        }

        return { success: true, message: 'Save carregado com sucesso da nuvem!' };
      },

      recordOnlineMatchResult: (result, opponentName, opponentClub, score, opponentElo) => {
        const state = get();
        const currentStats = state.onlineStats || {
          elo: 1200,
          division: 'Prata',
          wins: 0,
          losses: 0,
          draws: 0,
          matchHistory: [],
        };

        // Elo clássico: ganhar de rival fraco rende pouco, perder pra forte custa pouco.
        const expected = 1 / (1 + Math.pow(10, ((opponentElo ?? currentStats.elo) - currentStats.elo) / 400));
        const actual = result === 'win' ? 1 : result === 'draw' ? 0.5 : 0;
        const eloChange = Math.round(32 * (actual - expected));
        const newElo = Math.max(100, currentStats.elo + eloChange);

        const division: OnlineStats['division'] = arenaDivisionForElo(newElo);
        const winStreak = result === 'win' ? (currentStats.winStreak || 0) + 1 : 0;
        const bestWinStreak = Math.max(currentStats.bestWinStreak || 0, winStreak);

        const newHistory = [
          {
            id: `match-${Date.now()}`,
            opponentName,
            opponentClub,
            result,
            score,
            date: new Date().toLocaleDateString('pt-BR'),
            eloChange,
          },
          ...(currentStats.matchHistory || []),
        ].slice(0, 20);

        // Vitória alimenta a carreira nos dois modos, com teto semanal
        // (Arena não é caixa eletrônico nem farm de confiança).
        const sameRewardWeek = currentStats.rewardWeek === state.currentWeek && currentStats.rewardSeasonYear === state.seasonYear;
        const rewardsThisWeek = sameRewardWeek ? (currentStats.rewardsThisWeek || 0) : 0;
        const hasActiveCareerProfile = state.mode === 'manager' ? Boolean(state.managerProfile) : Boolean(state.playerProfile);
        const rawCareerReward = arenaCareerReward({
          result,
          mode: state.mode === 'manager' ? 'manager' : 'player',
          rewardsThisWeek,
          winStreak,
        });
        const careerReward = hasActiveCareerProfile
          ? rawCareerReward
          : { money: 0, morale: 0, boardConfidence: 0, fanApproval: 0, countedForCap: false };
        const reward = careerReward.money;
        if (result === 'win' && state.mode === 'player' && state.playerProfile) {
          set({
            playerProfile: {
              ...state.playerProfile,
              bankBalance: (state.playerProfile.bankBalance || 0) + reward,
              morale: Math.min(100, state.playerProfile.morale + careerReward.morale),
            },
          });
        }
        if (result === 'win' && state.mode === 'manager' && state.managerProfile) {
          const club = state.clubs[state.managerProfile.clubId];
          set({
            managerProfile: {
              ...state.managerProfile,
              boardConfidence: Math.min(100, (state.managerProfile.boardConfidence ?? 70) + careerReward.boardConfidence),
              fansConfidence: Math.min(100, (state.managerProfile.fansConfidence ?? 70) + careerReward.fanApproval),
              fanApproval: Math.min(100, (state.managerProfile.fanApproval ?? state.managerProfile.fansConfidence ?? 70) + careerReward.fanApproval),
            },
            clubs: club && reward > 0
              ? { ...state.clubs, [club.id]: { ...club, budget: club.budget + reward } }
              : state.clubs,
          });
        }

        // Desempenho→carreira: vitória paga da Arena também treina Drible
        // pelo pool semanal de treino (teto anti-farm compartilhado).
        const arenaTraining = arenaCareerTraining({
          result,
          mode: state.mode === 'manager' ? 'manager' : 'player',
          rewardsThisWeek,
          winStreak,
        });
        let trainingMessage = '';
        if (arenaTraining.trains) {
          const train = get().applyMinigameResult({ goalsScored: 0, ratingBonus: 0, trainingSkill: arenaTraining.trainingSkill });
          trainingMessage = train.message;
          if (arenaTraining.moraleExtra > 0) {
            const current = get().playerProfile;
            if (current) {
              set({ playerProfile: { ...current, morale: Math.min(100, current.morale + arenaTraining.moraleExtra) } });
              trainingMessage += ` Sequência de ${winStreak} vitórias: moral +${arenaTraining.moraleExtra}.`;
            }
          }
        }

        set({
          onlineStats: {
            elo: newElo,
            division,
            wins: currentStats.wins + (result === 'win' ? 1 : 0),
            losses: currentStats.losses + (result === 'loss' ? 1 : 0),
            draws: currentStats.draws + (result === 'draw' ? 1 : 0),
            rewardWeek: state.currentWeek,
            rewardSeasonYear: state.seasonYear,
            rewardsThisWeek: rewardsThisWeek + (careerReward.countedForCap ? 1 : 0),
            winStreak,
            bestWinStreak,
            matchHistory: newHistory,
          },
        });

        return { eloChange, newElo, reward, morale: careerReward.morale, boardConfidence: careerReward.boardConfidence, fanApproval: careerReward.fanApproval, trainingMessage };
      },

      syncCareerToLeaderboard: async () => {
        const state = get();
        const careerScore = calculateCareerScore(state);
        // Mesmo teto do servidor (CHECK/RPC): carreira legítima fica muito
        // abaixo. A trava de verdade é a RPC validar contra o save na
        // nuvem — ver docs/ranking-pro-servidor.md.
        const totalPoints = clampRankingPoints(careerScore.totalPoints);
        const username = state.mode === 'player'
          ? (state.playerProfile?.name || 'Craque do Brasil')
          : (state.managerProfile?.name || 'Professor Tático');
        const clubName = state.mode === 'player'
          ? (state.playerProfile?.clubId ? (state.clubs[state.playerProfile.clubId]?.name || 'Base Sub-20') : 'Base')
          : (state.managerProfile?.clubId ? (state.clubs[state.managerProfile.clubId]?.name || 'Clube') : 'Clube');

        const supabase = await getSupabase();
        if (supabase && !state.isGuest) {
          try {
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
              const serverPlan = await fetchServerPlan(supabase, user.id);
              const resolvedPlanTier = resolvePlanTier(state.planTier, serverPlan?.plan ?? null, serverPlan?.proExpiresAt ?? null);
              if (resolvedPlanTier !== state.planTier) set({ planTier: resolvedPlanTier });

              const entry = {
                username,
                mode: state.mode,
                trophiesCount: state.trophies.length,
                points: totalPoints,
                clubName,
                seasonYear: state.seasonYear,
              };
              let result = await submitLeaderboard(supabase, user.id, entry);
              if (!result.ok && result.needsCloudSave) {
                // RPC exige save na nuvem coerente: sincroniza a carreira
                // (que já tenta o ranking) e tenta uma vez mais.
                await get().syncWithSupabase();
                result = await submitLeaderboard(supabase, user.id, entry);
              }
              if (result.ok) {
                return {
                  success: true,
                  message: `Carreira sincronizada com sucesso no Ranking Global! ${totalPoints} pontos computados.`,
                  totalPoints,
                };
              }
            }
          } catch (e) {
            console.warn('Erro ao sincronizar com Supabase:', e);
          }
        }

        return {
          success: false,
          message: state.isGuest
            ? `Ranking na nuvem é só para conta logada — sua carreira segue salva neste aparelho (${totalPoints} pontos locais).`
            : `Ranking na nuvem indisponível agora — sua carreira segue salva neste aparelho (${totalPoints} pontos locais).`,
          totalPoints,
        };
      },

      fetchOnlineLeaderboard: async (modeFilter) => {
        const state = get();
        const selectedMode = modeFilter || state.mode;
        const supabase = await getSupabase();

        let realEntries: OnlineLeaderboardEntry[] = [];
        if (supabase) {
          try {
            const { data, error } = await supabase
              .from('leaderboard')
              .select('*')
              .eq('mode', selectedMode)
              .order('points', { ascending: false })
              .limit(30);

            if (!error && data && data.length > 0) {
              realEntries = data as OnlineLeaderboardEntry[];
            }
          } catch (err) {
            console.warn('Erro ao buscar leaderboard:', err);
          }
        }

        // Ranking com a comunidade de craques ativos
        const userCareerScore = calculateCareerScore(state);
        const currentUserName = selectedMode === 'player' 
          ? (state.playerProfile?.name || 'Seu Atleta') 
          : (state.managerProfile?.name || 'Seu Treinador');
        const currentClub = selectedMode === 'player'
          ? (state.playerProfile?.clubId ? (state.clubs[state.playerProfile.clubId]?.name || 'Clube') : 'Flamengo')
          : (state.managerProfile?.clubId ? (state.clubs[state.managerProfile.clubId]?.name || 'Palmeiras') : 'Palmeiras');

        // Sem gente inventada: ranking = entradas reais da nuvem + você.

        // Adiciona o usuário na lista
        const userEntry: OnlineLeaderboardEntry = {
          id: 'user-current',
          user_id: 'user-current',
          username: `${currentUserName} (Você)`,
          mode: selectedMode,
          trophies_count: clampRankingTrophies(state.trophies.length),
          points: clampRankingPoints(userCareerScore.totalPoints),
          club_name: currentClub,
          season_year: state.seasonYear,
          is_pro: state.planTier === 'pro',
          overall: selectedMode === 'player' ? (state.playerProfile?.overall || 65) : 75,
          updated_at: new Date().toISOString(),
        };

        const combined = selectedMode === state.mode ? [...realEntries, userEntry] : realEntries;
        const map = new Map<string, OnlineLeaderboardEntry>();
        for (const item of combined) {
          map.set(item.username, item);
        }
        return Array.from(map.values()).sort((a, b) => b.points - a.points);
      },

      applyCommunityPack: (packData) => {
        const state = get();
        const updatedClubs = { ...state.clubs };
        let count = 0;

        const hexOr = (v: unknown, fallback: string) =>
          typeof v === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(v) ? v : fallback;
        for (const [clubId, data] of Object.entries(packData)) {
          if (updatedClubs[clubId] && data && typeof data === 'object') {
            const current = updatedClubs[clubId];
            updatedClubs[clubId] = {
              ...current,
              name: typeof data.name === 'string' ? data.name.slice(0, 60) : current.name,
              shortName: typeof data.shortName === 'string' ? data.shortName.slice(0, 4).toUpperCase() : current.shortName,
              primaryColor: hexOr(data.primaryColor, current.primaryColor),
              secondaryColor: hexOr(data.secondaryColor, current.secondaryColor),
            };
            count++;
          }
        }

        set({ clubs: updatedClubs });
        return { updatedCount: count };
      },

      setManagerHighPressure: (active: boolean) => {
        const state = get();
        if (!state.managerProfile) return;
        set({
          managerProfile: {
            ...state.managerProfile,
            highPressure: active,
          },
        });
      },

      setManagerPhilosophy: (philosophy: ManagerTacticsPhilosophy) => {
        const state = get();
        if (!state.managerProfile) return;
        const currentClubId = state.managerProfile.clubId;
        const updatedClubs = { ...state.clubs };
        if (currentClubId && updatedClubs[currentClubId]) {
          const club = updatedClubs[currentClubId];
          updatedClubs[currentClubId] = {
            ...club,
            tactics: {
              ...(club.tactics || {}),
              philosophy,
            },
          };
        }
        set({
          clubs: updatedClubs,
          managerProfile: {
            ...state.managerProfile,
            philosophy,
          },
        });
      },

      autoSelectLineup: (clubId: string) => {
        const state = get();
        const club = state.clubs[clubId];
        if (!club || !club.roster || club.roster.length === 0) return;

        const formation = state.managerProfile?.formation || club.tactics?.formation || '4-3-3';
        const organizedRoster = organizeRosterForFormation(club.roster, formation);
        const selectedIds = organizedRoster.slice(0, 11).map((p) => p.id);

        const updatedClub = {
          ...club,
          roster: organizedRoster,
          lineup: selectedIds,
        };

        const currentReserves = (state.managerProfile?.selectedReservesIds || []).filter(id => !selectedIds.includes(id));

        set({
          clubs: {
            ...state.clubs,
            [clubId]: updatedClub,
          },
          managerProfile: state.managerProfile ? {
            ...state.managerProfile,
            selectedReservesIds: currentReserves,
          } : undefined,
        });
      },

      autoSelectReserves: (clubId: string) => {
        const state = get();
        const club = state.clubs[clubId];
        if (!club || !club.roster) return;

        const currentLineup = new Set(club.lineup || []);
        const available = club.roster.filter(p => !currentLineup.has(p.id) && !p.isInjured && !p.isSuspended)
          .sort((a, b) => b.overall - a.overall);

        const reserves: string[] = [];

        // Garante 1 Goleiro reserva
        const reserveGk = available.find(p => p.position === 'GOL');
        if (reserveGk) {
          reserves.push(reserveGk.id);
        }

        // Pega os 6 de linha de maior OVR
        for (const p of available) {
          if (reserves.length >= 7) break;
          if (!reserves.includes(p.id)) {
            reserves.push(p.id);
          }
        }

        set({
          managerProfile: state.managerProfile ? {
            ...state.managerProfile,
            selectedReservesIds: reserves,
          } : undefined,
        });
      },

      clearReservesSelection: (clubId: string) => {
        const state = get();
        if (!state.managerProfile) return;
        set({
          managerProfile: {
            ...state.managerProfile,
            selectedReservesIds: [],
          },
        });
      },

      toggleReservePlayer: (clubId: string, playerId: string) => {
        const state = get();
        if (!state.managerProfile) return;
        const club = state.clubs[clubId];
        if (club?.lineup?.includes(playerId)) return; // Não pode ser reserva se já é titular

        const current = state.managerProfile.selectedReservesIds || [];
        let updated: string[];

        if (current.includes(playerId)) {
          updated = current.filter(id => id !== playerId);
        } else {
          if (current.length >= 7) {
            return; // Banco cheio (máx 7)
          }
          updated = [...current, playerId];
        }

        set({
          managerProfile: {
            ...state.managerProfile,
            selectedReservesIds: updated,
          },
        });
      },

      promoteYouthPlayer: (clubId: string, playerId: string) => {
        const state = get();
        const club = state.clubs[clubId];
        if (!club) return { success: false, message: 'Clube não encontrado.' };

        const youthRoster = club.youthRoster || [];
        const playerToPromote = youthRoster.find(p => p.id === playerId);
        if (!playerToPromote) return { success: false, message: 'Atleta não encontrado na base.' };

        // Promove: adiciona ao elenco profissional com contrato profissional
        const promotedPlayer: Player = {
          ...playerToPromote,
          isYouth: false,
          contractWeeks: 48 * 3, // 3 anos de contrato
          wage: Math.max(3000, Math.round(playerToPromote.overall * 80)),
        };

        const updatedYouth = youthRoster.filter(p => p.id !== playerId);
        const updatedRoster = [...(club.roster || []), promotedPlayer];

        set(prev => ({
          clubs: {
            ...prev.clubs,
            [clubId]: {
              ...club,
              roster: updatedRoster,
              youthRoster: updatedYouth,
            },
          },
          newsFeed: [
            {
              id: `news_promoted_${Date.now()}`,
              week: prev.currentWeek,
              seasonYear: prev.seasonYear,
              headline: 'PROMESSA DA BASE! Joia sobe ao profissional',
              body: `O jovem ${promotedPlayer.name} (${promotedPlayer.position}, ${promotedPlayer.age} anos, OVR ${promotedPlayer.overall}) assinou contrato profissional de 3 anos com o ${club.name}!`,
              category: 'club',
            },
            ...(prev.newsFeed || []),
          ],
        }));

        return { success: true, message: `${promotedPlayer.name} promovido com sucesso ao elenco profissional!` };
      },

      demoteToYouthRoster: (clubId: string, playerId: string) => {
        const state = get();
        const club = state.clubs[clubId];
        if (!club) return { success: false, message: 'Clube não encontrado.' };

        const playerToDemote = (club.roster || []).find(p => p.id === playerId);
        if (!playerToDemote) return { success: false, message: 'Atleta não encontrado no elenco.' };
        if (playerToDemote.age > 20) {
          return { success: false, message: 'Apenas atletas de até 20 anos podem jogar na categoria de base Sub-20.' };
        }

        const demotedPlayer: Player = {
          ...playerToDemote,
          isYouth: true,
          wage: 1500,
        };

        const updatedRoster = (club.roster || []).filter(p => p.id !== playerId);
        const updatedLineup = (club.lineup || []).filter(id => id !== playerId);
        const updatedReserves = (state.managerProfile?.selectedReservesIds || []).filter(id => id !== playerId);
        const updatedYouth = [...(club.youthRoster || []), demotedPlayer];

        set(prev => ({
          clubs: {
            ...prev.clubs,
            [clubId]: {
              ...club,
              roster: updatedRoster,
              lineup: updatedLineup,
              youthRoster: updatedYouth,
            },
          },
          managerProfile: prev.managerProfile ? {
            ...prev.managerProfile,
            selectedReservesIds: updatedReserves,
          } : undefined,
        }));

        return { success: true, message: `${demotedPlayer.name} foi realocado na categoria de base Sub-20 para rodagem.` };
      },

      scoutNewYouthTalent: (clubId: string) => {
        const state = get();
        const club = state.clubs[clubId];
        if (!club) return { success: false, message: 'Clube não encontrado.' };

        const currentBudget = club.transferBudget ?? club.budget;
        const cost = 100000;
        if (currentBudget < cost) {
          return { success: false, message: `Orçamento insuficiente. É necessário R$ 100 mil para a missão de olheiros da base.` };
        }

        const positions: Position[] = ['GOL', 'ZAG', 'LE', 'LD', 'VOL', 'MEI', 'PE', 'PD', 'ATA'];
        const chosenPos = positions[Math.floor(Math.random() * positions.length)];
        const firstNames = ['Cauã', 'Matheuzinho', 'Enzo', 'Pedrinho', 'Kauê', 'Rodriguinho', 'Luanzinho', 'Vitor Hugo', 'Gabrielzinho', 'Bernardo'];
        const lastNames = ['Ferreira', 'Nascimento', 'Santana', 'Teixeira', 'Albuquerque', 'Moraes', 'Duarte', 'Magalhães', 'Barreto'];
        
        const randomFirst = firstNames[Math.floor(Math.random() * firstNames.length)];
        const randomLast = lastNames[Math.floor(Math.random() * lastNames.length)];
        const age = Math.random() > 0.5 ? 16 : 17;
        const potential = Math.floor(Math.random() * 11) + 84; // 84 a 94
        const overall = Math.floor(Math.random() * 8) + 58;    // 58 a 65

        const newTalent: Player = {
          id: `youth_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
          name: `${randomFirst} ${randomLast}`,
          age,
          position: chosenPos,
          overall,
          potential,
          energy: 100,
          morale: 85,
          contractWeeks: 48 * 2,
          wage: 1500,
          marketValue: 800000,
          isYouth: true,
          attributes: {
            pace: overall + 2,
            shooting: overall,
            passing: overall + 1,
            dribbling: overall + 3,
            defending: chosenPos === 'ZAG' || chosenPos === 'VOL' ? overall + 5 : overall - 10,
            physical: overall,
            heading: 65,
            positioning: 66,
            tackling: 64,
            crossing: 65,
            elasticity: 70,
            playmaker: 65,
            finishing: overall,
            attacking: overall + 2,
            jumping: 68,
          },
        };

        const updatedYouth = [...(club.youthRoster || []), newTalent];

        set(prev => ({
          clubs: {
            ...prev.clubs,
            [clubId]: {
              ...club,
              budget: club.budget - cost,
              transferBudget: (club.transferBudget ?? club.budget) - cost,
              youthRoster: updatedYouth,
            },
          },
          newsFeed: [
            {
              id: `news_scout_${Date.now()}`,
              week: prev.currentWeek,
              seasonYear: prev.seasonYear,
              headline: 'NOVA JOIA DESCOBERTA! Olheiros encontram promessa para a base',
              body: `O departamento de captação do ${club.name} integrou ${newTalent.name} (${newTalent.position}, ${newTalent.age} anos) com potencial estimado de ${newTalent.potential} ⭐!`,
              category: 'club',
            },
            ...(prev.newsFeed || []),
          ],
        }));

        return { success: true, message: `Nova promessa captada: ${newTalent.name} (${newTalent.position}, Potencial ${newTalent.potential} ⭐)!` };
      },

      setStadiumTicketPrice: (clubId: string, price: number) => {
        const state = get();
        if (!state.managerProfile) return;
        const currentStadium = state.managerProfile.stadiumUpgrades || {
          comfortLevel: 1,
          vipLevel: 1,
          marketingLevel: 1,
          ticketPrice: 50,
        };

        set({
          managerProfile: {
            ...state.managerProfile,
            stadiumUpgrades: {
              ...currentStadium,
              ticketPrice: price,
            },
          },
        });
      },

      setPlayerIndividualTrainingFocus: (playerId: string, skill: string) => {
        const state = get();
        if (!state.managerProfile) return;
        const currentFocus = state.managerProfile.trainingUpgrades?.playerFocus || {};
        set({
          managerProfile: {
            ...state.managerProfile,
            trainingUpgrades: {
              ctLevel: state.managerProfile.trainingUpgrades?.ctLevel || 1,
              medicalLevel: state.managerProfile.trainingUpgrades?.medicalLevel || 1,
              playerFocus: {
                ...currentFocus,
                [playerId]: skill,
              },
            },
          },
        });
      },

      upgradeClubFacility: (facility: 'comfort' | 'vip' | 'marketing' | 'ct' | 'medical') => {
        const state = get();
        if (state.mode !== 'manager' || !state.managerProfile) {
          return { success: false, message: 'Disponível apenas no Modo Treinador.' };
        }
        const clubId = state.managerProfile?.clubId || state.playerProfile?.clubId || '';
        const club = state.clubs[clubId];
        if (!club) return { success: false, message: 'Clube não encontrado.' };

        const stadium = state.managerProfile?.stadiumUpgrades || {
          comfortLevel: 1,
          vipLevel: 1,
          marketingLevel: 1,
          ticketPrice: 50,
        };

        const training = state.managerProfile?.trainingUpgrades || {
          ctLevel: 1,
          medicalLevel: 1,
          playerFocus: {},
        };

        let cost = 0;
        let currentLevel = 1;
        let facilityName = '';

        switch (facility) {
          case 'comfort':
            currentLevel = stadium.comfortLevel;
            cost = (currentLevel + 1) * 4_000_000;
            facilityName = 'Conforto e Setores';
            break;
          case 'vip':
            currentLevel = stadium.vipLevel;
            cost = (currentLevel + 1) * 5_000_000;
            facilityName = 'Camarotes VIP';
            break;
          case 'marketing':
            currentLevel = stadium.marketingLevel;
            cost = (currentLevel + 1) * 4_000_000;
            facilityName = 'Marketing e Patrocínio';
            break;
          case 'ct':
            currentLevel = training.ctLevel;
            cost = (currentLevel + 1) * 6_000_000;
            facilityName = 'Centro de Treinamento';
            break;
          case 'medical':
            currentLevel = training.medicalLevel;
            cost = (currentLevel + 1) * 4_500_000;
            facilityName = 'Departamento Médico';
            break;
        }

        if (currentLevel >= 5) {
          return { success: false, message: `${facilityName} já atingiu o nível máximo (Nível 5)!` };
        }

        if ((club.budget || 0) < cost) {
          const formatCost = (cost / 1_000_000).toFixed(1);
          return { success: false, message: `Orçamento insuficiente! Necessário R$ ${formatCost} mi.` };
        }

        const newClubBudget = (club.budget || 0) - cost;
        const updatedClubs = {
          ...state.clubs,
          [clubId]: {
            ...club,
            budget: newClubBudget,
          },
        };

        const updatedStadium = { ...stadium };
        const updatedTraining = { ...training };

        if (facility === 'comfort') updatedStadium.comfortLevel = currentLevel + 1;
        if (facility === 'vip') updatedStadium.vipLevel = currentLevel + 1;
        if (facility === 'marketing') updatedStadium.marketingLevel = currentLevel + 1;
        if (facility === 'ct') updatedTraining.ctLevel = currentLevel + 1;
        if (facility === 'medical') updatedTraining.medicalLevel = currentLevel + 1;

        set({
          clubs: updatedClubs,
          managerProfile: state.managerProfile ? {
            ...state.managerProfile,
            stadiumUpgrades: updatedStadium,
            trainingUpgrades: updatedTraining,
          } : undefined,
        });

        return {
          success: true,
          message: `${facilityName} aprimorado para o Nível ${currentLevel + 1} por R$ ${(cost / 1_000_000).toFixed(1)} mi!`,
        };
      },

      // ==============================================================================
      // EQUIPAMENTOS OFICIAIS (CHUTEIRAS COM ATRIBUTOS & BOLAS COM FÍSICA)
      // ==============================================================================
      buyBoot: (bootId: string) => {
        const state = get();
        const boot = getBootById(bootId);
        if (!boot) return { success: false, message: 'Chuteira não encontrada no catálogo oficial!' };

        if (!state.playerProfile) {
          return { success: false, message: 'Disponível apenas no Modo Jogador!' };
        }

        const owned = state.playerProfile.ownedBootIds || ['classic_black'];
        if (owned.includes(bootId)) {
          return { success: false, message: 'Você já possui essa chuteira no seu armário!' };
        }

        const currentBalance = state.playerProfile.bankBalance ?? state.playerProfile.money ?? 0;
        if (currentBalance < boot.price) {
          return {
            success: false,
            message: `Saldo insuficiente! Você tem R$ ${currentBalance.toLocaleString('pt-BR')} e a chuteira custa R$ ${boot.price.toLocaleString('pt-BR')}.`,
          };
        }

        const newOwned = [...owned, bootId];
        const newMoney = currentBalance - boot.price;

        set({
          playerProfile: {
            ...state.playerProfile,
            bankBalance: newMoney,
            money: newMoney,
            ownedBootIds: newOwned,
            equippedBootId: bootId,
          },
        });

        return {
          success: true,
          message: `Chuteira "${boot.name}" comprada e equipada com sucesso! Bônus de atributos ativados.`,
        };
      },

      equipBoot: (bootId: string) => {
        const state = get();
        if (!state.playerProfile) return;
        const owned = state.playerProfile.ownedBootIds || ['classic_black'];
        if (!owned.includes(bootId)) return;

        set({
          playerProfile: {
            ...state.playerProfile,
            equippedBootId: bootId,
          },
        });
      },

      buyBall: (ballId: string) => {
        const state = get();
        const ball = getBallById(ballId);
        if (!ball) return { success: false, message: 'Bola não encontrada no catálogo oficial!' };

        const currentOwned = state.ownedBallIds || ['classic_capotao'];
        if (currentOwned.includes(ballId)) {
          return { success: false, message: 'Você já possui esta bola oficial em sua coleção!' };
        }

        if (state.mode === 'player') {
          if (!state.playerProfile) return { success: false, message: 'Perfil não encontrado!' };
          const currentBalance = state.playerProfile.bankBalance ?? state.playerProfile.money ?? 0;
          if (currentBalance < ball.price) {
            return {
              success: false,
              message: `Saldo insuficiente! Necessário R$ ${ball.price.toLocaleString('pt-BR')}.`,
            };
          }

          const newMoney = currentBalance - ball.price;
          const newOwned = [...currentOwned, ballId];

          set({
            equippedBallId: ballId,
            ownedBallIds: newOwned,
            playerProfile: {
              ...state.playerProfile,
              bankBalance: newMoney,
              money: newMoney,
              equippedBallId: ballId,
              ownedBallIds: newOwned,
            },
          });
        } else {
          if (!state.managerProfile) return { success: false, message: 'Perfil não encontrado!' };
          const club = state.clubs[state.managerProfile.clubId];
          if (!club) return { success: false, message: 'Clube não encontrado!' };

          if ((club.budget || 0) < ball.price) {
            return {
              success: false,
              message: `Orçamento do clube insuficiente! Necessário R$ ${ball.price.toLocaleString('pt-BR')}.`,
            };
          }

          const newBudget = (club.budget || 0) - ball.price;
          const newOwned = [...currentOwned, ballId];

          set({
            equippedBallId: ballId,
            ownedBallIds: newOwned,
            clubs: {
              ...state.clubs,
              [club.id]: {
                ...club,
                budget: newBudget,
              },
            },
            managerProfile: {
              ...state.managerProfile,
              equippedBallId: ballId,
              ownedBallIds: newOwned,
            },
          });
        }

        return {
          success: true,
          message: `Bola "${ball.name}" adquirida e definida como bola oficial de partida!`,
        };
      },

      equipBall: (ballId: string) => {
        const state = get();
        const currentOwned = state.ownedBallIds || ['classic_capotao'];
        if (!currentOwned.includes(ballId)) return;

        set({
          equippedBallId: ballId,
          playerProfile: state.playerProfile ? {
            ...state.playerProfile,
            equippedBallId: ballId,
          } : undefined,
          managerProfile: state.managerProfile ? {
            ...state.managerProfile,
            equippedBallId: ballId,
          } : undefined,
        });
      },

      // ==============================================================================
      // DILEMAS, COLETIVAS DE IMPRENSA & RELACIONAMENTOS
      // ==============================================================================
      answerDilemma: (dilemmaId: string, optionId: string) => {
        const state = get();
        const dilemma = DILEMMAS_DATABASE.find((d) => d.id === dilemmaId);
        if (!dilemma) return;
        const option = dilemma.options.find((o) => o.id === optionId);
        if (!option) return;

        const partialUpdates = applyDilemmaResolution(state, dilemma, option);
        const newHistory = [
          ...(state.dilemmaHistory || []),
          {
            dilemmaId,
            optionId,
            answeredAtWeek: state.currentWeek,
            seasonYear: state.seasonYear,
          },
        ].slice(-40);

        set({
          ...partialUpdates,
          careerStory: storyFromLegacy({ ...state, ...partialUpdates }),
          pendingDilemma: null,
          dilemmaHistory: newHistory,
        });
      },

      dismissDilemma: () => {
        set({ pendingDilemma: null });
      },

      triggerDilemmaCheck: (context?: DilemmaEvaluationContext) => {
        const state = get();
        if (state.pendingDilemma) return;
        const candidate = evaluateDilemmaTrigger(state, context);
        if (candidate) {
          set({ pendingDilemma: candidate });
        }
      },

      holdLockerRoomMeeting: () => {
        const state = get();
        if (state.mode !== 'manager' || !state.managerProfile) {
          return { success: false, message: 'Disponível apenas no Modo Treinador!' };
        }

        const lastWeek = state.managerProfile.lastLockerRoomMeetingWeek || 0;
        const currentWeek = state.currentWeek;
        if (lastWeek > 0 && lastWeek <= currentWeek && currentWeek - lastWeek < 4) {
          const weeksLeft = 4 - (currentWeek - lastWeek);
          return {
            success: false,
            message: `Você realizou uma reunião recentemente. Aguarde mais ${weeksLeft} semana(s) para uma nova conversa séria de vestiário.`,
          };
        }

        const currentMorale = state.managerProfile.squadMorale ?? 65;
        const newMorale = Math.min(100, currentMorale + 15);

        set({
          managerProfile: {
            ...state.managerProfile,
            squadMorale: newMorale,
            lastLockerRoomMeetingWeek: currentWeek,
          },
        });

        return {
          success: true,
          message: `Reunião de vestiário realizada com sucesso! Você motivou o grupo e a moral do elenco subiu para ${newMorale} (+15 pts).`,
        };
      },

      setTrainingSecondaryPosition: (position: Position | null) => {
        const state = get();
        if (state.mode !== 'player' || !state.playerProfile) {
          return { success: false, message: 'Disponível apenas no Modo Jogador.' };
        }
        if (!position) {
          set({
            playerProfile: {
              ...state.playerProfile,
              trainingPosition: undefined,
            },
          });
          return { success: true, message: 'Treinamento de posição secundária cancelado.' };
        }
        if (state.playerProfile.position === position) {
          return { success: false, message: 'Esta já é a sua posição natural de origem!' };
        }
        if (state.playerProfile.secondaryPositions?.includes(position)) {
          return { success: false, message: 'Você já domina esta posição perfeitamente (100% adaptado)!' };
        }
        set({
          playerProfile: {
            ...state.playerProfile,
            trainingPosition: position,
          },
        });
        return { success: true, message: `Treinamento intensivo para a posição ${position} iniciado! A cada semana você ganhará adaptabilidade.` };
      },

      switchMainPosition: (position: Position) => {
        const state = get();
        if (state.mode !== 'player' || !state.playerProfile) {
          return { success: false, message: 'Disponível apenas no Modo Jogador.' };
        }
        const { profile, cost } = applyPositionSwitch(state.playerProfile, position);
        if (!cost.allowed) {
          return { success: false, message: cost.reason || 'Troca não permitida.' };
        }
        set({ playerProfile: profile });
        return {
          success: true,
          message: cost.adaptationWeeks > 0
            ? `Nova posição principal: ${packFor(position).label}. ${cost.label}. Treino ajustado pro foco recomendado do pacote.`
            : `Nova posição principal: ${packFor(position).label}. Troca livre, sem penalidade.`,
        };
      },

      setOusadiaBar: (value) => {
        const player = get().playerProfile;
        if (!player) return;
        const next = normalizeOusadia(value);
        if (normalizeOusadia(player.ousadiaBar) === next) return;
        set({ playerProfile: { ...player, ousadiaBar: next } });
      },

      recordMomentRecord: ({ kind, success, goal, distanceM, speedKmh, impactX, impactY, chain }) => {
        const state = get();
        const player = state.playerProfile;
        if (!player) return;
        const prev = player.momentRecords || {
          longestGoalM: 0, longestPassM: 0, hardestShotKmh: 0,
          bestDribbleChain: 0, distanceGoals: 0,
          shotHeatmap: [0, 0, 0, 0, 0, 0], passHeatmap: [0, 0, 0, 0, 0, 0],
        };
        // Zona do mapa de calor: 3 colunas (esq/centro/dir) x 2 linhas (baixo/alto)
        const col = impactX < -1.2 ? 0 : impactX > 1.2 ? 2 : 1;
        const row = impactY > 1.2 ? 0 : 1;
        const zone = row * 3 + col;
        const shotHeatmap = [...prev.shotHeatmap];
        const passHeatmap = [...prev.passHeatmap];
        if (kind === 'shot') shotHeatmap[zone] = (shotHeatmap[zone] || 0) + 1;
        else passHeatmap[zone] = (passHeatmap[zone] || 0) + 1;
        set({
          playerProfile: {
            ...player,
            momentRecords: {
              longestGoalM: goal ? Math.max(prev.longestGoalM, Math.round(distanceM)) : prev.longestGoalM,
              longestPassM: kind === 'pass' && success ? Math.max(prev.longestPassM, Math.round(distanceM)) : prev.longestPassM,
              hardestShotKmh: kind === 'shot' ? Math.max(prev.hardestShotKmh, Math.round(speedKmh)) : prev.hardestShotKmh,
              bestDribbleChain: Math.max(prev.bestDribbleChain, chain || 0, player.freestyle?.bestChain || 0),
              distanceGoals: prev.distanceGoals + (goal && distanceM >= 25 ? 1 : 0),
              shotHeatmap,
              passHeatmap,
            },
          },
        });
      },

      claimTieredAchievementReward: (achievementId: string) => {
        const state = get();
        const achs = state.tieredAchievements || INITIAL_TIERED_ACHIEVEMENTS;
        const target = achs.find((a) => a.id === achievementId);
        if (!target) return { success: false, message: 'Conquista não encontrada.' };
        if (!target.unlocked) return { success: false, message: 'Conquista ainda não foi desbloqueada!' };
        if (target.claimed) return { success: false, message: 'Recompensa já resgatada anteriormente!' };

        const updatedAchs = achs.map((a) => a.id === achievementId ? { ...a, claimed: true } : a);

        let updatedPlayer = state.playerProfile;
        let updatedOnlineStats = state.onlineStats;

        let updatedClubs = state.clubs;
        if (target.rewardType === 'money' && state.mode === 'player' && updatedPlayer) {
          updatedPlayer = {
            ...updatedPlayer,
            bankBalance: updatedPlayer.bankBalance + target.rewardValue,
          };
        } else if (target.rewardType === 'money' && state.mode === 'manager' && state.managerProfile && state.clubs[state.managerProfile.clubId]) {
          const mgrClub = state.clubs[state.managerProfile.clubId];
          updatedClubs = {
            ...state.clubs,
            [mgrClub.id]: { ...mgrClub, budget: (mgrClub.budget || 0) + target.rewardValue, transferBudget: (mgrClub.transferBudget ?? mgrClub.budget ?? 0) + target.rewardValue },
          };
        } else if (target.rewardType === 'points' && updatedOnlineStats) {
          updatedOnlineStats = {
            ...updatedOnlineStats,
            elo: updatedOnlineStats.elo + target.rewardValue,
          };
        }

        set({
          tieredAchievements: updatedAchs,
          playerProfile: updatedPlayer,
          clubs: updatedClubs,
          onlineStats: updatedOnlineStats,
        });

        return { success: true, message: `Recompensa de "${target.rewardLabel}" resgatada com sucesso!` };
      },

      equipLegendCard: (cardId) => {
        const state = get();
        if (!cardId) {
          set({ equippedLegendCardId: undefined });
          return { success: true, message: 'Carta de lenda desequipada.' };
        }
        const card = getLegendCard(cardId);
        if (!card) return { success: false, message: 'Carta não encontrada.' };
        if (!(state.unlockedLegendCardIds || []).includes(cardId)) {
          return { success: false, message: `Carta bloqueada: desbloqueia jogando com ${card.legacyPointsRequired} pontos de legado (sem compra).` };
        }
        set({ equippedLegendCardId: cardId });
        const eff = effectiveTrainingBonus(card, state.mode === 'player' ? state.playerProfile?.position : undefined);
        return { success: true, message: `${card.name} (${card.rating}) equipada: +${Math.round(eff * 100)}% de treino semanal${eff < card.trainingBonus ? ' (metade: fora da tua posição)' : ''}.` };
      },
    }),
    {
      name: SAVE_STORAGE_KEY,
      version: SAVE_VERSION,
      migrate: migratePersistedState,
      // Só dados da carreira vão para o disco: actions e flags de modal
      // aberto ficam de fora (antes as flags vazavam para o save).
      partialize: (state) => stripTransientState(state as unknown as Record<string, unknown>) as Partial<GameStore>,
      storage: compressedStorage,
    }
  )
);
