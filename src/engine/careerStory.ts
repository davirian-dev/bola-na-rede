// ==============================================================================
// BOLA NA REDE: CARREIRA - HISTÓRIA DA CARREIRA (src/engine/careerStory.ts)
// Onda C: cartão de objetivo antes de jogo importante, capítulos nomeados,
// entrevista/coletiva com trade-off (textos originais BR), medidores de
// relação elenco/técnico/torcida/diretoria com efeito no gameplay, escada
// base→D→C→B→A→Europa/seleção e detecção de pausa da simulação até a
// próxima decisão. Lógica pura e testável; nada aqui simula partida.
// ==============================================================================

import {
  CareerChapterUnlock,
  CareerStoryState,
  DecisionPause,
  Division,
  Fixture,
  GameState,
  ImportantMatchReason,
  InterviewEvent,
  ManagerCareerProfile,
  MatchObjective,
  MatchObjectiveCard,
  MatchObjectiveResult,
  PlayerCareerProfile,
  RelationshipDelta,
  RelationshipKey,
  RelationshipMeters,
} from '@/types/game';
import { packFor } from '@/engine/positionPacks';

export const clampMeter = (v: number) => Math.max(0, Math.min(100, Math.round(v)));

export const RELATIONSHIP_LABELS: Record<RelationshipKey, string> = {
  elenco: 'Elenco',
  tecnico: 'Técnico',
  torcida: 'Torcida',
  diretoria: 'Diretoria',
};

/** Efeito legível de cada medidor (mostrado na UI, aplicado no motor). */
export const RELATIONSHIP_EFFECTS: Record<RelationshipKey, string> = {
  elenco: 'Entrosamento em campo: elenco fechado rende mais junto.',
  tecnico: 'Confiança p/ escalar: pesa na disputa por titularidade.',
  torcida: 'Moral e casa cheia: empurra em jogo grande e na bilheteria.',
  diretoria: 'Paciência e investimento: protege o cargo e abre portas.',
};

// ---------------------------------------------------------------------------
// Relações: fonte única (careerStory) sincronizada com os campos legados
// que dilemas/coletivas/diretoria já usam — nenhum sistema fica órfão.
// ---------------------------------------------------------------------------

export function deriveRelationships(state: GameState): RelationshipMeters {
  if (state.careerStory?.relationships) {
    const r = state.careerStory.relationships;
    return {
      elenco: clampMeter(r.elenco ?? 65),
      tecnico: clampMeter(r.tecnico ?? 60),
      torcida: clampMeter(r.torcida ?? 60),
      diretoria: clampMeter(r.diretoria ?? 60),
    };
  }
  if (state.mode === 'manager' && state.managerProfile) {
    const m = state.managerProfile;
    return {
      elenco: clampMeter(m.squadMorale ?? m.entrosamento ?? 65),
      // No treinador, "técnico" é a comissão técnica (familiaridade tática).
      tecnico: clampMeter(m.tacticalFamiliarity ?? 60),
      torcida: clampMeter(m.fanApproval ?? m.fansConfidence ?? 70),
      diretoria: clampMeter(m.boardTrust ?? m.boardConfidence ?? 65),
    };
  }
  const p = state.playerProfile;
  return {
    elenco: clampMeter(p?.squadChemistry ?? 65),
    tecnico: clampMeter(p?.coachTrust ?? p?.relationshipManager ?? 65),
    torcida: clampMeter(p?.fanApproval ?? p?.relationshipFans ?? 60),
    diretoria: clampMeter(p?.boardRelationship ?? 60),
  };
}

export function emptyCareerStory(state: GameState): CareerStoryState {
  return {
    relationships: deriveRelationships({ ...state, careerStory: undefined }),
    chaptersUnlocked: [],
    objectiveHistory: [],
    objectiveStars: 0,
    interviewHistory: [],
  };
}

export function ensureCareerStory(state: GameState): CareerStoryState {
  const base = state.careerStory;
  if (!base) return emptyCareerStory(state);
  return {
    relationships: deriveRelationships(state),
    lastRelationshipChange: base.lastRelationshipChange,
    chaptersUnlocked: Array.isArray(base.chaptersUnlocked) ? base.chaptersUnlocked : [],
    objectiveHistory: Array.isArray(base.objectiveHistory) ? base.objectiveHistory : [],
    objectiveStars: typeof base.objectiveStars === 'number' ? base.objectiveStars : 0,
    pendingInterview: base.pendingInterview,
    interviewHistory: Array.isArray(base.interviewHistory) ? base.interviewHistory : [],
    lastDecisionPause: base.lastDecisionPause,
  };
}

/**
 * Recalcula os medidores a partir dos campos legados (depois que dilema ou
 * coletiva antiga mexeram neles), preservando o resto da história.
 */
export function storyFromLegacy(state: GameState): CareerStoryState {
  const story = ensureCareerStory(state);
  return {
    ...story,
    relationships: deriveRelationships({ ...state, careerStory: undefined }),
  };
}

/** Espelha os medidores nos campos legados dos perfis. */
export function syncProfilesWithRelationships(
  state: GameState,
  meters: RelationshipMeters,
): { playerProfile?: PlayerCareerProfile; managerProfile?: ManagerCareerProfile } {
  let playerProfile = state.playerProfile;
  let managerProfile = state.managerProfile;
  if (state.mode === 'player' && playerProfile) {
    playerProfile = {
      ...playerProfile,
      squadChemistry: meters.elenco,
      coachTrust: meters.tecnico,
      relationshipManager: meters.tecnico,
      fanApproval: meters.torcida,
      relationshipFans: meters.torcida,
      boardRelationship: meters.diretoria,
      isBenched: meters.tecnico < 35 ? true : playerProfile.isBenched && meters.tecnico < 45,
    };
  }
  if (state.mode === 'manager' && managerProfile) {
    managerProfile = {
      ...managerProfile,
      squadMorale: meters.elenco,
      // Entrosamento tático segue sistema próprio; não sobrescrever.
      tacticalFamiliarity: meters.tecnico,
      fanApproval: meters.torcida,
      fansConfidence: meters.torcida,
      boardTrust: meters.diretoria,
      boardConfidence: meters.diretoria,
    };
  }
  return { playerProfile, managerProfile };
}

