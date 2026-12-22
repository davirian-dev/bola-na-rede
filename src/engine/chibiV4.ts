// Chibi Blender v4 (arte original, renderizada no PC do Davi, RX 6600).
// Sprites WebP pré-renderizados: celular fraco não processa 3D, só mostra
// imagem. Pacote por qualidade — Básico NÃO baixa nada (desenho em código),
// Equilibrado baixa o pacote 256 (~1,0 MB), Alto/Ultra o 384 (~1,6 MB),
// uma vez, com cache do navegador.
export const CHIBI_ACTIONS = ['corrida', 'truque', 'chute', 'comemoracao', 'equilibrio', 'piscar', 'respiracao',
  'embaixadinha', 'akka', 'cabecada', 'passe', 'carrinho', 'goleiro', 'bicicleta', 'tristeza'] as const;
/** Ações do lote Colab A100: pacote extras 384, só Alto/Ultra sob demanda. */
export const CHIBI_EXTRA_ACTIONS = ['embaixadinha', 'akka', 'cabecada', 'passe', 'carrinho', 'goleiro', 'bicicleta', 'tristeza'] as const;
export function isChibiExtraAction(action: ChibiAction): boolean {
  return (CHIBI_EXTRA_ACTIONS as readonly string[]).includes(action);
}
/** Sem o pacote extras (Básico/Equilibrado ou ainda baixando): ação base equivalente. */
export function chibiFallbackAction(action: ChibiAction): ChibiAction {
  switch (action) {
    case 'embaixadinha': case 'akka': case 'bicicleta': return 'truque';
    case 'cabecada': return 'truque';
    case 'passe': return 'corrida';
    case 'carrinho': case 'goleiro': return 'equilibrio';
    case 'tristeza': return 'respiracao';
    default: return action;
  }
}
export type ChibiAction = (typeof CHIBI_ACTIONS)[number];
export const CHIBI_FRAMES_PER_ACTION = 8;
/** Sola da chuteira no frame (bbox alpha medido: 643/768) — pé no chão. */
export const CHIBI_FOOT_Y = 643 / 768;
/** Topo da cabeça no frame (bbox alpha: ~104/768). */
export const CHIBI_HEAD_Y = 104 / 768;

export type ChibiPack = '256' | '384';
/** camera = rosto pra câmera (vitrine/altinha/goleiro); goal = costas pra câmera, encarando o gol no fundo. */
export type ChibiFacing = 'camera' | 'goal';
/** Ações renderizadas de costas (Blender, câmera atrás): corrida/truque/chute/respiração. */
export const CHIBI_BACK_ACTIONS = ['corrida', 'truque', 'chute', 'respiracao'] as const;
export function chibiBackAction(action: ChibiAction): ChibiAction {
  return (CHIBI_BACK_ACTIONS as readonly string[]).includes(action) ? action : 'respiracao';
}
/** Modos freestyle em que o jogador avança pro gol no fundo da tela. */
export function chibiFacingForFreestyle(mode: string): ChibiFacing {
  return ['embaixadinha', 'altinha', 'equilibrio'].includes(mode) ? 'camera' : 'goal';
}
/** Lance da partida: cobrador/atacante encara o gol; goleiro/defesa encara a câmera. */
export function chibiFacingForMoment(moment: string): ChibiFacing {
  return moment.startsWith('defense') || moment.startsWith('goalkeeper') ? 'camera' : 'goal';
}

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
  juggling?: boolean;
}

/** Ação + frame do chibi pelo estado do jogo; corrida presa à velocidade. */
export function chibiFrame(now: number, state: ChibiState, speedFactor = 1): { action: ChibiAction; index: number } {
  if (state.celebrating) return { action: 'comemoracao', index: Math.floor(now / 150) % 8 };
  if (state.shooting) return { action: 'chute', index: Math.floor(now / 95) % 8 };
  if (state.juggling) return { action: 'embaixadinha', index: Math.floor(now / 140) % 8 };
  if (state.balancing) return { action: 'equilibrio', index: Math.floor(now / 200) % 8 };
  if (state.tricking) return { action: 'truque', index: Math.floor(now / 120) % 8 };
  const cycleMs = 95 / Math.max(0.4, Math.min(2.2, speedFactor));
  return { action: 'corrida', index: Math.floor(now / cycleMs) % 8 };
}

