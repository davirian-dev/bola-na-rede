// ==============================================================================
// BOLA NA REDE: ALTINHA TIMING (src/engine/altinhaTiming.ts)
// Jogo de timing leve da rota /altinha-3d: um anel encolhe em direção ao
// anel alvo e o jogador toca quando os dois coincidem. Lógica pura e
// testável (sem DOM, sem three) — roda inclusive na qualidade Básico sem
// baixar pacote pesado. A roda 3D mocap continua como extra opcional.
// ==============================================================================

export const ALTINHA_URL = 'https://bolanarede.davirian.live/altinha-3d';

/** Distância normalizada do anel ao alvo: 0 = coincidem, 1 = um raio fora. */
export const ALTINHA_PERFECT_WINDOW = 0.10;
export const ALTINHA_GOOD_WINDOW = 0.19;
export const ALTINHA_START_LIVES = 3;
export const ALTINHA_PERFECT_POINTS = 100;
export const ALTINHA_GOOD_POINTS = 50;
export const ALTINHA_MAX_MULTIPLIER = 5;
/** Ciclo do anel (ms) no começo e no teto de velocidade. */
export const ALTINHA_START_PERIOD_MS = 1500;
export const ALTINHA_MIN_PERIOD_MS = 460;
/** Recompensa simbólica do desafio diário, resgatável 1x por dia. */
export const ALTINHA_DAILY_REWARD = 100;

export type AltinhaHitGrade = 'perfeito' | 'bom' | 'erro';

// ---------------------------------------------------------------------------
// Deslocamento lateral curto: depois dos primeiros toques a bola começa a
// cair fora do eixo e o jogador precisa BUSCAR (tocar do lado dela).
// Buscar mantém/sobe o combo e paga bônus; tocar forçado de longe cobra
// postura e metade dos pontos sem subir o combo; longe demais não alcança.
// Postura zerada quebra o combo (sem roubar vida/pontos já ganhos).
// Timing (janelas/período) NÃO muda: lateral é camada por cima.
// ---------------------------------------------------------------------------

/** A partir deste nº de acertos a bola sai do eixo. */
export const ALTINHA_LATERAL_START_HITS = 4;
/** |bola| a partir daqui conta como fora do eixo (bônus ao buscar). */
export const ALTINHA_OFF_AXIS = 0.30;
/** Distância jogador↔bola até aqui = alcançou bem; acima, forçado. */
export const ALTINHA_REACH_OK = 0.30;
/** Acima daqui não alcança: erro mesmo com timing perfeito. */
export const ALTINHA_REACH_MAX = 0.55;
export const ALTINHA_LATERAL_BONUS = 1.25;
export const ALTINHA_FORCED_FACTOR = 0.5;
export const ALTINHA_POSTURE_START = 100;
export const ALTINHA_POSTURE_FORCED_COST = 18;
export const ALTINHA_POSTURE_MISS_COST = 10;
export const ALTINHA_POSTURE_UNREACHED_COST = 25;
export const ALTINHA_POSTURE_SEARCH_COST = 4;
export const ALTINHA_POSTURE_RECOVER_PERFECT = 6;
export const ALTINHA_POSTURE_RECOVER_GOOD = 3;
/** Postura ao quebrar: volta pra metade, combo recomeça. */
export const ALTINHA_POSTURE_BROKEN_RESET = 50;

export type AltinhaLateralGrade = 'centrado' | 'buscou' | 'forcado' | 'fora';

/**
 * Onde a próxima bola cai (-1 esquerda … 1 direita), determinístico pelos
 * acertos: 4 primeiros no eixo, depois sai de lado crescendo até 0,65 —
 * deslocamento curto, alcançável com um passo, nunca teleporte.
 */
export function ballOffsetForHits(hits: number): number {
  const safe = Math.max(0, Math.floor(hits) || 0);
  if (safe < ALTINHA_LATERAL_START_HITS) return 0;
  const magnitude = Math.min(0.65, 0.32 + Math.floor((safe - ALTINHA_LATERAL_START_HITS) / 4) * 0.08);
  const sign = [1, -1, -1, 1][safe % 4];
  return Math.round(sign * magnitude * 100) / 100;
}