/**
 * Aplica um delta de relação (entrevista, objetivo, resultado da rodada)
 * e devolve story + perfis sincronizados. Delta zero não gera registro.
 */
export function applyRelationshipDelta(
  state: GameState,
  delta: RelationshipDelta,
  reason: string,
): {
  careerStory: CareerStoryState;
  playerProfile?: PlayerCareerProfile;
  managerProfile?: ManagerCareerProfile;
} {
  const story = ensureCareerStory(state);
  const current = story.relationships;
  const next: RelationshipMeters = { ...current };
  const applied: RelationshipDelta = {};
  (Object.keys(delta) as RelationshipKey[]).forEach((key) => {
    const d = delta[key] || 0;
    if (!d) return;
    next[key] = clampMeter(current[key] + d);
    if (next[key] !== current[key]) applied[key] = next[key] - current[key];
  });
  const careerStory: CareerStoryState = {
    ...story,
    relationships: next,
    lastRelationshipChange: Object.keys(applied).length
      ? { delta: applied, reason, week: state.currentWeek, seasonYear: state.seasonYear }
      : story.lastRelationshipChange,
  };
  return { careerStory, ...syncProfilesWithRelationships(state, next) };
}

/**
 * Efeitos de gameplay dos medidores (pequenos, somados aos sistemas que já
 * existem — titularidade, moral/energia, força do time, paciência).
 */
export function relationshipGameplayEffects(meters: RelationshipMeters) {
  return {
    /** Disputa por titularidade por semana (jogador). */
    contentionPerWeek: Math.round(((meters.tecnico - 60) + (meters.elenco - 65) * 0.6) / 12),
    /** Moral semanal do atleta/treinador. */
    moralePerWeek: Math.round((meters.torcida - 60) / 20),
    /** Recuperação extra de energia (ambiente leve × clima pesado). */
    energyRecovery: Math.round((meters.elenco - 65) / 15),
    /** Bônus de força efetiva do time em OVR (teto ±1,2). */
    teamStrengthBonus: Number(
      Math.max(-1.2, Math.min(1.2, ((meters.elenco - 65) + (meters.torcida - 60) * 0.5) * 0.02)).toFixed(2),
    ),
    /** Quanto a diretoria segura a onda (semanas extras de paciência). */
    boardPatienceWeeks: meters.diretoria >= 75 ? 2 : meters.diretoria >= 55 ? 1 : 0,
  };
}

/** Variação semanal das relações pelo resultado (com o porquê p/ UI). */
export function weeklyRelationshipDelta(params: {
  won: boolean;
  drew: boolean;
  isDerby: boolean;
  rating?: number;
  goals?: number;
  assists?: number;
  mode: 'player' | 'manager';
}): { delta: RelationshipDelta; reason: string } {
  const { won, drew, isDerby, rating, goals = 0, assists = 0, mode } = params;
  const delta: RelationshipDelta = {};
  const derbyBoost = isDerby ? 2 : 0;
  if (won) {
    delta.torcida = 3 + derbyBoost;
    delta.diretoria = 2;
    delta.elenco = 2;
    delta.tecnico = 1;
  } else if (drew) {
    delta.torcida = isDerby ? -1 : 0;
    delta.elenco = 1;
  } else {
    delta.torcida = -3 - derbyBoost;
    delta.diretoria = -2;
    delta.elenco = -1;
    delta.tecnico = -1;
  }
  if (mode === 'player' && rating !== undefined) {
    if (rating >= 7.5) { delta.tecnico = (delta.tecnico || 0) + 2; delta.torcida = (delta.torcida || 0) + 1; }
    else if (rating < 6) { delta.tecnico = (delta.tecnico || 0) - 2; }
    // Coletivo × egoísmo: assistência aproxima o elenco.
    if (assists > 0) delta.elenco = (delta.elenco || 0) + 2;
    if (goals >= 2) delta.torcida = (delta.torcida || 0) + 2;
  }
  const reason = won
    ? isDerby ? 'Vitória em clássico' : 'Vitória na rodada'
    : drew ? 'Empate na rodada' : isDerby ? 'Derrota em clássico' : 'Derrota na rodada';
  return { delta, reason };
}

// ---------------------------------------------------------------------------
// Jogo importante + cartão de objetivo
// ---------------------------------------------------------------------------

export function userClubIdOf(state: GameState): string | undefined {
  return state.mode === 'player' ? state.playerProfile?.clubId : state.managerProfile?.clubId;
}

export function nextUserFixture(state: GameState): Fixture | undefined {
  const clubId = userClubIdOf(state);
  if (!clubId) return undefined;
  const isYouth = state.mode === 'player' && Boolean(state.playerProfile?.isYouthTeam);
  const mine = (state.allFixtures || []).filter((f) =>
    (f.homeClubId === clubId || f.awayClubId === clubId)
    && (isYouth ? f.isYouth || f.competition === 'sub_20' : !f.isYouth && f.competition !== 'sub_20'));
  return mine.find((f) => f.week === state.currentWeek && !f.isPlayed)
    || mine.filter((f) => !f.isPlayed && f.week >= state.currentWeek).sort((a, b) => a.week - b.week)[0];
}

const KNOCKOUT_STAGES = ['16avos', 'oitavas', 'quartas', 'semi', 'final'];

