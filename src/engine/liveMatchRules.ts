// ==============================================================================
// BOLA NA REDE: CARREIRA - REGRAS DA PARTIDA AO VIVO (src/engine/liveMatchRules.ts)
// Lógica pura e testável da partida honesta:
// - Postura tática afeta o motor (chances criadas/sofridas), não só a posse.
// - Esforço cobra energia e lesão tem probabilidade por partida razoável.
// - Nota usa ratingBonus dos minigames + penalidades; defensor/GK perfeito
//   passa de 6,5; MVP é a maior nota.
// - Passe certo não é gol garantido: companheiro finaliza conforme o OVR.
// - Autor de gol automático ponderado por posição/OVR, nunca o goleiro.
// - Estatísticas finais derivadas dos eventos (coerentes com o placar).
// ==============================================================================

export type TacticPosture = 'attacking' | 'balanced' | 'defensive' | 'counter' | 'possession';

export interface PostureEffect {
  /** Multiplicador das chances de gol do time do usuário. */
  attackFor: number;
  /** Multiplicador das chances de gol do adversário. */
  attackAgainst: number;
  /** Posse de bola esperada do time do usuário (%). */
  possession: number;
}

export const POSTURE_EFFECTS: Record<TacticPosture, PostureEffect> = {
  // Retranca cumpre a promessa da UI: -35% de gols sofridos, ataque cai junto.
  defensive: { attackFor: 0.7, attackAgainst: 0.65, possession: 35 },
  counter: { attackFor: 1.1, attackAgainst: 0.85, possession: 42 },
  balanced: { attackFor: 1.0, attackAgainst: 1.0, possession: 52 },
  possession: { attackFor: 1.05, attackAgainst: 0.8, possession: 68 },
  // Pressão total cria mais e se expõe mais.
  attacking: { attackFor: 1.35, attackAgainst: 1.25, possession: 58 },
};

/**
 * Probabilidade de o próximo lance automático ser ataque do time do usuário,
 * já com postura e jogadores a menos (vermelho) aplicados.
 */
export function userAttackShare(params: {
  posture: TacticPosture;
  isUserHome: boolean;
  userPlayers: number;
  oppPlayers: number;
}): number {
  const effect = POSTURE_EFFECTS[params.posture];
  const homeEdge = params.isUserHome ? 1.08 : 0.93;
  const manpower = (players: number) => (players >= 11 ? 1 : Math.pow(0.78, 11 - players));
  const userWeight = effect.attackFor * homeEdge * manpower(params.userPlayers);
  const oppWeight = effect.attackAgainst * (params.isUserHome ? 0.93 : 1.08) * manpower(params.oppPlayers);
  return userWeight / (userWeight + oppWeight);
}

/** Conversão de um lance perigoso em gol, com postura e homem a menos. */
export function goalConversionChance(params: {
  posture: TacticPosture;
  attackingIsUser: boolean;
  attackingPlayers: number;
}): number {
  const effect = POSTURE_EFFECTS[params.posture];
  const base = 0.4;
  const postureMult = params.attackingIsUser ? effect.attackFor : effect.attackAgainst;
  const manpowerMult = params.attackingPlayers >= 11 ? 1 : Math.pow(0.8, 11 - params.attackingPlayers);
  return Math.min(0.75, Math.max(0.08, base * postureMult * manpowerMult));
}

// ------------------------------------------------------------------------------
// Esforço: energia e lesão
// ------------------------------------------------------------------------------

export type EffortLevel = 1 | 2 | 3;

/** Minutos dos momentos decisivos por nível de esforço. */
export const EFFORT_TRIGGER_MINUTES: Record<EffortLevel, number[]> = {
  1: [62],
  2: [35, 74],
  3: [20, 38, 64, 82],
};

/** Energia cobrada ao fim da partida (promessa dos botões da UI). */
export const EFFORT_ENERGY_COST: Record<EffortLevel, number> = {
  1: 12,
  2: 25,
  3: 45,
};

/** Probabilidade total de lesão na partida inteira, por esforço. */
export const EFFORT_INJURY_CHANCE_PER_MATCH: Record<EffortLevel, number> = {
  1: 0,
  2: 0.02,
  3: 0.08,
};