function clampOffset(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(-1, Math.min(1, value));
}

/** Avalia o deslocamento: posição do jogador vs onde a bola caiu. */
export function evaluateLateral(ballOffset: number, playerOffset: number): AltinhaLateralGrade {
  const ball = clampOffset(ballOffset);
  const diff = Math.abs(clampOffset(playerOffset) - ball);
  if (!Number.isFinite(playerOffset) || diff > ALTINHA_REACH_MAX) return 'fora';
  if (diff > ALTINHA_REACH_OK) return 'forcado';
  return Math.abs(ball) >= ALTINHA_OFF_AXIS ? 'buscou' : 'centrado';
}

export interface AltinhaTimingState {
  score: number;
  combo: number;
  bestCombo: number;
  multiplier: number;
  lives: number;
  /** Toques certos (perfeito + bom). */
  hits: number;
  perfects: number;
  goods: number;
  misses: number;
  over: boolean;
  /** Postura 0–100: forçar de longe cobra; tocar centrado recupera. */
  posture: number;
  /** Onde a bola atual cai (-1…1); 0 = no eixo. */
  ballOffset: number;
  /** Bolas fora do eixo buscadas com sucesso. */
  lateralSaves: number;
  /** Toques forçados de longe (metade dos pontos, combo parado). */
  forcedHits: number;
}

export function createAltinhaGame(): AltinhaTimingState {
  return {
    score: 0,
    combo: 0,
    bestCombo: 0,
    multiplier: 1,
    lives: ALTINHA_START_LIVES,
    hits: 0,
    perfects: 0,
    goods: 0,
    misses: 0,
    over: false,
    posture: ALTINHA_POSTURE_START,
    ballOffset: ballOffsetForHits(0),
    lateralSaves: 0,
    forcedHits: 0,
  };
}

/** Multiplicador pelo combo: 1x até 4, 2x de 5–9, … teto de 5x aos 20. */
export function comboMultiplier(combo: number): number {
  if (combo <= 0) return 1;
  return Math.min(ALTINHA_MAX_MULTIPLIER, 1 + Math.floor(combo / 5));
}

/** Avalia o toque pela distância do anel à janela do alvo. */
export function evaluateTouch(distance: number): AltinhaHitGrade {
  const d = Math.abs(distance);
  if (!Number.isFinite(d)) return 'erro';
  if (d <= ALTINHA_PERFECT_WINDOW) return 'perfeito';
  if (d <= ALTINHA_GOOD_WINDOW) return 'bom';
  return 'erro';
}

/**
 * Duração do ciclo do anel conforme os acertos: acelera a cada toque certo
 * e estaciona no piso (nunca vira impossível no celular fraco).
 */
export function ringPeriodMs(hits: number): number {
  const safe = Math.max(0, Math.floor(hits) || 0);
  return Math.max(ALTINHA_MIN_PERIOD_MS, ALTINHA_START_PERIOD_MS - safe * 32);
}

export interface AltinhaTouchResult {
  state: AltinhaTimingState;
  grade: AltinhaHitGrade;
  pointsEarned: number;
  /** Como foi o deslocamento lateral neste toque. */
  lateral: AltinhaLateralGrade;
  /** Postura zerou neste toque: combo quebrou e postura voltou à metade. */
  postureBroken: boolean;
}

function applyMissTo(state: AltinhaTimingState, postureCost = ALTINHA_POSTURE_MISS_COST): AltinhaTimingState {
  const lives = Math.max(0, state.lives - 1);
  // Errou: a próxima bola cai no mesmo lugar (dá pra aprender o lado).
  return {
    ...state,
    combo: 0,
    multiplier: 1,
    lives,
    misses: state.misses + 1,
    over: lives <= 0,
    posture: Math.max(0, (state.posture ?? ALTINHA_POSTURE_START) - postureCost),
  };
}

/**
 * Aplica um toque na distância dada. Perfeito/bom somam pontos ×
 * multiplicador do combo novo; erro zera o combo e custa 1 vida.
 * `playerOffset` (onde o jogador tocou, -1…1) liga a camada lateral:
 * omitido = comportamento clássico centrado, pontos idênticos ao de antes.
 * Jogo encerrado ignora toques (sem farm depois do fim).
 */
