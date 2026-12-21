// ==============================================================================
// BOLA NA REDE: ALTINHA TIMING (src/engine/altinhaTiming.ts)
// Jogo de timing leve da rota /altinha-3d: um anel encolhe em direção ao
// anel alvo e o jogador toca quando os dois coincidem. Lógica pura e
// testável (sem DOM, sem three) — roda inclusive na qualidade Básico sem
// baixar pacote pesado. A roda 3D mocap continua como extra opcional.
// ==============================================================================

export const ALTINHA_URL = 'https://bolanarede.davirian.live/altinha-3d';

/** Distância normalizada do anel ao alvo: 0 = coincidem, 1 = um raio fora. */
export const ALTINHA_PERFECT_WINDOW = 0.08;
export const ALTINHA_GOOD_WINDOW = 0.22;
export const ALTINHA_START_LIVES = 3;
export const ALTINHA_PERFECT_POINTS = 100;
export const ALTINHA_GOOD_POINTS = 50;
export const ALTINHA_MAX_MULTIPLIER = 5;
/** Ciclo do anel (ms) no começo e no teto de velocidade. */
export const ALTINHA_START_PERIOD_MS = 1500;
export const ALTINHA_MIN_PERIOD_MS = 620;
/** Recompensa simbólica do desafio diário, resgatável 1x por dia. */
export const ALTINHA_DAILY_REWARD = 100;

export type AltinhaHitGrade = 'perfeito' | 'bom' | 'erro';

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
}

function applyMissTo(state: AltinhaTimingState): AltinhaTimingState {
  const lives = Math.max(0, state.lives - 1);
  return {
    ...state,
    combo: 0,
    multiplier: 1,
    lives,
    misses: state.misses + 1,
    over: lives <= 0,
  };
}

/**
 * Aplica um toque na distância dada. Perfeito/bom somam pontos ×
 * multiplicador do combo novo; erro zera o combo e custa 1 vida.
 * Jogo encerrado ignora toques (sem farm depois do fim).
 */
export function applyTouch(state: AltinhaTimingState, distance: number): AltinhaTouchResult {
  if (state.over) return { state, grade: 'erro', pointsEarned: 0 };
  const grade = evaluateTouch(distance);
  if (grade === 'erro') return { state: applyMissTo(state), grade, pointsEarned: 0 };

  const combo = state.combo + 1;
  const multiplier = comboMultiplier(combo);
  const base = grade === 'perfeito' ? ALTINHA_PERFECT_POINTS : ALTINHA_GOOD_POINTS;
  const pointsEarned = base * multiplier;
  return {
    grade,
    pointsEarned,
    state: {
      ...state,
      score: state.score + pointsEarned,
      combo,
      bestCombo: Math.max(state.bestCombo, combo),
      multiplier,
      hits: state.hits + 1,
      perfects: state.perfects + (grade === 'perfeito' ? 1 : 0),
      goods: state.goods + (grade === 'bom' ? 1 : 0),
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