/**
 * Chance de lesão em cada momento decisivo, de forma que o total da partida
 * seja o de EFFORT_INJURY_CHANCE_PER_MATCH (antes era 12% por momento no
 * esforço 3, ou seja ~40% por partida).
 */
export function injuryChancePerMoment(effort: EffortLevel): number {
  const total = EFFORT_INJURY_CHANCE_PER_MATCH[effort];
  const moments = EFFORT_TRIGGER_MINUTES[effort].length;
  if (total <= 0) return 0;
  return 1 - Math.pow(1 - total, 1 / moments);
}

// ------------------------------------------------------------------------------
// Autor de gol automático ponderado (goleiro nunca)
// ------------------------------------------------------------------------------

export interface LineupPlayerLike {
  id: string;
  name: string;
  position: string;
  overall: number;
  isUser?: boolean;
}

const SCORER_POSITION_WEIGHT: Record<string, number> = {
  ATA: 10, CA: 10, PE: 7, PD: 7, MEI: 4.5, MC: 3.5, VOL: 1.8,
  LD: 1.1, LE: 1.1, ZAG: 0.8, GOL: 0.008, // raríssimo: falta/cabeça no último lance
};

export function scorerWeight(player: LineupPlayerLike): number {
  const positionWeight = SCORER_POSITION_WEIGHT[player.position] ?? 2;
  return positionWeight * (0.55 + player.overall / 100);
}

/**
 * Sorteia o autor de um gol automático. Goleiro tem peso zero e o usuário
 * fica de fora: gol dele só sai no minigame, não de graça no lance automático.
 */
export function pickWeightedScorer<T extends LineupPlayerLike>(
  lineup: T[],
  rng: () => number = Math.random
): T | undefined {
  const candidates = lineup.filter((p) => !p.isUser && scorerWeight(p) > 0);
  if (candidates.length === 0) return undefined;
  const total = candidates.reduce((acc, p) => acc + scorerWeight(p), 0);
  let roll = rng() * total;
  for (const candidate of candidates) {
    roll -= scorerWeight(candidate);
    if (roll <= 0) return candidate;
  }
  return candidates[candidates.length - 1];
}

// ------------------------------------------------------------------------------
// Passe certo != gol garantido; falhar na defesa custa
// ------------------------------------------------------------------------------

/** Chance de o companheiro converter a assistência, conforme o OVR dele. */
export function teammateFinishChance(teammateOverall: number): number {
  return Math.min(0.8, Math.max(0.3, 0.45 + (teammateOverall - 70) * 0.01));
}

/** Chance de o adversário converter depois que o usuário falha na defesa. */
export function concededAfterDefensiveFailChance(oppOverallAvg: number, userOverall: number): number {
  return Math.min(0.6, Math.max(0.2, 0.38 + (oppOverallAvg - userOverall) * 0.008));
}

// ------------------------------------------------------------------------------
// Nota da partida e MVP
// ------------------------------------------------------------------------------

export interface UserPerformance {
  goals: number;
  assists: number;
  /** Soma dos ratingBonus dos minigames vencidos. */
  ratingBonus: number;
  /** Soma das penalidades (erro, falha defensiva, gol sofrido no seu lance...). */
  ratingPenalty: number;
  cleanSheet: boolean;
  goalsConceded: number;
  position: string;
  sentOff: boolean;
  injured: boolean;
}

const DEFENSIVE_POSITIONS = ['GOL', 'ZAG', 'LD', 'LE', 'VOL'];

/**
 * Nota do usuário: base 6,5 + participação em gol + bônus dos minigames
 * - penalidades. Defensor/GK perfeito (bônus + clean sheet) passa de 7,5
 * mesmo sem gol; quem falha na defesa e sofre gol perde nota de verdade.
 */
export function computeUserRating(perf: UserPerformance): number {
  let rating = 6.5;
  rating += perf.goals * 1.2;
  rating += perf.assists * 0.8;
  rating += Math.min(1.6, Math.max(0, perf.ratingBonus));
  rating -= Math.min(2.2, Math.max(0, perf.ratingPenalty));
  if (DEFENSIVE_POSITIONS.includes(perf.position)) {
    if (perf.cleanSheet) rating += 0.5;
    rating -= Math.min(0.75, perf.goalsConceded * 0.25);
  }
  if (perf.sentOff) rating -= 1.2;
  if (perf.injured) rating -= 0.3;
  return Number(Math.min(10, Math.max(3.5, rating)).toFixed(1));
}