export function applyTouch(
  state: AltinhaTimingState,
  distance: number,
  playerOffset?: number,
): AltinhaTouchResult {
  const ballOffset = state.ballOffset ?? ballOffsetForHits(state.hits);
  const lateral: AltinhaLateralGrade = playerOffset === undefined
    ? 'centrado'
    : evaluateLateral(ballOffset, playerOffset);
  if (state.over) return { state, grade: 'erro', pointsEarned: 0, lateral, postureBroken: false };
  const grade = evaluateTouch(distance);
  if (grade === 'erro') {
    return { state: applyMissTo(state), grade, pointsEarned: 0, lateral, postureBroken: false };
  }
  // Timing certo mas longe demais da bola: não alcançou.
  if (lateral === 'fora') {
    return {
      state: applyMissTo(state, ALTINHA_POSTURE_UNREACHED_COST),
      grade: 'erro',
      pointsEarned: 0,
      lateral,
      postureBroken: false,
    };
  }

  const forced = lateral === 'forcado';
  // Forçado mantém a bola viva mas o combo não sobe (ritmo quebrado).
  const combo = forced ? state.combo : state.combo + 1;
  const multiplier = comboMultiplier(combo);
  const base = grade === 'perfeito' ? ALTINHA_PERFECT_POINTS : ALTINHA_GOOD_POINTS;
  const factor = lateral === 'buscou'
    ? ALTINHA_LATERAL_BONUS
    : forced ? ALTINHA_FORCED_FACTOR : 1;
  const pointsEarned = Math.round(base * multiplier * factor);

  let posture = state.posture ?? ALTINHA_POSTURE_START;
  if (forced) posture -= ALTINHA_POSTURE_FORCED_COST;
  else if (lateral === 'buscou') posture -= ALTINHA_POSTURE_SEARCH_COST;
  else posture += grade === 'perfeito'
    ? ALTINHA_POSTURE_RECOVER_PERFECT
    : ALTINHA_POSTURE_RECOVER_GOOD;
  posture = Math.min(ALTINHA_POSTURE_START, posture);

  // Postura zerada: combo quebra, postura volta à metade — sem perder
  // vida nem os pontos deste toque.
  const postureBroken = posture <= 0;
  const hits = state.hits + 1;
  return {
    grade,
    pointsEarned,
    lateral,
    postureBroken,
    state: {
      ...state,
      score: state.score + pointsEarned,
      combo: postureBroken ? 0 : combo,
      bestCombo: Math.max(state.bestCombo, combo),
      multiplier: postureBroken ? 1 : multiplier,
      hits,
      perfects: state.perfects + (grade === 'perfeito' ? 1 : 0),
      goods: state.goods + (grade === 'bom' ? 1 : 0),
      posture: postureBroken ? ALTINHA_POSTURE_BROKEN_RESET : posture,
      ballOffset: ballOffsetForHits(hits),
      lateralSaves: (state.lateralSaves ?? 0) + (lateral === 'buscou' ? 1 : 0),
      forcedHits: (state.forcedHits ?? 0) + (forced ? 1 : 0),
    },
  };
}

/** O anel passou da janela sem toque: mesmo custo de um erro. */
export function applyTimeout(state: AltinhaTimingState): AltinhaTimingState {
  if (state.over) return state;
  return applyMissTo(state);
}

/** Recorde local: só sobe, nunca desce; diz se a partida bateu o recorde. */
export function updateRecord(
  record: number,
  score: number,
): { record: number; isNewRecord: boolean } {
  const safeRecord = Math.max(0, Math.floor(record) || 0);
  const safeScore = Math.max(0, Math.floor(score) || 0);
  return {
    record: Math.max(safeRecord, safeScore),
    isNewRecord: safeScore > safeRecord && safeScore > 0,
  };
}

// ---------------------------------------------------------------------------
// Desafio diário: mesma meta pra todo mundo no dia (determinístico por data,
// sem depender de recorde pessoal nem de servidor).
// ---------------------------------------------------------------------------

export type AltinhaDailyKind = 'pontos' | 'combo';

