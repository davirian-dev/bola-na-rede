// Paper-doll 512x1024 — camadas alinhadas em (0,0), multiply tint
// preservando a sombra grayscale, tatuagem multiply+alpha, piscar e
// respiração. Lógica pura/testável; desenho fica no componente canvas.
// Partes geradas por scripts/extract_parts.py em public/paper-doll/.
import type { PlayerCustomization } from './freestyle';
import { hairAssetKey } from './visualV3';

export const PAPER_DOLL_W = 512;
export const PAPER_DOLL_H = 1024;
export const PAPER_DOLL_CACHE_KEY = 'bola-paper-doll-state-v1';

export interface PaperDollState {
  version: 1;
  skin: string;
  hairStyle: string; // chave do asset (CURTO, PLATINADO...)
  hairColor: string;
  beardStyle: string | null;
  shirtColor: string;
  shirtPattern: 'lisa' | 'listras' | 'faixa' | 'metade';
  shortsColor: string;
  socksColor: string;
  bootsColor: string;
  tattooPlace: 'braco' | 'pescoco' | 'perna' | null;
  tattooColor: string;
  tattooAlpha: number;
  number: number;
}

/** Estado do paper-doll a partir da personalização do save. */
export function paperDollState(custom: PlayerCustomization): PaperDollState {
  return {
    version: 1,
    skin: custom.skin,
    hairStyle: hairAssetKey(custom.hairStyle),
    // Platinado é loiro com raiz escura (camada root sem tint), não cinza.
    hairColor: custom.hairStyle === 'platinado' ? '#e8c97a' : custom.hairColor,
    beardStyle: custom.beardStyle === 'sem' ? null : custom.beardStyle,
    shirtColor: custom.shirtColor,
    shirtPattern: custom.shirtPattern,
    shortsColor: custom.shortsColor,
    socksColor: custom.socksColor,
    bootsColor: custom.bootsColor,
    tattooPlace: custom.tattoo === 'nenhuma' ? null : custom.tattooPlace,
    tattooColor: custom.tattooColor,
    tattooAlpha: 0.85,
    number: custom.number,
  };
}

/** JSON estável do estado (ordem fixa) — chave de cache do composite. */
export function paperDollStateJson(state: PaperDollState): string {
  return JSON.stringify(state, Object.keys(state).sort());
}

export function parsePaperDollState(json: string | null): PaperDollState | null {
  if (!json) return null;
  try {
    const raw = JSON.parse(json) as Partial<PaperDollState>;
    if (raw.version !== 1 || typeof raw.skin !== 'string' || typeof raw.hairStyle !== 'string') return null;
    return {
      version: 1,
      skin: raw.skin,
      hairStyle: raw.hairStyle,
      hairColor: raw.hairColor ?? '#111827',
      beardStyle: raw.beardStyle ?? null,
      shirtColor: raw.shirtColor ?? '#16a34a',
      shirtPattern: raw.shirtPattern ?? 'faixa',
      shortsColor: raw.shortsColor ?? '#111827',
      socksColor: raw.socksColor ?? '#facc15',
      bootsColor: raw.bootsColor ?? '#f97316',
      tattooPlace: raw.tattooPlace ?? null,
      tattooColor: raw.tattooColor ?? '#1f2937',
      tattooAlpha: Math.max(0, Math.min(1, raw.tattooAlpha ?? 0.85)),
      number: Math.max(1, Math.min(99, Math.round(raw.number ?? 10))),
    };
  } catch {
    return null;
  }
}

export interface PaperDollLayer {
  part: string;          // nome em public/paper-doll/<part>.webp
  tint: string | null;   // multiply tint; null = cor original
  mode: 'source-over' | 'multiply';
  alpha: number;
  breath: boolean;       // sobe com a respiração (tronco/cabeça)
}

/** Camadas na ordem de desenho, todas 512x1024 desenhadas em (0,0). */
export function paperDollLayers(state: PaperDollState, eyesClosed: boolean): PaperDollLayer[] {
  const layers: PaperDollLayer[] = [
    { part: 'skin', tint: state.skin, mode: 'source-over', alpha: 1, breath: false },
  ];
  if (state.tattooPlace) {
    layers.push({ part: `tattoo-${state.tattooPlace}`, tint: state.tattooColor, mode: 'multiply', alpha: state.tattooAlpha, breath: state.tattooPlace !== 'perna' });
  }
  layers.push(
    { part: 'socks', tint: state.socksColor, mode: 'source-over', alpha: 1, breath: false },
    { part: 'boots', tint: state.bootsColor, mode: 'source-over', alpha: 1, breath: false },
    { part: 'shorts', tint: state.shortsColor, mode: 'source-over', alpha: 1, breath: false },
    { part: 'shirt', tint: state.shirtColor, mode: 'source-over', alpha: 1, breath: true },
  );
  if (state.shirtPattern !== 'lisa') {
    layers.push({
      part: `shirt-pattern-${state.shirtPattern}`,
      tint: state.shirtPattern === 'faixa' ? '#fde047' : '#ffffff',
      mode: 'source-over', alpha: 1, breath: true,
    });
  }
  layers.push(
    { part: 'details', tint: null, mode: 'source-over', alpha: 1, breath: true },
    { part: 'face', tint: null, mode: 'source-over', alpha: 1, breath: true },
    { part: eyesClosed ? 'eyes-closed' : 'eyes-open', tint: null, mode: 'source-over', alpha: 1, breath: true },
  );
  if (state.beardStyle) {
    layers.push({ part: `beard-${state.beardStyle}`, tint: state.hairColor, mode: 'source-over', alpha: 1, breath: true });
  }
  if (state.hairStyle === 'PLATINADO') {
    layers.push({ part: 'hair-platinado-root', tint: null, mode: 'source-over', alpha: 1, breath: true });
  }
  layers.push({
    part: `hair-${state.hairStyle.toLowerCase().replace(/_/g, '-')}`,
    tint: state.hairColor, mode: 'source-over', alpha: 1, breath: true,
  });
  return layers;
}

/** Multiply tint: cinza da parte (sombra) × cor. */
export function multiplyTint(gray: number, rgb: [number, number, number]): [number, number, number] {
  const f = Math.max(0, Math.min(255, gray)) / 255;
  return [Math.round(rgb[0] * f), Math.round(rgb[1] * f), Math.round(rgb[2] * f)];
}

/** Piscar: fechado 130ms a cada ~3,6s (fase determinística por tempo). */
export function eyesClosedAt(nowMs: number, periodMs = 3600, closedMs = 130): boolean {
  const t = ((nowMs % periodMs) + periodMs) % periodMs;
  return t < closedMs;
}

/** Respiração: sobe até 3px no canvas 1024, ciclo 3,4s, pés plantados. */
export function breathLiftAt(nowMs: number, periodMs = 3400, liftPx = 3): number {
  return (0.5 - 0.5 * Math.cos((nowMs / periodMs) * Math.PI * 2)) * liftPx;
}