export interface NpcRatingInput {
  id: string;
  position: string;
  goals: number;
  assists: number;
  teamWon: boolean;
  teamLost: boolean;
  cleanSheet: boolean;
  goalsConceded: number;
  /** Ruído pequeno e limitado (-0,4..0,4), injetável p/ teste. */
  noise: number;
}

export function computeNpcRating(input: NpcRatingInput): number {
  let rating = 6.3;
  rating += input.goals * 1.2;
  rating += input.assists * 0.8;
  if (input.teamWon) rating += 0.4;
  if (input.teamLost) rating -= 0.4;
  if (DEFENSIVE_POSITIONS.includes(input.position)) {
    if (input.cleanSheet) rating += 0.5;
    rating -= Math.min(0.6, input.goalsConceded * 0.15);
  }
  rating += Math.min(0.4, Math.max(-0.4, input.noise));
  return Number(Math.min(10, Math.max(3.5, rating)).toFixed(1));
}

/** MVP = maior nota; empate desempata por gols e depois assistências. */
export function pickMvp(
  ratings: Record<string, number>,
  scorers: { playerId: string; assistPlayerId?: string }[]
): string | undefined {
  const goals = new Map<string, number>();
  const assists = new Map<string, number>();
  for (const scorer of scorers) {
    goals.set(scorer.playerId, (goals.get(scorer.playerId) || 0) + 1);
    if (scorer.assistPlayerId) {
      assists.set(scorer.assistPlayerId, (assists.get(scorer.assistPlayerId) || 0) + 1);
    }
  }
  let best: string | undefined;
  for (const [id, rating] of Object.entries(ratings)) {
    if (!best) {
      best = id;
      continue;
    }
    const bestRating = ratings[best];
    if (rating > bestRating) best = id;
    else if (rating === bestRating) {
      const goalDiff = (goals.get(id) || 0) - (goals.get(best) || 0);
      if (goalDiff > 0) best = id;
      else if (goalDiff === 0 && (assists.get(id) || 0) > (assists.get(best) || 0)) best = id;
    }
  }
  return best;
}

// ------------------------------------------------------------------------------
// Estatísticas coerentes com os eventos e o placar
// ------------------------------------------------------------------------------

export interface MatchEventCounters {
  shotsHome: number;
  shotsAway: number;
  shotsOnTargetHome: number;
  shotsOnTargetAway: number;
  foulsHome: number;
  foulsAway: number;
  cornersHome: number;
  cornersAway: number;
  /** Soma da posse mandante minuto a minuto (para média ponderada no tempo). */
  possessionHomeSum: number;
  possessionMinutes: number;
}

export function emptyMatchCounters(): MatchEventCounters {
  return {
    shotsHome: 0, shotsAway: 0,
    shotsOnTargetHome: 0, shotsOnTargetAway: 0,
    foulsHome: 0, foulsAway: 0,
    cornersHome: 0, cornersAway: 0,
    possessionHomeSum: 0, possessionMinutes: 0,
  };
}

export interface MatchStatsSummary {
  possessionHome: number;
  shotsHome: number;
  shotsAway: number;
  shotsOnTargetHome: number;
  shotsOnTargetAway: number;
  passesAccHome: number;
  passesAccAway: number;
  foulsHome: number;
  foulsAway: number;
  cornersHome: number;
  cornersAway: number;
}

/**
 * Estatísticas finais derivadas dos contadores de eventos. Garante coerência:
 * chutes >= chutes no gol >= gols de cada lado; posse é a média da postura
 * ao longo dos minutos jogados.
 */
