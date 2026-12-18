// Visual v3 limpo — personagem v3 refeito (aprovado por Davi), atlas 24 frames
// com personalização por recolor de placeholders + overlays cabelo/barba/tattoo.
// Lógica pura/testável; desenho e composite ficam no componente canvas.
import type { PlayerCustomization } from './freestyle';

export const V3_FRAME_W = 240;
export const V3_FRAME_H = 320;
export const V3_FRAMES = 24;
/** Linha do pé no frame (sola da chuteira) — contato com o chão sem flutuar. */
export const V3_FOOT_Y = 306;

export type V3State = { celebrating?: boolean; tricking?: boolean; kicking?: boolean; balancing?: boolean };

/**
 * Frame do atlas v3: 0–11 corrida, 12–15 truque, 16–19 chute, 20–23 comemoração.
 * Corrida presa à velocidade real (speedFactor): pé não desliza no chão —
 * cenário rápido/chain acelera o ciclo junto com o avanço.
 */
export function atlasFrameV3(now: number, state: V3State, speedFactor = 1): number {
  if (state.celebrating) return 20 + (Math.floor(now / 220) % 4);
  if (state.kicking) return 16 + (Math.floor(now / 130) % 4);
  if (state.tricking || state.balancing) return 12 + (Math.floor(now / 170) % 4);
  const cycleMs = 85 / Math.max(0.4, Math.min(2.2, speedFactor));
  return Math.floor(now / cycleMs) % 12;
}

export function expressionV3(state: V3State): 'focus' | 'grin' | 'effort' | 'joy' {
  if (state.celebrating) return 'joy';
  if (state.kicking) return 'effort';
  if (state.tricking || state.balancing) return 'grin';
  return 'focus';
}

/**
 * Âncora do pé de apoio/contato no frame (normalizado 0–1), espelhando a
 * geometria do gerador (scripts/generate-visual-v3-clean.py). A bola cola
 * aqui: contato pé/bola em corrida, truque, chute e equilíbrio.
 */
export function footAnchor(frame: number): { x: number; y: number; planted: boolean } {
  const cx = 120;
  if (frame < 12) {
    const t = (frame / 12) * Math.PI * 2;
    // Pé direito planta quando sin(t+π) está no extremo dianteiro.
    const swingR = Math.sin(t + Math.PI);
    const ankleR = cx + 28 + swingR * 30;
    const ankleL = cx - 28 + Math.sin(t) * 30;
    const useRight = swingR >= Math.sin(t);
    return { x: (useRight ? ankleR : ankleL) / V3_FRAME_W, y: V3_FOOT_Y / V3_FRAME_H, planted: true };
  }
  if (frame < 16) { // truque: joelho alto alterna, bola no pé levantado
    const upRight = (frame - 12) % 2 === 0;
    return { x: (cx + (upRight ? 40 : -40)) / V3_FRAME_W, y: (292 - 52 + 12) / V3_FRAME_H, planted: false };
  }
  if (frame < 20) { // chute: impacto no frame 18
    const kick = [0, 0.4, 1, 0.7][frame - 16];
    return { x: (cx + 28 + [ -0.9, -0.4, 0.9, 0.5][frame - 16] * 30) / V3_FRAME_W, y: (292 - kick * 58 + 12) / V3_FRAME_H, planted: frame === 16 };
  }
  return { x: 0.5, y: V3_FOOT_Y / V3_FRAME_H, planted: true };
}

/** Altura da bola (0 = no pé/chão) sincronizada com o ciclo — sem flutuar solta. */
export function ballLiftV3(now: number, state: V3State, speedFactor = 1): number {
  if (state.balancing) return 0.32 + Math.abs(Math.sin(now / 340)) * 0.1;
  if (state.tricking) return 0.24 + Math.abs(Math.sin(now / 170 * Math.PI)) * 0.22;
  if (state.kicking) { const k = Math.floor(now / 130) % 4; return [0, 0.1, 0.55, 0.8][k]; }
  if (state.celebrating) return 0;
  // Corrida: bola quica no ritmo do passo, toca o chão a cada plantada.
  const cycleMs = 85 / Math.max(0.4, Math.min(2.2, speedFactor));
  return Math.abs(Math.sin((now / cycleMs / 12) * Math.PI * 2)) * 0.14;
}