export function classifyImportantMatch(
  state: GameState,
  fixture: Fixture | undefined,
): { reason: ImportantMatchReason; label: string } | null {
  if (!fixture || fixture.isPlayed) return null;
  const clubId = userClubIdOf(state);
  const myClub = clubId ? state.clubs[clubId] : undefined;
  const oppId = fixture.homeClubId === clubId ? fixture.awayClubId : fixture.homeClubId;
  const stage = (fixture.stage || '').toLowerCase();

  if (fixture.competition === 'selecoes') return { reason: 'selecao', label: 'Jogo de seleção' };
  if (stage.includes('final')) return { reason: 'final', label: 'Final' };
  if (stage.includes('semi')) return { reason: 'semi', label: 'Semifinal' };
  if (myClub?.rivalClubIds?.includes(oppId)) return { reason: 'classico', label: 'Clássico' };
  if (KNOCKOUT_STAGES.some((s) => stage.includes(s))) return { reason: 'mata_mata', label: 'Mata-mata' };
  if (fixture.competition === 'copa_brasil') return { reason: 'copa', label: 'Copa do Brasil' };
  if (fixture.competition === 'champions_league' || fixture.competition === 'libertadores') {
    return { reason: 'continental', label: 'Noite continental' };
  }
  const matches = state.mode === 'player'
    ? state.playerProfile?.stats.matchesPlayed ?? 0
    : state.managerProfile?.stats.matchesPlayed ?? 0;
  // Semana 2 não é estreia mesmo se o contador do perfil não andou (base):
  // jogo já disputado do clube nesta temporada encerra a estreia.
  const alreadyPlayed = (state.allFixtures || []).some((f) =>
    f.isPlayed && f.week < fixture.week
    && (f.homeClubId === clubId || f.awayClubId === clubId));
  if (matches === 0 && !alreadyPlayed) return { reason: 'estreia', label: 'Estreia' };
  if (fixture.week >= 44) return { reason: 'reta_final', label: 'Reta final da temporada' };
  return null;
}

