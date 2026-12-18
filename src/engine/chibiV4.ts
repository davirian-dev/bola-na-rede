// Chibi Blender v4 (arte original, renderizada no PC do Davi, RX 6600).
// Sprites WebP pré-renderizados: celular fraco não processa 3D, só mostra
// imagem. Pacote por qualidade — Básico NÃO baixa nada (desenho em código),
// Equilibrado baixa o pacote 256 (~1,0 MB), Alto/Ultra o 384 (~1,6 MB),
// uma vez, com cache do navegador.
export const CHIBI_ACTIONS = ['corrida', 'truque', 'chute', 'comemoracao', 'equilibrio', 'piscar', 'respiracao'] as const;
export type ChibiAction = (typeof CHIBI_ACTIONS)[number];
export const CHIBI_FRAMES_PER_ACTION = 8;
/** Sola da chuteira no frame (bbox alpha medido: 643/768) — pé no chão. */
export const CHIBI_FOOT_Y = 643 / 768;
/** Topo da cabeça no frame (bbox alpha: ~104/768). */
export const CHIBI_HEAD_Y = 104 / 768;

export type ChibiPack = '256' | '384';

/** Qualidade resolvida -> pacote. Básico retorna null: zero download. */
export function chibiPackForQuality(qualityId: string): ChibiPack | null {
  if (qualityId === 'basico') return null;
  if (qualityId === 'equilibrado') return '256';
  return '384'; // alto | ultra
}

export function chibiFramePath(pack: ChibiPack, action: ChibiAction, index: number): string {
  const i = ((index % CHIBI_FRAMES_PER_ACTION) + CHIBI_FRAMES_PER_ACTION) % CHIBI_FRAMES_PER_ACTION;
  return `/chibi/${pack}/${action}_${i}.webp`;
}

export interface ChibiState {
  celebrating?: boolean;
  tricking?: boolean;
  balancing?: boolean;
  shooting?: boolean;
}

/** Ação + frame do chibi pelo estado do jogo; corrida presa à velocidade. */
export function chibiFrame(now: number, state: ChibiState, speedFactor = 1): { action: ChibiAction; index: number } {
  if (state.celebrating) return { action: 'comemoracao', index: Math.floor(now / 180) % 8 };
  if (state.shooting) return { action: 'chute', index: Math.floor(now / 110) % 8 };
  if (state.balancing) return { action: 'equilibrio', index: Math.floor(now / 200) % 8 };
  if (state.tricking) return { action: 'truque', index: Math.floor(now / 140) % 8 };
  const cycleMs = 95 / Math.max(0.4, Math.min(2.2, speedFactor));
  return { action: 'corrida', index: Math.floor(now / cycleMs) % 8 };
}

/** Prévia do Personalizar: respiração com piscada periódica. */
export function chibiPreviewFrame(now: number): { action: ChibiAction; index: number } {
  const cycle = Math.floor(now / 160) % 24;
  if (cycle >= 16) return { action: 'piscar', index: cycle - 16 };
  return { action: 'respiracao', index: cycle % 8 };
}
