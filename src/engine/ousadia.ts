// ==============================================================================
// BOLA NA REDE — OUSADIA + GAMEBREAKER no lance decisivo
// Barra que enche com drible limpo (gesto swipe ou botões, mesma regra) e
// execução limpa; cheia, libera o Gamebreaker: chute especial com bônus
// limitado resolvido pela MESMA física do lance (resolveMoment) — goleiro
// ainda defende, trave e pra fora continuam possíveis. Sem gol garantido.
// Visual reaproveita sprites existentes: corte/replay com 'akka'/'bicicleta'
// (extras Mixamo retarget, só Alto/Ultra; fallback autoral 'truque') e o
// cobrador de costas com 'truque'/'chute' do pacote autoral. Zero asset novo,
// Básico não baixa nada (desenho em código, como no resto do lance).
// Determinístico pela seed do lance: fechar/abrir não rerrola o drible.
// ==============================================================================

import { MOMENT_TYPES, resolveMoment, seededRng, type MomentInput, type MomentResult } from './momentPhysics';
import type { ChibiAction } from './chibiV4';

export const OUSADIA_MAX = 100;
/** Barra cheia = Gamebreaker liberado (consome a barra inteira ao usar). */
export const GAMEBREAKER_COST = OUSADIA_MAX;
/** Ganhos: drible limpo é a via principal; execução limpa completa. */
export const OUSADIA_GAIN = {
  dribbleClean: 34,
  dribbleHat: 42, // chapéu limpo vale mais: é o gesto mais difícil
  dribbleScrappy: 14,
  dribbleLost: -10,
  goalClean: 16,
  goal: 10,
  passClean: 10,
  pass: 6,
} as const;

/** Save antigo sem o campo (ou valor corrompido) = barra vazia, sem quebrar. */
export function normalizeOusadia(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(OUSADIA_MAX, Math.round(value)));
}

export function addOusadia(current: unknown, delta: number): number {
  return normalizeOusadia(normalizeOusadia(current) + (Number.isFinite(delta) ? delta : 0));
}

export function canGamebreaker(bar: unknown): boolean {
  return normalizeOusadia(bar) >= GAMEBREAKER_COST;
}

/** Ganho da barra pela execução do lance (independente do drible). */
export function ousadiaGainForMoment(result: Pick<MomentResult, 'outcome' | 'success' | 'executionQuality'>): number {
  if (!result.success) return 0;
  const clean = result.executionQuality >= 65;
  if (result.outcome === 'goal') return clean ? OUSADIA_GAIN.goalClean : OUSADIA_GAIN.goal;
  return clean ? OUSADIA_GAIN.passClean : OUSADIA_GAIN.pass;
}

// ---------------------------------------------------------------------------
// Gesto do drible: swipe classificado ou botões — os dois caem aqui
// ---------------------------------------------------------------------------

export type DribbleGesture = 'esquerda' | 'direita' | 'chapeu';
/** Para onde o marcador está inclinado (lido na cena: ele pende pra um lado). */
export type DefenderLean = 'esquerda' | 'direita';

export const DRIBBLE_GESTURES: { id: DribbleGesture; label: string; hint: string }[] = [
  { id: 'esquerda', label: '◀ Cortar pra esquerda', hint: 'Swipe pra esquerda ou botão' },
  { id: 'chapeu', label: '▲ Chapéu', hint: 'Swipe pra cima: mais difícil, enche mais a barra' },
  { id: 'direita', label: 'Cortar pra direita ▶', hint: 'Swipe pra direita ou botão' },
];

/**
 * Classifica o swipe (px na tela). Curto demais ou diagonal ambígua = null
 * (não conta como gesto, igual ao toque acidental que não chuta).
 */
export function classifyDribbleSwipe(dx: number, dy: number): DribbleGesture | null {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (Math.max(ax, ay) < 36) return null;
  if (dy < 0 && ay > ax * 1.25) return 'chapeu';
  if (ax > ay * 1.25) return dx < 0 ? 'esquerda' : 'direita';
  return null;
}

/** Inclinação do marcador derivada da seed do lance (anti-reroll). */
export function defenderLean(seed: string | number, attempt = 0): DefenderLean {
  return seededRng(`ousadia-lean:${seed}:${attempt}`)() < 0.5 ? 'esquerda' : 'direita';
}

export type DribbleOutcome = 'limpo' | 'sufoco' | 'desarmado';

export interface DribbleResult {
  outcome: DribbleOutcome;
  gesture: DribbleGesture;
  lean: DefenderLean;
  /** Delta aplicado na barra (já limitado pelo teto/piso na aplicação). */
  ousadiaDelta: number;
  /** Combo p/ o chute seguinte: limpo reduz o erro, desarmado pressiona. */
  comboBonus: number;
  pressureFactor: number;
  label: string;
}

/**
 * Resolve o drible antes do lance. Cortar contra a inclinação do marcador é
 * a leitura certa; cortar pra cima dele é teimosia; chapéu ignora a
 * inclinação mas exige mais técnica. Atributo de drible x OVR do marcador
 * deslocam a chance — craque passa quase sempre limpo, perna de pau apanha,
 * mas ninguém tem 100% (nem 0%).
 */
