// Visual v2 — atlas pré-renderizado (PC) + camadas de cenário com parallax.
// Lógica pura/testável; o desenho fica nos componentes canvas.
export const ATLAS_FRAME_W = 192;
export const ATLAS_FRAME_H = 240;
export const ATLAS_FRAMES = 12;

export type PlayerExpression = 'focus' | 'grin' | 'joy';

/** Frames: 0–7 corrida, 8–9 truque, 10–11 comemoração. */
export function atlasFrame(now: number, state: { celebrating?: boolean; tricking?: boolean }): number {
  if (state.celebrating) return 10 + (Math.floor(now / 220) % 2);
  if (state.tricking) return 8 + (Math.floor(now / 160) % 2);
  return Math.floor(now / 85) % 8;
}

export function expressionFor(state: { celebrating?: boolean; tricking?: boolean; chain?: number }): PlayerExpression {
  if (state.celebrating) return 'joy';
  if (state.tricking || (state.chain ?? 0) >= 3) return 'grin';
  return 'focus';
}

/** Parallax: camada longe anda pouco, perto anda mais (px no canvas 560). */
export function parallaxOffset(playerX: number, layer: 'far' | 'mid' | 'near'): number {
  const factor = layer === 'far' ? 6 : layer === 'mid' ? 14 : 26;
  return Math.max(-factor, Math.min(factor, -playerX * factor));
}

/** Orçamento de partículas por qualidade (Básico = 0, leve de verdade). */
export function particleBudget(qualityId: string, chain = 0): number {
  const base = qualityId === 'ultra' ? 42 : qualityId === 'alto' ? 24 : qualityId === 'equilibrado' ? 10 : 0;
  return base + (base > 0 ? Math.min(18, chain * 3) : 0);
}

/** Pontos de textura determinísticos (mesma seed = mesmo chão, sem flicker). */
export function texturePoints(seed: string, count: number): { x: number; y: number; r: number; light: boolean }[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  const rnd = () => { h = Math.imul(h ^ (h >>> 15), 2246822519); h ^= h >>> 13; return ((h >>> 0) % 10000) / 10000; };
  return Array.from({ length: count }, () => ({ x: rnd(), y: rnd(), r: 0.6 + rnd() * 1.7, light: rnd() > 0.5 }));
}

/** Sombra longa da hora dourada: comprimento por altura do objeto. */
export function longShadow(heightPx: number, qualityId: string): { dx: number; alpha: number } {
  if (qualityId === 'basico') return { dx: 0, alpha: 0.22 };
  const k = qualityId === 'ultra' ? 0.85 : qualityId === 'alto' ? 0.65 : 0.4;
  return { dx: heightPx * k, alpha: 0.3 };
}