export interface AltinhaDailyChallenge {
  dateKey: string;
  kind: AltinhaDailyKind;
  target: number;
  label: string;
}

function hashKey(key: string): number {
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return hash;
}

/** Chave local do dia (YYYY-MM-DD) — o dia vira no fuso do jogador. */
export function altinhaDateKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function altinhaDailyChallenge(dateKey: string): AltinhaDailyChallenge {
  const hash = hashKey(`altinha-timing-${dateKey}`);
  const kind: AltinhaDailyKind = hash % 2 === 0 ? 'pontos' : 'combo';
  // Pontos: 1.200–3.200 (passo de 200). Combo: 10–20 seguidos.
  const target = kind === 'pontos'
    ? 1200 + (Math.floor(hash / 2) % 11) * 200
    : 10 + (Math.floor(hash / 2) % 11);
  const label = kind === 'pontos'
    ? `Fazer ${target.toLocaleString('pt-BR')} pontos numa partida`
    : `Chegar a ${target} de combo numa partida`;
  return { dateKey, kind, target, label };
}

export interface AltinhaRunResult {
  score: number;
  bestCombo: number;
}

export function dailyProgress(
  challenge: AltinhaDailyChallenge,
  result: AltinhaRunResult,
): { current: number; target: number; completed: boolean; percent: number } {
  const raw = challenge.kind === 'pontos' ? result.score : result.bestCombo;
  const current = Math.max(0, Math.floor(raw) || 0);
  return {
    current,
    target: challenge.target,
    completed: current >= challenge.target,
    percent: Math.min(100, Math.round((current / challenge.target) * 100)),
  };
}

// ---------------------------------------------------------------------------
// Anti-farm do dia: conclusão/recompensa só 1x por data. Repetir a meta no
// mesmo dia não acumula nada; no dia seguinte libera de novo.
// ---------------------------------------------------------------------------

export interface AltinhaDailyClaimState {
  lastCompletedDateKey: string | null;
  totalCompletions: number;
  totalReward: number;
}

export const EMPTY_DAILY_CLAIM: AltinhaDailyClaimState = {
  lastCompletedDateKey: null,
  totalCompletions: 0,
  totalReward: 0,
};

export function claimDailyReward(
  prev: AltinhaDailyClaimState,
  dateKey: string,
  completed: boolean,
): { state: AltinhaDailyClaimState; granted: boolean; reward: number } {
  if (!completed || prev.lastCompletedDateKey === dateKey) {
    return { state: prev, granted: false, reward: 0 };
  }
  return {
    granted: true,
    reward: ALTINHA_DAILY_REWARD,
    state: {
      lastCompletedDateKey: dateKey,
      totalCompletions: prev.totalCompletions + 1,
      totalReward: prev.totalReward + ALTINHA_DAILY_REWARD,
    },
  };
}

export function isDailyCompleted(
  claim: AltinhaDailyClaimState,
  dateKey: string,
): boolean {
  return claim.lastCompletedDateKey === dateKey;
}

// ---------------------------------------------------------------------------
// Compartilhamento: texto pronto (resultado + meta do dia + link). O envio
// é sempre ação do usuário no WhatsApp — nada de disparo automático.
// ---------------------------------------------------------------------------

export function altinhaShareText(input: {
  score: number;
  bestCombo: number;
  challenge?: AltinhaDailyChallenge | null;
  dailyCompleted?: boolean;
}): string {
  const score = Math.max(0, Math.floor(input.score) || 0);
  const combo = Math.max(0, Math.floor(input.bestCombo) || 0);
  const lines = [
    `⚽ Fiz ${score.toLocaleString('pt-BR')} pontos na Altinha do Bola na Rede (combo de ${combo})!`,
  ];
  if (input.challenge) {
    lines.push(input.dailyCompleted
      ? `✅ Meta de hoje cumprida: ${input.challenge.label.toLowerCase()}. Consegue bater?`
      : `🎯 Meta de hoje: ${input.challenge.label.toLowerCase()}. Consegue bater?`);
  } else {
    lines.push('Consegue bater?');
  }
  lines.push(ALTINHA_URL);
  return lines.join('\n');
}

export function altinhaWhatsAppUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