/**
 * Hitbox do jogador alinhada ao corpo desenhado: sprite ~118px em canvas 560,
 * tronco ~64px => meia-largura 32px; eixo x do jogo = 0.34*560=190px/unidade
 * => 32/190 ≈ 0.17. É o mesmo raio da colisão com cone/boneco (0.17).
 */
export const PLAYER_HITBOX = 0.17;
export function hitboxMatchesSprite(spriteWidthPx = 118, canvasW = 560): number {
  const torsoHalfPx = spriteWidthPx * 0.27;
  return torsoHalfPx / (0.34 * canvasW);
}

// Placeholders do gerador (RGB) -> cor da personalização.
export const V3_PLACEHOLDERS: Record<string, keyof PlayerCustomization | 'stripe' | 'root'> = {
  '198,134,66': 'skin',       // pele
  '166,106,50': 'skin',       // pele sombra (escurecida na recolor)
  '32,36,46': 'hairColor',    // cabelo
  '96,108,132': 'hairColor',  // cabelo brilho (clareado)
  '42,46,56': 'hairColor',    // barba
  '22,163,74': 'shirtColor',  // camisa
  '15,122,56': 'shirtColor',  // camisa sombra
  '17,24,39': 'shortsColor',
  '250,204,21': 'socksColor',
  '249,115,22': 'bootsColor',
  '253,224,71': 'stripe',
  '58,44,32': 'root',         // raiz escura do platinado (fixa, não tinge)
};
const SHADE_KEYS = new Set(['166,106,50', '15,122,56']);
const LIGHT_KEYS = new Set(['96,108,132']);

export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const v = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}
export function shadeRgb([r, g, b]: [number, number, number], factor: number): [number, number, number] {
  return [Math.min(255, Math.round(r * factor)), Math.min(255, Math.round(g * factor)), Math.min(255, Math.round(b * factor))];
}

/** Mapa placeholder->RGB final da personalização (puro, testável). */
export function recolorMap(custom: PlayerCustomization): Map<string, [number, number, number]> {
  const map = new Map<string, [number, number, number]>();
  for (const [key, field] of Object.entries(V3_PLACEHOLDERS)) {
    const hex = field === 'stripe' ? '#fde047' : field === 'root' ? '#3a2c20' : String(custom[field] ?? '#16a34a');
    let rgb = hexToRgb(hex);
    if (SHADE_KEYS.has(key)) rgb = shadeRgb(rgb, 0.78);
    if (LIGHT_KEYS.has(key)) rgb = shadeRgb(rgb, 1.9);
    map.set(key, rgb);
  }
  return map;
}

/** Escala do sprite por corpo/altura da personalização (sem deformar hitbox x). */
export function spriteScale(custom: PlayerCustomization): { x: number; y: number } {
  const bodyX = custom.body === 'leve' ? 0.92 : custom.body === 'forte' ? 1.1 : 1;
  const heightY = Math.max(0.9, Math.min(1.12, custom.heightCm / 178));
  return { x: bodyX, y: heightY };
}

export const HAIR_STYLES_V3 = ['curto', 'fade', 'cacheado', 'platinado', 'moicano', 'coque', 'tranca', 'tranca nagô', 'dread', 'mullet', 'risco na sobrancelha', 'longo', 'careca', 'black power', 'topete', 'raspado', 'franja'] as const;
export function hairStyleV3(style: string): string {
  return (HAIR_STYLES_V3 as readonly string[]).includes(style) ? style : 'cacheado';
}
/** Nome do estilo -> chave do atlas gerado. */
export function hairAssetKey(style: string): string {
  const map: Record<string, string> = {
    curto: 'CURTO', fade: 'FADE', cacheado: 'CACHEADO', platinado: 'PLATINADO', moicano: 'MOICANO',
    coque: 'COQUE', tranca: 'TRANCA', 'tranca nagô': 'TRANCA_NAGO', dread: 'DREAD', mullet: 'MULLET',
    'risco na sobrancelha': 'RISCO', longo: 'LONGO', careca: 'CARECA',
    'black power': 'BLACK_POWER', topete: 'TOPETE', raspado: 'RASPADO', franja: 'FRANJA',
  };
  return map[hairStyleV3(style)] ?? 'CACHEADO';
}
export function beardAssetKey(style: string): string | null {
  const map: Record<string, string> = { cheia: 'CHEIA', aparada: 'APARADA', cavanhaque: 'CAVANHAQUE', bigode: 'BIGODE', costeletas: 'COSTELETAS', sombreada: 'SOMBREADA' };
  return map[style] ?? null;
}