export function evaluateDribble(input: {
  gesture: DribbleGesture;
  seed: string | number;
  attempt?: number;
  dribbling: number;
  opponentOverall?: number;
}): DribbleResult {
  const lean = defenderLean(input.seed, input.attempt ?? 0);
  const skill = Math.max(30, Math.min(99, input.dribbling || 65));
  const opponent = Math.max(40, Math.min(99, input.opponentOverall ?? 70));
  const edge = (skill - opponent) / 100; // -0,69 .. +0,59

  let cleanChance: number;
  let lostChance: number;
  if (input.gesture === 'chapeu') {
    cleanChance = 0.42 + edge * 0.55;
    lostChance = 0.3 - edge * 0.4;
  } else if (input.gesture !== lean) {
    cleanChance = 0.68 + edge * 0.5;
    lostChance = 0.1 - edge * 0.25;
  } else {
    cleanChance = 0.3 + edge * 0.5;
    lostChance = 0.42 - edge * 0.35;
  }
  cleanChance = Math.max(0.08, Math.min(0.92, cleanChance));
  lostChance = Math.max(0.03, Math.min(0.85, lostChance));

  const roll = seededRng(`ousadia-drible:${input.seed}:${input.attempt ?? 0}:${input.gesture}`)();
  const outcome: DribbleOutcome = roll < cleanChance ? 'limpo' : roll > 1 - lostChance ? 'desarmado' : 'sufoco';

  if (outcome === 'limpo') {
    return {
      outcome, gesture: input.gesture, lean,
      ousadiaDelta: input.gesture === 'chapeu' ? OUSADIA_GAIN.dribbleHat : OUSADIA_GAIN.dribbleClean,
      comboBonus: 1, pressureFactor: 1,
      label: input.gesture === 'chapeu'
        ? 'CHAPÉU LIMPO! O marcador ficou procurando a bola.'
        : 'Drible limpo! Cortou contra a inclinação e deixou o marcador no chão.',
    };
  }
  if (outcome === 'sufoco') {
    return {
      outcome, gesture: input.gesture, lean,
      ousadiaDelta: OUSADIA_GAIN.dribbleScrappy,
      comboBonus: 0, pressureFactor: 1.1,
      label: 'Passou no sufoco, trombando. A jogada segue, mas sem brilho.',
    };
  }
  return {
    outcome, gesture: input.gesture, lean,
    ousadiaDelta: OUSADIA_GAIN.dribbleLost,
    comboBonus: 0, pressureFactor: 1.35,
    label: 'Desarmado no drible! Sobrou o chute no desespero, sob pressão.',
  };
}

// ---------------------------------------------------------------------------
// Gamebreaker: bônus limitado sobre a física normal — nunca gol garantido
// ---------------------------------------------------------------------------

/** Bônus de atributo do Gamebreaker (teto 99 aplicado na resolução). */
export const GAMEBREAKER_ATTRIBUTE_BONUS = 12;
/** Pontos do lance multiplicados quando o Gamebreaker entra/chega. */
export const GAMEBREAKER_POINTS_MULTIPLIER = 1.5;

export interface GamebreakerResult {
  result: MomentResult;
  /** Barra depois de usar (consumida por inteiro). */
  ousadiaAfter: number;
}

/**
 * Só chute vira Gamebreaker. O bônus entra como atributo maior + combo de
 * execução limpa; mira errada continua pra fora e goleiro bom ainda defende.
 */
export function resolveGamebreaker(input: MomentInput & { ousadiaBar: unknown }): GamebreakerResult | null {
  if (!canGamebreaker(input.ousadiaBar)) return null;
  if (MOMENT_TYPES[input.typeId].kind !== 'shot') return null;
  const momentInput: MomentInput = { ...input };
  delete (momentInput as { ousadiaBar?: unknown }).ousadiaBar;
  const base = resolveMoment({
    ...momentInput,
    attribute: Math.min(99, (momentInput.attribute || 65) + GAMEBREAKER_ATTRIBUTE_BONUS),
    combo: Math.max(1, momentInput.combo ?? 0),
  });
  const result: MomentResult = {
    ...base,
    points: Math.round(base.points * GAMEBREAKER_POINTS_MULTIPLIER),
    ratingBonus: base.success ? Math.min(0.8, base.ratingBonus + 0.2) : base.ratingBonus,
    label: base.outcome === 'goal'
      ? `GAMEBREAKER! ${base.label}`
      : `Gamebreaker tentado — ${base.label.charAt(0).toLowerCase()}${base.label.slice(1)}`,
  };
  return { result, ousadiaAfter: 0 };
}

// ---------------------------------------------------------------------------
// Sprite reaproveitado (sem asset novo)
// ---------------------------------------------------------------------------

/**
 * Ação do corte/replay (câmera de frente): 'akka'/'bicicleta' são os extras
 * Mixamo retarget (Alto/Ultra; nos demais pacotes o ChibiCharacter cai pro
 * 'truque' autoral sozinho). De costas (cena principal) só existem
 * corrida/truque/chute/respiração — o cobrador usa 'truque' no drible e
 * 'chute' no Gamebreaker, nunca uma ação que degrade pra respiração.
 */
export function ousadiaReplayAction(kind: DribbleGesture | 'gamebreaker'): ChibiAction {
  return kind === 'gamebreaker' || kind === 'chapeu' ? 'bicicleta' : 'akka';
}
export function ousadiaSceneAction(kind: DribbleGesture | 'gamebreaker'): ChibiAction {
  return kind === 'gamebreaker' ? 'chute' : 'truque';
}
