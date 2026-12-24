// Contrato rua/X1 (aprovado por Davi): FSM do jogador e do defensor,
// buffer de input 120ms, telegraph antes do bote, hype/Gamebreaker e
// fixed timestep. Logica pura, sem React/canvas.

export type PlayerFsm = 'parado' | 'conduzindo' | 'driblando' | 'chutando' | 'desarmado' | 'comemorando' | 'fim';
export type DefenderFsm = 'perseguindo' | 'telegraph' | 'bote' | 'recuperando';

export const INPUT_BUFFER_MS = 120;
export const TELEGRAPH_MS = 450;
/** Equilibrio Arena 24/12 (sim 5 mil partidas/ator, seed fixa): avanco do duelo x2.2
 *  (ataque ~32s em vez de ~70s; meta 3 gols em 90s alcancavel), defensor persegue
 *  0.80/s, telegraph 450ms persiste durante invulneravel (spam de SKILL nao apaga
 *  o aviso), bote so com |dist|<0.11 e sem invulneravel. Mediano simulado: vitoria
 *  50,5%, 3 gols 27,7%; spam 75,2% (abaixo do forte 99,8%); antes 3 gols 0%. */
export const DUEL_Z_MULT = 2.2;
export const DEFENDER_CHASE_PER_S = 0.8;
export const TACKLE_RADIUS = 0.11;
export const SKILL_INVULN_MS = 400;
export const FIXED_STEP_S = 1 / 60;
export const HYPE_MAX = 100;

export interface BufferedInput<T> { value: T; atMs: number }
/** Guarda o input mais recente; ele vale se executado ate 120ms depois. */
export function bufferInput<T>(prev: BufferedInput<T> | null, value: T, nowMs: number): BufferedInput<T> {
  void prev;
  return { value, atMs: nowMs };
}
export function takeBuffered<T>(buf: BufferedInput<T> | null, nowMs: number): T | null {
  if (!buf) return null;
  return nowMs - buf.atMs <= INPUT_BUFFER_MS ? buf.value : null;
}

/** Acumulador de timestep fixo: fisica igual em 60/90/120Hz. */
export function fixedSteps(accS: number, frameDtS: number): { steps: number; accS: number; dtS: number } {
  const total = Math.min(0.25, accS + Math.max(0, frameDtS));
  const steps = Math.floor(total / FIXED_STEP_S);
  return { steps, accS: total - steps * FIXED_STEP_S, dtS: steps * FIXED_STEP_S };
}

export function playerFsm(input: {
  started: boolean; finished: boolean; tricking: boolean; shooting: boolean;
  tackledAgoMs: number; goalAgoMs: number; moving: boolean;
}): PlayerFsm {
  if (input.finished) return 'fim';
  if (input.goalAgoMs < 1200) return 'comemorando';
  if (input.tackledAgoMs < 900) return 'desarmado';
  if (input.shooting) return 'chutando';
  if (input.tricking) return 'driblando';
  if (input.started && input.moving) return 'conduzindo';
  return 'parado';
}

/**
 * Defensor: persegue, avisa (telegraph 450ms, jogador pode driblar),
 * so entao da o bote; depois recupera. Sem desarme instantaneo invisivel.
 */
export function defenderFsm(input: {
  distX: number; z: number; invulnerable: boolean;
  telegraphUntilMs: number; recoverUntilMs: number; nowMs: number;
}): { state: DefenderFsm; telegraphUntilMs: number; canTackle: boolean } {
  const { distX, z, invulnerable, nowMs } = input;
  if (nowMs < input.recoverUntilMs) return { state: 'recuperando', telegraphUntilMs: 0, canTackle: false };
  const inRange = z > 0.35 && z < 0.92 && Math.abs(distX) < 0.2;
  if (!inRange) return { state: 'perseguindo', telegraphUntilMs: 0, canTackle: false };
  if (!input.telegraphUntilMs) {
    return { state: 'telegraph', telegraphUntilMs: nowMs + TELEGRAPH_MS, canTackle: false };
  }
  if (nowMs < input.telegraphUntilMs) {
    return { state: 'telegraph', telegraphUntilMs: input.telegraphUntilMs, canTackle: false };
  }
  return {
    state: 'bote', telegraphUntilMs: input.telegraphUntilMs,
    canTackle: Math.abs(distX) < TACKLE_RADIUS && !invulnerable,
  };
}

/** Hype: truque variado/perto do defensor enche; repetir e tempo esfriam. */
export function hypeGain(input: { repeated: boolean; nearDefender: boolean; chain: number }): number {
  if (input.repeated) return 2;
  return 9 + (input.nearDefender ? 7 : 0) + Math.min(6, input.chain);
}
export function hypeDecay(hype: number, dtS: number, active: boolean): number {
  if (active) return Math.max(0, hype - dtS * 22);
  return Math.max(0, hype - dtS * 3.5);
}
export function gamebreakerReady(hype: number): boolean { return hype >= HYPE_MAX; }
/** Bonus de chute com Gamebreaker cheio (consome a barra). */
export function gamebreakerShotBonus(hype: number): number { return gamebreakerReady(hype) ? 0.16 : 0; }
