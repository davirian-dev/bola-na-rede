'use client';
// Paper-doll 512x1024: camadas alinhadas em (0,0), multiply tint
// preservando sombra, tatuagem multiply+alpha, piscar e respiração.
// Estado em JSON (localStorage) + cache de imagens/tints/composite.
import { useEffect, useRef } from 'react';
import type { PlayerCustomization } from '@/engine/freestyle';
import {
  PAPER_DOLL_CACHE_KEY, PAPER_DOLL_H, PAPER_DOLL_W, breathLiftAt, eyesClosedAt,
  paperDollLayers, paperDollState, paperDollStateJson,
} from '@/engine/paperDoll';
import { hexToRgb } from '@/engine/visualV3';

const imageCache = new Map<string, HTMLImageElement>();
const tintCache = new Map<string, HTMLCanvasElement>();
let partSources: Record<string, string> | null = null;
let partsLoading: Promise<void> | null = null;

/** Chunk lazy das partes (data URI WebP gerado por extract_parts.py). */
function ensureParts(): Promise<void> {
  if (!partsLoading) {
    partsLoading = import('@/engine/paperDollAssets').then((m) => { partSources = m.PAPER_DOLL_PARTS; });
  }
  return partsLoading;
}

function loadPart(part: string): HTMLImageElement {
  let img = imageCache.get(part);
  if (!img) {
    img = new Image();
    img.src = partSources?.[part] ?? `/paper-doll/${part}.webp`;
    imageCache.set(part, img);
  }
  return img;
}

/** Multiply tint da parte grayscale: luminância × cor, alpha intacto. */
function tinted(part: string, color: string): HTMLCanvasElement | null {
  const key = `${part}|${color}`;
  const hit = tintCache.get(key);
  if (hit) return hit;
  const img = loadPart(part);
  if (!img.complete || !img.naturalWidth) return null;
  const c = document.createElement('canvas');
  c.width = PAPER_DOLL_W; c.height = PAPER_DOLL_H;
  const x = c.getContext('2d');
  if (!x) return null;
  x.drawImage(img, 0, 0, PAPER_DOLL_W, PAPER_DOLL_H);
  const [tr, tg, tb] = hexToRgb(color);
  const data = x.getImageData(0, 0, PAPER_DOLL_W, PAPER_DOLL_H);
  const px = data.data;
  for (let i = 0; i < px.length; i += 4) {
    if (!px[i + 3]) continue;
    const lum = (px[i] + px[i + 1] + px[i + 2]) / 3 / 255;
    px[i] = tr * lum; px[i + 1] = tg * lum; px[i + 2] = tb * lum;
  }
  x.putImageData(data, 0, 0);
  tintCache.set(key, c);
  return c;
}

export default function PaperDoll({ custom, className }: { custom: PlayerCustomization; className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const state = paperDollState(custom);
  const stateJson = paperDollStateJson(state);

  useEffect(() => {
    try { localStorage.setItem(PAPER_DOLL_CACHE_KEY, stateJson); } catch { /* sem storage */ }
  }, [stateJson]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let raf = 0;
    void ensureParts();
    const draw = (now: number) => {
      const lift = breathLiftAt(now);
      const layers = paperDollLayers(state, eyesClosedAt(now));
      ctx.clearRect(0, 0, PAPER_DOLL_W, PAPER_DOLL_H);
      for (const layer of layers) {
        const dy = layer.breath ? -lift : 0;
        ctx.save();
        ctx.globalAlpha = layer.alpha;
        ctx.globalCompositeOperation = layer.mode;
        if (layer.tint) {
          const c = tinted(layer.part, layer.tint);
          if (c) ctx.drawImage(c, 0, dy);
        } else {
          const img = loadPart(layer.part);
          if (img.complete && img.naturalWidth) ctx.drawImage(img, 0, dy, PAPER_DOLL_W, PAPER_DOLL_H);
        }
        ctx.restore();
      }
      // Número da camisa sobre o peito (respira junto).
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.font = '900 54px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(state.number), PAPER_DOLL_W / 2 - 52, 492 - lift);
      ctx.restore();
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
    // stateJson resume o estado; state é derivado dele.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stateJson]);

  return (
    <canvas
      ref={canvasRef}
      width={PAPER_DOLL_W}
      height={PAPER_DOLL_H}
      className={className}
      role="img"
      aria-label={`Prévia do jogador ${custom.nickname}, camisa ${custom.number}`}
    />
  );
}