function hashCode(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** Cartão de objetivo determinístico p/ o próximo jogo importante. */
export function buildObjectiveCard(state: GameState): MatchObjectiveCard | null {
  const fixture = nextUserFixture(state);
  const classified = classifyImportantMatch(state, fixture);
  if (!fixture || !classified) return null;
  const clubId = userClubIdOf(state);
  const myClub = clubId ? state.clubs[clubId] : undefined;
  const oppId = fixture.homeClubId === clubId ? fixture.awayClubId : fixture.homeClubId;
  const oppName = state.clubs[oppId]?.name || 'o adversário';
  const isHome = fixture.homeClubId === clubId;

  const primary: MatchObjective =
    classified.reason === 'final' || classified.reason === 'classico'
      ? { id: 'win', kind: 'win', label: `Vencer o ${oppName}` }
      : classified.reason === 'estreia'
        ? { id: 'not_lose', kind: 'not_lose', label: 'Estrear sem derrota' }
        : { id: 'not_lose', kind: 'not_lose', label: isHome ? 'Defender a casa: não perder' : 'Voltar com ponto na bagagem' };

  const pool: MatchObjective[] = [];
  if (state.mode === 'player' && state.playerProfile) {
    // Objetivos do pacote da posição: goleiro busca jogo sem sofrer gol,
    // centroavante busca balançar as redes, ponta busca participar do gol.
    pool.push(...packFor(state.playerProfile.position).objectives);
  } else {
    pool.push({ id: 'clean', kind: 'clean_sheet', label: 'Sair sem sofrer gol' });
    pool.push({ id: 'score', kind: 'score_goal', label: 'Time marcar pelo menos um gol' });
    pool.push({ id: 'win2', kind: 'win', label: 'Vencer e embalar a sequência' });
  }
  const start = hashCode(fixture.id) % pool.length;
  const secondary = [pool[start], pool[(start + 1) % pool.length]].filter(
    (o, i, arr) => arr.findIndex((x) => x.id === o.id) === i && o.id !== primary.id,
  ).slice(0, 2);

  return {
    fixtureId: fixture.id,
    week: fixture.week,
    seasonYear: state.seasonYear,
    reason: classified.reason,
    reasonLabel: classified.label,
    title: `${classified.label}: ${isHome ? (myClub?.name || 'Seu clube') : oppName} × ${isHome ? oppName : (myClub?.name || 'Seu clube')}`,
    primary,
    secondary,
    rewardLabel: 'Cumprir rende moral e relação (estrela é coleção, nunca trava a carreira).',
  };
}

function objectiveDone(
  objective: MatchObjective,
  ctx: { won: boolean; drew: boolean; myGoals: number; oppGoals: number; userGoals: number; userAssists: number; rating?: number; isPlayerMode: boolean },
): boolean {
  switch (objective.kind) {
    case 'win': return ctx.won;
    case 'not_lose': return ctx.won || ctx.drew;
    case 'goal_participation': return ctx.userGoals + ctx.userAssists > 0;
    // Jogador: gol dele. Treinador: gol do time.
    case 'score_goal': return ctx.isPlayerMode ? ctx.userGoals > 0 : ctx.myGoals > 0;
    case 'clean_sheet': return ctx.oppGoals === 0;
    case 'rating': return (ctx.rating ?? 0) >= (objective.target ?? 7);
    default: return false;
  }
}

/** Avalia o cartão depois do jogo e calcula a recompensa de relação. */
export function evaluateObjectiveCard(
  card: MatchObjectiveCard,
  fixture: Fixture,
  state: GameState,
): MatchObjectiveResult {
  const clubId = userClubIdOf(state);
  const isHome = fixture.homeClubId === clubId;
  const myGoals = isHome ? fixture.homeGoals || 0 : fixture.awayGoals || 0;
  const oppGoals = isHome ? fixture.awayGoals || 0 : fixture.homeGoals || 0;
  const playerId = state.playerProfile?.id;
  const ctx = {
    won: myGoals > oppGoals,
    drew: myGoals === oppGoals,
    myGoals,
    oppGoals,
    userGoals: playerId ? (fixture.scorers || []).filter((s) => s.playerId === playerId).length : 0,
    userAssists: playerId ? (fixture.scorers || []).filter((s) => s.assistPlayerId === playerId).length : 0,
    rating: playerId ? fixture.ratings?.[playerId] : undefined,
    isPlayerMode: state.mode === 'player',
  };
  const primaryDone = objectiveDone(card.primary, ctx);
  const secondaryDone = card.secondary.map((o) => objectiveDone(o, ctx));
  const stars = (primaryDone ? 1 : 0) + secondaryDone.filter(Boolean).length;
  const rewardDelta: RelationshipDelta = {};
  if (primaryDone) { rewardDelta.torcida = 3; rewardDelta.tecnico = 2; rewardDelta.diretoria = 1; }
  if (secondaryDone.some(Boolean)) rewardDelta.elenco = 2;
  if (stars === 3) rewardDelta.torcida = (rewardDelta.torcida || 0) + 2;
  const summary = stars === 3
    ? 'Cartão fechado: objetivo principal e os dois secundários. Noite pra guardar.'
    : primaryDone
      ? 'Objetivo principal cumprido. O resto fica pra próxima noite grande.'
      : 'Objetivo principal escapou desta vez — sem punição, a carreira segue.';
  return { card, primaryDone, secondaryDone, stars, rewardDelta, summary };
}

// ---------------------------------------------------------------------------
// Escada de carreira + capítulos
// ---------------------------------------------------------------------------

export interface LadderStep {
  id: 'base' | 'D' | 'C' | 'B' | 'A' | 'europa' | 'selecao';
  label: string;
  status: 'done' | 'current' | 'next' | 'locked';
}

const FOREIGN_TOP: Division[] = [
  'EUROPA', 'PL', 'LALIGA', 'SERIE_A_ITA', 'BUNDESLIGA', 'LIGUE_1',
  'PORTUGAL', 'HOLANDA', 'MLS', 'SAUDI_PRO', 'ARGENTINA', 'MEXICO', 'MUNDO',
];
const FOREIGN_SECOND: Division[] = ['CHAMPIONSHIP', 'SEGUNDA_ESP', 'SERIE_B_ITA', 'BUNDESLIGA_2', 'LIGUE_2'];

export function careerLadder(state: GameState): { steps: LadderStep[]; nextObjective: string } {
  const clubId = userClubIdOf(state);
  const club = clubId ? state.clubs[clubId] : undefined;
  const division = club?.division;
  const isYouth = state.mode === 'player' && Boolean(state.playerProfile?.isYouthTeam);
  const calledUp = Boolean(
    state.playerProfile?.nationalTeam?.isCurrentlyCalledUp
    || (state.playerProfile?.nationalTeam?.caps ?? 0) > 0
    || state.managerProfile?.managingNationalTeam,
  );
  const chapters = new Set(ensureCareerStory(state).chaptersUnlocked.map((c) => c.id));

  let currentIdx = 0; // base
  if (!isYouth) {
    if (division === 'D') currentIdx = 1;
    else if (division === 'C') currentIdx = 2;
    else if (division === 'B' || FOREIGN_SECOND.includes(division as Division)) currentIdx = 3;
    else if (division === 'A') currentIdx = 4;
    else if (division && FOREIGN_TOP.includes(division)) currentIdx = 5;
    else if (division === 'SELECOES') currentIdx = 6;
    else currentIdx = 1;
  }
  if (calledUp) currentIdx = Math.max(currentIdx, 6);

  const defs: { id: LadderStep['id']; label: string }[] = [
    { id: 'base', label: 'Base' },
    { id: 'D', label: 'Série D' },
    { id: 'C', label: 'Série C' },
    { id: 'B', label: 'Série B' },
    { id: 'A', label: 'Série A' },
    { id: 'europa', label: 'Europa / exterior' },
    { id: 'selecao', label: 'Seleção' },
  ];
  const steps: LadderStep[] = defs.map((def, idx) => ({
    ...def,
    status: idx < currentIdx || (def.id === 'selecao' && chapters.has('selecao') && idx !== currentIdx)
      ? 'done'
      : idx === currentIdx ? 'current' : idx === currentIdx + 1 ? 'next' : 'locked',
  }));

  const nextObjective = isYouth
    ? 'Subir para o profissional e estrear entre os adultos.'
    : currentIdx <= 1 ? 'Buscar o acesso para a Série C.'
    : currentIdx === 2 ? 'Buscar o acesso para a Série B.'
    : currentIdx === 3 ? 'Buscar o acesso para a elite (Série A).'
    : currentIdx === 4 ? 'Virar nome da Série A e mirar Europa/seleção.'
    : currentIdx === 5 ? 'Consolidar no exterior e bater na porta da seleção.'
    : 'Defender a seleção e empilhar títulos.';
  return { steps, nextObjective };
}

export interface CareerChapterDef {
  id: string;
  title: string;
  description: string;
}

export const CAREER_CHAPTERS: CareerChapterDef[] = [
  { id: 'base', title: 'Capítulo 1 — A base', description: 'Onde tudo começa: treino, ônibus e sonho grande.' },
  { id: 'estreia', title: 'Capítulo 2 — A estreia', description: 'Primeiro jogo oficial da carreira.' },
  { id: 'profissional', title: 'Capítulo 3 — Profissional', description: 'Saiu da base e entrou no elenco principal.' },
  { id: 'titular', title: 'Capítulo 4 — Dono da posição', description: 'Titularidade conquistada (ou time comandado com moral alta).' },
  { id: 'classico', title: 'Capítulo 5 — Noite de clássico', description: 'Venceu o rival e sentiu a arquibancada tremer.' },
  { id: 'mata_mata', title: 'Capítulo 6 — Mata-mata', description: 'Jogo de vida ou morte em competição eliminatória.' },
  { id: 'elite', title: 'Capítulo 7 — Elite', description: 'Chegou à Série A ou a uma liga forte do exterior.' },
  { id: 'europa', title: 'Capítulo 8 — Travessia', description: 'Carreira fora do Brasil, em liga do exterior.' },
  { id: 'selecao', title: 'Capítulo 9 — Amarelinha', description: 'Convocação para defender a seleção.' },
  { id: 'titulo', title: 'Capítulo 10 — Taça na mão', description: 'Primeiro título oficial da carreira.' },
];

/** Capítulos já merecidos pelo estado atual (sem apagar os já abertos). */
export function earnedChapterIds(state: GameState): string[] {
  const earned = new Set<string>(['base']);
  const clubId = userClubIdOf(state);
  const club = clubId ? state.clubs[clubId] : undefined;
  const p = state.playerProfile;
  const m = state.managerProfile;
  const matches = state.mode === 'player' ? p?.stats.matchesPlayed ?? 0 : m?.stats.matchesPlayed ?? 0;
  if (matches > 0) earned.add('estreia');
  if (state.mode === 'manager' || (p && !p.isYouthTeam)) earned.add('profissional');
  if ((p && (p.squadStatus === 'starter' || p.squadStatus === 'key_player'))
    || (m && (m.squadMorale ?? 0) >= 75)) earned.add('titular');
  if ((p?.careerRecords?.derbyWins ?? 0) > 0 || (m?.careerRecords?.derbyWins ?? 0) > 0) earned.add('classico');
  const playedKnockout = (state.allFixtures || []).some((f) =>
    f.isPlayed && (f.homeClubId === clubId || f.awayClubId === clubId)
    && KNOCKOUT_STAGES.some((s) => (f.stage || '').toLowerCase().includes(s)));
  if (playedKnockout) earned.add('mata_mata');
  if (club && (club.division === 'A' || FOREIGN_TOP.includes(club.division))) earned.add('elite');
  if (club && (FOREIGN_TOP.includes(club.division) || FOREIGN_SECOND.includes(club.division))) earned.add('europa');
  if (p?.nationalTeam?.isCurrentlyCalledUp || (p?.nationalTeam?.caps ?? 0) > 0 || m?.managingNationalTeam) {
    earned.add('selecao');
  }
  if ((state.trophies || []).length > 0) earned.add('titulo');
  return [...earned];
}

/** Mescla capítulos novos preservando a data da primeira abertura. */
export function mergeChapters(state: GameState): CareerChapterUnlock[] {
  const existing = ensureCareerStory(state).chaptersUnlocked;
  const known = new Set(existing.map((c) => c.id));
  const fresh = earnedChapterIds(state)
    .filter((id) => !known.has(id))
    .map((id) => ({ id, seasonYear: state.seasonYear, week: state.currentWeek }));
  return [...existing, ...fresh];
}

// ---------------------------------------------------------------------------
// Entrevista / coletiva com trade-off (textos originais, sem resposta certa)
// ---------------------------------------------------------------------------

interface InterviewTemplate {
  id: string;
  contexts: string[];
  title: string;
  question: string;
  options: InterviewEvent['options'];
}

const INTERVIEWS: InterviewTemplate[] = [
  {
    id: 'entrevista_classico_vitoria',
    contexts: ['classico_vitoria'],
    title: 'Coletiva depois do clássico',
    question: 'Você decidiu o clássico. O rival merecia mais respeito ou hoje era dia de festa sem freio?',
    options: [
      { id: 'festa', label: 'Festa com a torcida', quote: 'Clássico se ganha e se comemora. A arquibancada fez a parte dela, a gente fez a nossa.', delta: { torcida: 6, elenco: 2, tecnico: -3 }, morale: 3, headline: 'Provocação pós-clássico agita a semana do rival' },
      { id: 'respeito', label: 'Respeito ao rival', quote: 'Foi um jogo duro, decidido no detalhe. Respeito o adversário e foco no próximo.', delta: { tecnico: 4, diretoria: 3, torcida: -2 }, headline: 'Discurso sereno depois do clássico' },
      { id: 'grupo', label: 'Crédito ao grupo', quote: 'Ninguém ganha clássico sozinho. Quem entrou, quem ficou no banco, todo mundo empurrou.', delta: { elenco: 6, tecnico: 2, torcida: 1, diretoria: -1 }, headline: 'Vestiário valorizado na coletiva' },
    ],
  },
  {
    id: 'entrevista_classico_derrota',
    contexts: ['classico_derrota'],
    title: 'Zona mista amarga',
    question: 'Derrota no clássico e a torcida cobrando na saída. Quem é o responsável?',
    options: [
      { id: 'assume', label: 'Assumir a culpa', quote: 'A cobrança é justa. Eu assumo minha parte e a resposta vem em campo.', delta: { torcida: 4, diretoria: 2, elenco: 2, tecnico: -1 }, morale: -2, headline: 'Responsabilidade assumida após o clássico' },
      { id: 'arbitragem', label: 'Reclamar da arbitragem', quote: 'Todo mundo viu o que aconteceu. Assim fica difícil competir.', delta: { torcida: 3, diretoria: -4, tecnico: -2 }, headline: 'Reclamação forte contra a arbitragem' },
      { id: 'silencio', label: 'Poucas palavras', quote: 'Hoje é dia de ouvir, trabalhar e falar menos.', delta: { tecnico: 3, torcida: -3 }, headline: 'Silêncio calculado na zona mista' },
    ],
  },
  {
    id: 'entrevista_final',
    contexts: ['final', 'semi', 'mata_mata'],
    title: 'Coletiva de decisão',
    question: 'Decisão mexe com a cabeça. Você promete título para a torcida?',
    options: [
      { id: 'promete', label: 'Prometer a taça', quote: 'Pode cobrar: a gente entra para levantar essa taça.', delta: { torcida: 6, diretoria: -2, tecnico: -3 }, morale: 2, headline: 'Promessa de título esquenta a decisão' },
      { id: 'pe_no_chao', label: 'Pé no chão', quote: 'Final se joga com cabeça fria. Prometo entrega, o resto é consequência.', delta: { tecnico: 4, elenco: 3, torcida: -1 }, headline: 'Cabeça fria antes da decisão' },
      { id: 'historia', label: 'Falar da trajetória', quote: 'Quem veio de onde a gente veio não treme em decisão. É jogar o nosso jogo.', delta: { elenco: 4, torcida: 3, diretoria: 1, tecnico: -1 }, headline: 'Trajetória vira combustível para a decisão' },
    ],
  },
  {
    id: 'entrevista_estreia',
    contexts: ['estreia'],
    title: 'Primeira entrevista',
    question: 'Estreia feita. O que você quer que a torcida espere de você daqui pra frente?',
    options: [
      { id: 'sonho', label: 'Sonho grande', quote: 'Vim para construir uma história aqui. Sei que é passo a passo, mas o sonho é grande.', delta: { torcida: 5, diretoria: 2, tecnico: -2 }, headline: 'Estreante fala em construir história' },
      { id: 'trabalho', label: 'Trabalho diário', quote: 'Quero ser lembrado pelo trabalho de todo dia. O resto vem com o tempo.', delta: { tecnico: 4, elenco: 3, torcida: -1 }, headline: 'Estreante prega trabalho diário' },
      { id: 'familia', label: 'Dedicar à família', quote: 'Esse jogo é de quem acordava cedo comigo. Agora é seguir honrando isso.', delta: { torcida: 4, elenco: 2, tecnico: -1 }, morale: 3, headline: 'Estreia dedicada à família emociona' },
    ],
  },
  {
    id: 'entrevista_mercado',
    contexts: ['mercado'],
    title: 'Pergunta sobre o futuro',
    question: 'Seu nome aparece em listas de reforços de outros clubes. Você fica?',
    options: [
      { id: 'fica', label: 'Garantir permanência', quote: 'Meu foco é aqui. Quem especula não entra em campo comigo.', delta: { torcida: 5, diretoria: 4, elenco: 2, tecnico: -1 }, headline: 'Permanência garantida em entrevista' },
      { id: 'porta_aberta', label: 'Deixar a porta aberta', quote: 'Futebol é dinâmico. Hoje defendo este escudo com tudo, amanhã ninguém sabe.', delta: { diretoria: -5, torcida: -4, tecnico: -2 }, reputation: 2, headline: 'Porta aberta para o mercado gera ruído' },
      { id: 'empresario', label: 'Jogar para o empresário', quote: 'Contrato é com meu empresário. Meu trabalho é treinar e jogar.', delta: { tecnico: 2, torcida: -2, diretoria: -1 }, headline: 'Assunto de mercado empurrado para o empresário' },
    ],
  },
  {
    id: 'entrevista_fase_ruim',
    contexts: ['fase_ruim'],
    title: 'Coletiva sob pressão',
    question: 'A fase não ajuda e a cobrança cresce. O problema é tático, físico ou de cabeça?',
    options: [
      { id: 'cabeca', label: 'Falar de confiança', quote: 'Quando a cabeça pesa, a perna demora. Estamos trabalhando para virar essa chave juntos.', delta: { elenco: 4, tecnico: 2, torcida: -1 }, headline: 'Confiança vira tema na coletiva' },
      { id: 'cobra_diretoria', label: 'Cobrar estrutura', quote: 'Para competir, o clube precisa dar condições. Isso é conversa de gente grande.', delta: { diretoria: -6, torcida: 3, elenco: 2 }, headline: 'Cobrança pública à diretoria' },
      { id: 'defende_tecnico', label: 'Defender o comando', quote: 'O trabalho é sério. Quem está dentro sabe. A virada vem com sequência.', delta: { tecnico: 6, diretoria: 2, torcida: -2 }, headline: 'Defesa pública do comando técnico' },
    ],
  },
  {
    id: 'entrevista_selecao',
    contexts: ['selecao'],
    title: 'Entrevista de convocação',
    question: 'Nome na lista da seleção. Isso muda seu patamar no clube?',
    options: [
      { id: 'humildade', label: 'Humildade', quote: 'Convocação é prêmio do trabalho no clube. Volto ainda mais focado.', delta: { tecnico: 4, elenco: 3, torcida: 2, diretoria: -1 }, headline: 'Convocado prega humildade' },
      { id: 'ambicao', label: 'Ambição declarada', quote: 'Quero ser titular também lá. Quem sonha pequeno fica pelo caminho.', delta: { torcida: 4, diretoria: 1, elenco: -2 }, reputation: 2, headline: 'Ambição declarada após convocação' },
      { id: 'clube_primeiro', label: 'Clube em primeiro lugar', quote: 'Seleção é honra, mas meu dia a dia é aqui. É aqui que eu me preparo.', delta: { diretoria: 4, torcida: 4, tecnico: 1, elenco: -1 }, headline: 'Clube valorizado por convocado' },
    ],
  },
  {
    id: 'entrevista_boa_fase',
    contexts: ['boa_fase'],
    title: 'Coletiva em alta',
    question: 'Você virou o nome do momento. Como não deixar a fama atrapalhar?',
    options: [
      { id: 'rotina', label: 'Rotina simples', quote: 'Treino, casa, família e jogo. A fama passa, o trabalho fica.', delta: { tecnico: 3, elenco: 3, torcida: 1, diretoria: -1 }, headline: 'Rotina simples vira receita do momento' },
      { id: 'personagem', label: 'Assumir o personagem', quote: 'A torcida gosta de quem tem personalidade. Eu jogo e eu apareço.', delta: { torcida: 6, tecnico: -3, diretoria: -1 }, reputation: 2, headline: 'Personalidade em alta com a torcida' },
      { id: 'divide', label: 'Dividir os holofotes', quote: 'Se eu apareço, é porque o time me coloca em condição. O mérito é coletivo.', delta: { elenco: 6, tecnico: 2, torcida: -1 }, headline: 'Holofotes divididos com o elenco' },
    ],
  },
  {
    id: 'entrevista_classico_vitoria_torcida',
    contexts: ['classico_vitoria'],
    title: 'Festa na saída do estádio',
    question: 'A torcida está cantando seu nome. Esse clássico entra para a história do clube?',
    options: [
      { id: 'historia', label: 'Entra para a história', quote: 'Clássico assim a gente conta para os filhos. Hoje a cidade é nossa.', delta: { torcida: 6, elenco: 1, tecnico: -2 }, morale: 3, headline: 'Clássico vira capítulo da história' },
      { id: 'proximo', label: 'Já pensar no próximo', quote: 'Comemora hoje, amanhã já tem treino. Temporada não para.', delta: { tecnico: 4, diretoria: 2, torcida: -1 }, headline: 'Foco no próximo jogo após o clássico' },
      { id: 'bastidores', label: 'Valorizar bastidores', quote: 'Quem prepara o campo, quem cuida da gente: esse clássico também é deles.', delta: { elenco: 4, diretoria: 3, torcida: 1 }, headline: 'Bastidores valorizados na festa' },
    ],
  },
  {
    id: 'entrevista_classico_derrota_torcida',
    contexts: ['classico_derrota'],
    title: 'Cobrança na grade',
    question: 'Torcedor cobrou o time na saída. Você entende a revolta?',
    options: [
      { id: 'entende', label: 'Entender a revolta', quote: 'Quem paga ingresso tem direito de cobrar. A gente deve resposta.', delta: { torcida: 5, elenco: 1, tecnico: -1 }, headline: 'Revolta da torcida compreendida' },
      { id: 'protege', label: 'Proteger o grupo', quote: 'Cobrança em cima de mim, não dos meninos. Eu seguro essa.', delta: { elenco: 6, torcida: 1, diretoria: -1 }, headline: 'Grupo blindado após derrota' },
      { id: 'revanche', label: 'Prometer revanche', quote: 'Anota aí: no returno a história é outra.', delta: { torcida: 4, tecnico: -3, diretoria: -2 }, morale: 2, headline: 'Revanche prometida no returno' },
    ],
  },
  {
    id: 'entrevista_final_pressao',
    contexts: ['final', 'semi', 'mata_mata'],
    title: 'Véspera de decisão',
    question: 'Dormiu bem? O que passa na cabeça antes de uma decisão dessas?',
    options: [
      { id: 'tranquilo', label: 'Tranquilidade', quote: 'Dormi como criança. Quem se prepara não teme decisão.', delta: { elenco: 3, tecnico: 2, torcida: -1 }, headline: 'Tranquilidade antes da decisão' },
      { id: 'ansioso', label: 'Ansiedade boa', quote: 'Borboleta na barriga é sinal de que importa. É assim que tem que ser.', delta: { torcida: 4, elenco: 2, tecnico: -1 }, morale: 2, headline: 'Ansiedade boa vira combustível' },
      { id: 'familia', label: 'Pensar na família', quote: 'Penso em quem torce de casa. É por eles que eu corro.', delta: { torcida: 3, elenco: 2, diretoria: 1 }, headline: 'Família no centro da decisão' },
    ],
  },
  {
    id: 'entrevista_estreia_pressao',
    contexts: ['estreia'],
    title: 'Depois da estreia',
    question: 'Sentiu o peso da camisa na estreia ou foi só mais um jogo?',
    options: [
      { id: 'peso', label: 'Sentiu o peso', quote: 'A perna tremeu no hino. Depois a bola rolou e passou.', delta: { torcida: 4, elenco: 2, tecnico: -1 }, headline: 'Peso da camisa admitido' },
      { id: 'natural', label: 'Naturalidade', quote: 'Campo é campo em qualquer lugar. Fiz o que sei fazer.', delta: { tecnico: 3, diretoria: 2, torcida: -1 }, headline: 'Naturalidade na estreia' },
      { id: 'aprender', label: 'Muito a aprender', quote: 'Estreia é só o começo. Tenho muito chão e quero aprender rápido.', delta: { tecnico: 4, elenco: 3, torcida: 1 }, headline: 'Humildade de estreante' },
    ],
  },
  {
    id: 'entrevista_mercado_valor',
    contexts: ['mercado'],
    title: 'Valor de mercado',
    question: 'Falam em proposta milionária pelo seu futebol. Isso mexe com você?',
    options: [
      { id: 'nao_mexe', label: 'Não mexe', quote: 'Número em site não entra em campo. Meu valor é o próximo jogo.', delta: { tecnico: 3, torcida: 3, diretoria: 1 }, headline: 'Valor de mercado ignorado' },
      { id: 'sonho_europa', label: 'Sonho declarado', quote: 'Todo moleque sonha com Europa um dia. Mas hoje meu sonho é aqui.', delta: { torcida: -2, diretoria: -3, elenco: 1 }, reputation: 2, headline: 'Sonho europeu declarado' },
      { id: 'renovar', label: 'Querer renovar', quote: 'Se o clube quiser, sento e renovo. Quero construir aqui.', delta: { diretoria: 5, torcida: 4, tecnico: 1 }, headline: 'Renovação pedida publicamente' },
    ],
  },
  {
    id: 'entrevista_fase_ruim_vestiario',
    contexts: ['fase_ruim'],
    title: 'Clima no vestiário',
    question: 'O vestiário rachou ou o grupo segue fechado nessa fase?',
    options: [
      { id: 'fechado', label: 'Grupo fechado', quote: 'Quem fala em racha não entra no nosso vestiário. Estamos juntos.', delta: { elenco: 6, tecnico: 2, torcida: -1 }, headline: 'Vestiário fechado na crise' },
      { id: 'verdade', label: 'Verdade dura', quote: 'Tem coisa para ajustar e todo mundo sabe. Conversa de homem resolve.', delta: { elenco: 2, diretoria: -2, torcida: 2 }, headline: 'Verdade dura sobre a fase' },
      { id: 'treino', label: 'Mais treino', quote: 'A saída é treinar dobrado. Não tem fórmula mágica.', delta: { tecnico: 4, elenco: 2, torcida: 1 }, headline: 'Treino dobrado como saída' },
    ],
  },
  {
    id: 'entrevista_selecao_familia',
    contexts: ['selecao'],
    title: 'Emoção da convocação',
    question: 'Quem foi a primeira pessoa para quem você ligou ao ver seu nome na lista?',
    options: [
      { id: 'mae', label: 'Ligou para a mãe', quote: 'Minha mãe chorou no telefone. Esse momento é dela também.', delta: { torcida: 5, elenco: 1 }, morale: 3, headline: 'Ligação para a mãe emociona' },
      { id: 'bairro', label: 'Lembrou do bairro', quote: 'Pensei na molecada da quadra onde comecei. Dá para chegar.', delta: { torcida: 4, elenco: 2, diretoria: 1 }, headline: 'Bairro lembrado na convocação' },
      { id: 'foco', label: 'Foco no clube', quote: 'Comemorei cinco minutos e voltei para o treino. O clube me trouxe até aqui.', delta: { tecnico: 4, diretoria: 3, torcida: -1 }, headline: 'Foco mantido após convocação' },
    ],
  },
  {
    id: 'entrevista_boa_fase_teto',
    contexts: ['boa_fase'],
    title: 'Qual é o teto?',
    question: 'Até onde você pode chegar jogando nesse nível?',
    options: [
      { id: 'sem_teto', label: 'Sem teto', quote: 'Não coloco teto em sonho. Trabalho para o próximo degrau.', delta: { torcida: 4, tecnico: -1 }, reputation: 2, headline: 'Ambição sem teto' },
      { id: 'degrau', label: 'Degrau por degrau', quote: 'Um degrau de cada vez. Quem pula etapa tropeça.', delta: { tecnico: 3, elenco: 2, torcida: 1 }, headline: 'Degrau por degrau' },
      { id: 'time', label: 'Teto do time', quote: 'Meu teto é o teto do time. Se o time sobe, eu subo junto.', delta: { elenco: 5, torcida: 2, diretoria: 1 }, headline: 'Coletivo acima do individual' },
    ],
  },
];

/** Escolhe entrevista pelo contexto, sem repetir as últimas respondidas. */
export function selectInterview(
  state: GameState,
  context: string,
  fixtureId?: string,
): InterviewEvent | null {
  const story = ensureCareerStory(state);
  if (story.pendingInterview) return null;
  // Menos recente primeiro: com 1 template por contexto a mesma coletiva
  // voltava idêntica toda vez; agora gira pelas variantes do contexto.
  const lastUsedAt = new Map<string, number>();
  story.interviewHistory.forEach((h, i) => lastUsedAt.set(h.interviewId, i));
  const pool = INTERVIEWS.filter((t) => t.contexts.includes(context))
    .sort((a, b) => (lastUsedAt.get(a.id) ?? -1) - (lastUsedAt.get(b.id) ?? -1));
  const template = pool[0];
  if (!template) return null;
  return {
    id: template.id,
    context,
    title: template.title,
    question: template.question,
    week: state.currentWeek,
    seasonYear: state.seasonYear,
    fixtureId,
    options: template.options,
  };
}

/** Contexto de entrevista a partir do jogo que acabou de acontecer. */
export function interviewContextFor(params: {
  reason: ImportantMatchReason | null;
  won: boolean;
  drew: boolean;
  rating?: number;
  firstCallUp?: boolean;
  hasTransferOffer?: boolean;
}): string | null {
  if (params.firstCallUp) return 'selecao';
  if (params.reason === 'classico') return params.won ? 'classico_vitoria' : params.drew ? 'boa_fase' : 'classico_derrota';
  if (params.reason === 'final' || params.reason === 'semi' || params.reason === 'mata_mata') return 'final';
  if (params.reason === 'estreia') return 'estreia';
  if (params.reason === 'selecao') return 'selecao';
  if (params.hasTransferOffer) return 'mercado';
  if (!params.won && !params.drew && (params.rating ?? 6) < 6) return 'fase_ruim';
  if (params.won && (params.rating ?? 0) >= 7.5) return 'boa_fase';
  return null;
}

// ---------------------------------------------------------------------------
// Simular até a próxima decisão: detecção da pausa
// ---------------------------------------------------------------------------

/**
 * Compara antes/depois de uma semana simulada e diz se vale parar:
 * proposta nova, entrevista pendente, convocação, lesão importante,
 * promoção da base, ultimato/demissão ou final na próxima rodada.
 */
export function detectDecisionPause(
  before: GameState,
  after: GameState,
): { reason: DecisionPause['reason']; label: string } | null {
  if (!before.pendingTransferOffer && after.pendingTransferOffer) {
    return { reason: 'proposta', label: `Proposta do ${after.pendingTransferOffer.fromClubName} na mesa` };
  }
  const beforeInterview = before.careerStory?.pendingInterview?.id;
  const afterInterview = after.careerStory?.pendingInterview;
  if (afterInterview && afterInterview.id !== beforeInterview) {
    return { reason: 'entrevista', label: `Entrevista esperando resposta: ${afterInterview.title}` };
  }
  const wasCalled = Boolean(before.playerProfile?.nationalTeam?.isCurrentlyCalledUp);
  const isCalled = Boolean(after.playerProfile?.nationalTeam?.isCurrentlyCalledUp);
  if (!wasCalled && isCalled) {
    return { reason: 'convocacao', label: 'Convocação para a seleção!' };
  }
  const wasYouth = Boolean(before.playerProfile?.isYouthTeam);
  const isYouth = Boolean(after.playerProfile?.isYouthTeam);
  if (before.playerProfile && wasYouth && !isYouth) {
    return { reason: 'promocao_base', label: 'Promoção da base para o profissional!' };
  }
  const injuryBefore = before.playerProfile?.injuryWeeks ?? 0;
  const injuryAfter = after.playerProfile?.injuryWeeks ?? 0;
  if (after.playerProfile?.isInjured && injuryAfter >= 3 && injuryAfter > injuryBefore) {
    return { reason: 'lesao', label: `Lesão importante: ${injuryAfter} semanas de recuperação` };
  }
  if (!before.managerProfile?.dismissed && after.managerProfile?.dismissed) {
    return { reason: 'diretoria', label: 'A diretoria demitiu você' };
  }
  if (!before.managerProfile?.boardWarning && after.managerProfile?.boardWarning) {
    return { reason: 'diretoria', label: 'Ultimato da diretoria' };
  }
  const next = nextUserFixture(after);
  if (next && (next.stage || '').toLowerCase().includes('final')) {
    const oppId = next.homeClubId === userClubIdOf(after) ? next.awayClubId : next.homeClubId;
    return { reason: 'final', label: `Final na próxima rodada contra o ${after.clubs[oppId]?.name || 'adversário'}` };
  }
  return null;
}

/** Pausa que já existe antes de simular (não avança nada). */
export function pendingDecisionNow(state: GameState): { reason: DecisionPause['reason']; label: string } | null {
  if (state.pendingTransferOffer) {
    return { reason: 'proposta', label: `Proposta do ${state.pendingTransferOffer.fromClubName} esperando resposta` };
  }
  if (state.careerStory?.pendingInterview) {
    return { reason: 'entrevista', label: `Entrevista esperando resposta: ${state.careerStory.pendingInterview.title}` };
  }
  // Lesão já conhecida não trava o botão: ela pausa quando acontece
  // durante a simulação (detectDecisionPause), não antes de começar.
  const next = nextUserFixture(state);
  if (next && (next.stage || '').toLowerCase().includes('final')) {
    const oppId = next.homeClubId === userClubIdOf(state) ? next.awayClubId : next.homeClubId;
    return { reason: 'final', label: `Final contra o ${state.clubs[oppId]?.name || 'adversário'} — jogue você mesmo` };
  }
  return null;
}