export function summarizeMatchStats(
  counters: MatchEventCounters,
  homeScore: number,
  awayScore: number
): MatchStatsSummary {
  const possessionHome = counters.possessionMinutes > 0
    ? Math.round(counters.possessionHomeSum / counters.possessionMinutes)
    : 50;
  const clampShots = (shots: number, onTarget: number, goals: number) => {
    const finalOnTarget = Math.max(onTarget, goals);
    const finalShots = Math.max(shots, finalOnTarget);
    return { shots: finalShots, onTarget: finalOnTarget };
  };
  const home = clampShots(counters.shotsHome, counters.shotsOnTargetHome, homeScore);
  const away = clampShots(counters.shotsAway, counters.shotsOnTargetAway, awayScore);
  const passAcc = (possession: number) =>
    Math.round(Math.min(92, Math.max(66, 78 + (possession - 50) * 0.35)));
  return {
    possessionHome,
    shotsHome: home.shots,
    shotsAway: away.shots,
    shotsOnTargetHome: home.onTarget,
    shotsOnTargetAway: away.onTarget,
    passesAccHome: passAcc(possessionHome),
    passesAccAway: passAcc(100 - possessionHome),
    foulsHome: counters.foulsHome,
    foulsAway: counters.foulsAway,
    cornersHome: counters.cornersHome,
    cornersAway: counters.cornersAway,
  };
}

// ------------------------------------------------------------------------------
// Partida completa jogável: cansaço, momentos por posição, simular restante
// ------------------------------------------------------------------------------

/** Fôlego (%) no minuto: drena pelo esforço, goleiro cansa menos correndo. */
export function staminaAtMinute(params: {
  minute: number;
  effort: EffortLevel;
  position?: string;
  startEnergy?: number;
}): number {
  const drainPerMinute = params.effort === 3 ? 0.95 : params.effort === 2 ? 0.62 : 0.38;
  const positionFactor = params.position === 'GOL' ? 0.45
    : params.position === 'LD' || params.position === 'LE' || params.position === 'PD' || params.position === 'PE' ? 1.15
    : 1;
  const start = params.startEnergy ?? 100;
  return Math.max(5, Math.round(start - params.minute * drainPerMinute * positionFactor));
}

/**
 * Minutos dos lances decisivos na partida completa: base pelo esforço +
 * lance tardio da posição (goleiro/defesa decidem no fim, atacante no começo
 * do segundo tempo). Sem repetir minuto.
 */
export function momentMinutesForPosition(effort: EffortLevel, position?: string): number[] {
  const base = [...EFFORT_TRIGGER_MINUTES[effort]];
  const extra = position === 'GOL' || position === 'ZAG' ? 86
    : position === 'VOL' || position === 'LD' || position === 'LE' ? 79
    : position === 'ATA' || position === 'PD' || position === 'PE' ? 55
    : 68;
  if (effort >= 2 && !base.includes(extra)) base.push(extra);
  return base.sort((a, b) => a - b);
}

/** Risco extra de lesão quando o fôlego acaba (multiplicador). */
export function fatigueInjuryMultiplier(stamina: number): number {
  if (stamina < 25) return 2.2;
  if (stamina < 45) return 1.5;
  return 1;
}

// ------------------------------------------------------------------------------
// Variedade de lances automáticos: antes só chance/impedimento/falta, com
// a mesma categoria podendo repetir em sequência — partida enjoativa.
// ------------------------------------------------------------------------------

export type LiveEventCategory = 'chance' | 'offside' | 'foul' | 'buildup' | 'corner' | 'shot_wide';

const LIVE_EVENT_WEIGHTS: Record<LiveEventCategory, number> = {
  chance: 0.3,
  shot_wide: 0.18,
  buildup: 0.18,
  corner: 0.12,
  foul: 0.12,
  offside: 0.1,
};

export function pickLiveEventCategory(
  recent: readonly LiveEventCategory[] = [],
  rng: () => number = Math.random
): LiveEventCategory {
  const blocked = new Set(recent.slice(-2));
  const entries = (Object.entries(LIVE_EVENT_WEIGHTS) as [LiveEventCategory, number][])
    .filter(([cat]) => !blocked.has(cat));
  const total = entries.reduce((acc, [, w]) => acc + w, 0);
  let roll = rng() * total;
  for (const [cat, weight] of entries) {
    roll -= weight;
    if (roll <= 0) return cat;
  }
  return entries[entries.length - 1][0];
}
