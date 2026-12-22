// Boneco da Altinha: lógica pura de perseguição/ação (sem DOM).
// O boneco busca a bola fora do eixo (esquerda/direita), inclina na
// corrida e reage ao toque — a página só aplica transform no rAF do anel.
import type { AltinhaHitGrade, AltinhaLateralGrade } from './altinhaTiming';
import type { ChibiAction } from './chibiV4';

/** Deslocamento máximo da bola/boneco em px (mesmo eixo do anel alvo). */
export const ALTINHA_BONECO_RANGE_PX = 92;

export interface BonecoStep {
  /** Posição horizontal atual em px (0 = centro). */
  x: number;
  /** Inclinação em graus na direção da busca. */
  tiltDeg: number;
  /** true quando ainda está correndo atrás da bola. */
  chasing: boolean;
  /** Lado pra onde o boneco está virado. */
  facing: 1 | -1;
}

/**
 * Um passo da perseguição: lerp exponencial independente de fps.
 * dt limitado pra aba oculta não teleportar o boneco.
 */
export function stepBoneco(currentX: number, ballOffset: number, dtMs: number): BonecoStep {
  const target = Math.max(-1, Math.min(1, ballOffset)) * ALTINHA_BONECO_RANGE_PX;
  const dt = Math.max(0, Math.min(dtMs, 50));
  const factor = 1 - Math.exp(-dt / 110); // ~chega em 300ms, sem passar do ponto
  const x = currentX + (target - currentX) * factor;
  const gap = target - x;
  return {
    x,
    tiltDeg: Math.max(-10, Math.min(10, gap * 0.12)),
    chasing: Math.abs(gap) > 6,
    facing: gap < -2 ? -1 : 1,
  };
}

/** Altura da bola no ciclo: sobe no início, desce pro toque (scale=1). */
export function altinhaBallDropY(ringScale: number): number {
  return Math.max(-52, Math.min(30, (1 - ringScale) * 62));
}

/** Ação do boneco conforme o resultado do toque. */
export function bonecoActionForFeedback(
  grade: AltinhaHitGrade | 'timeout',
  lateral?: AltinhaLateralGrade,
): ChibiAction {
  if (grade === 'perfeito') return 'comemoracao';
  if (grade === 'bom') return lateral === 'buscou' ? 'truque' : 'embaixadinha';
  if (grade === 'timeout' || lateral === 'fora') return 'tristeza';
  return 'equilibrio';
}