export interface ChibiPose { dx: number; dy: number; rot: number; scaleX: number; scaleY: number }

/**
 * Amplificação procedural da pose: os frames do Blender são sutis demais
 * no tamanho do jogo (corrida quase idêntica frame a frame — Davi: "todos
 * movimentos são os mesmos"). Cada ação ganha silhueta própria: corrida
 * quica e inclina alternando, truque gira e salta, chute arqueia,
 * comemoração pula alto, equilíbrio balança.
 */
export function chibiPose(action: ChibiAction, index: number): ChibiPose {
  const t = (index % 8) / 8;
  const wave = Math.sin(t * Math.PI * 2);
  switch (action) {
    case 'corrida': return { dx: wave * 6, dy: -Math.abs(Math.sin(t * Math.PI * 2)) * 16, rot: wave * 0.10, scaleX: 1, scaleY: 1 - Math.abs(wave) * 0.03 };
    case 'truque': return { dx: wave * 10, dy: -Math.sin(t * Math.PI) * 34, rot: wave * 0.20, scaleX: 0.55 + Math.abs(Math.cos(t * Math.PI * 2)) * 0.45, scaleY: 1.04 };
    case 'chute': return { dx: wave * 6, dy: -Math.sin(t * Math.PI) * 12, rot: -0.14 + t * 0.28, scaleX: 1.05, scaleY: 0.97 };
    case 'comemoracao': return { dx: wave * 8, dy: -Math.abs(Math.sin(t * Math.PI * 2)) * 42, rot: wave * 0.13, scaleX: 1, scaleY: 1.05 };
    case 'equilibrio': return { dx: wave * 5, dy: 0, rot: wave * 0.09, scaleX: 1, scaleY: 1 };
    case 'embaixadinha': return { dx: wave * 6, dy: -Math.abs(Math.sin(t * Math.PI * 2)) * 20, rot: wave * 0.08, scaleX: 1, scaleY: 1 };
    case 'akka': return { dx: wave * 20, dy: -Math.sin(t * Math.PI) * 14, rot: wave * 0.18, scaleX: 1, scaleY: 0.98 };
    case 'cabecada': return { dx: 0, dy: -Math.sin(t * Math.PI) * 38, rot: Math.sin(t * Math.PI) * 0.15, scaleX: 1, scaleY: 1.03 };
    case 'passe': return { dx: wave * 6, dy: -Math.abs(wave) * 6, rot: -0.08 + t * 0.16, scaleX: 1.03, scaleY: 0.98 };
    case 'carrinho': return { dx: t * 26 - 13, dy: Math.sin(t * Math.PI) * 20, rot: Math.sin(t * Math.PI) * 0.28, scaleX: 1.06, scaleY: 0.92 };
    case 'goleiro': return { dx: wave * 22, dy: -Math.sin(t * Math.PI) * 30, rot: wave * 0.34, scaleX: 1.04, scaleY: 1 };
    case 'bicicleta': return { dx: 0, dy: -Math.sin(t * Math.PI) * 34, rot: -t * Math.PI * 0.9, scaleX: 1, scaleY: 1 };
    case 'tristeza': return { dx: 0, dy: Math.abs(wave) * 5, rot: wave * 0.04, scaleX: 0.97, scaleY: 0.93 };
    default: return { dx: 0, dy: wave * 2, rot: 0, scaleX: 1, scaleY: 1 };
  }
}

/** Prévia do Personalizar: respiração com piscada periódica. */
export function chibiPreviewFrame(now: number): { action: ChibiAction; index: number } {
  const cycle = Math.floor(now / 160) % 24;
  if (cycle >= 16) return { action: 'piscar', index: cycle - 16 };
  return { action: 'respiracao', index: cycle % 8 };
}

/** Ação do chibi em cada minijogo de momento da partida. */
export function chibiActionForMoment(moment: string): ChibiAction {
  if (moment === 'header_minigame') return 'cabecada';
  if (moment === 'dribble_minigame') return 'akka';
  if (['penalty_minigame', 'free_kick_minigame', 'long_shot_minigame', 'inside_box_minigame'].includes(moment)) return 'chute';
  if (moment === 'pass_minigame') return 'passe';
  if (moment === 'phaser_arena') return 'corrida';
  if (moment.startsWith('goalkeeper')) return 'goleiro';
  if (moment.startsWith('defense')) return 'carrinho';
  return 'respiracao';
}
