'use client';

// Chibi Blender v4 compartilhado por todos os modos. O pacote WebP só é
// baixado (chunk lazy, uma vez, cache do navegador) fora do Básico:
// Equilibrado ~1,0 MB (256), Alto/Ultra ~1,6 MB (384). No Básico nada
// baixa e quem chama mostra o desenho em código/SVG que já existia.
import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { useGameStore } from '@/store/gameStore';
import { resolveQuality } from '@/engine/momentPhysics';
import {
  CHIBI_FOOT_Y,
  type ChibiAction,
  type ChibiPack,
  type ChibiState,
  chibiBackAction,
  chibiFrame,
  chibiPackForQuality,
  type ChibiFacing,
  chibiPose,
  chibiPreviewFrame,
} from '@/engine/chibiV4';

const chibiImages = new Map<string, HTMLImageElement>();
const chibiData = new Map<string, string>();
const chibiPacksLoading = new Set<ChibiPack>();
const chibiListeners = new Set<() => void>();

const facingKey = (pack: ChibiPack, facing: ChibiFacing) => (facing === 'goal' ? `${pack}-costas` : pack);

export function ensureChibiAssets(pack: ChibiPack, facing: ChibiFacing = 'camera') {
  const key = facingKey(pack, facing);
  if (typeof window === 'undefined' || chibiPacksLoading.has(key as ChibiPack)) return;
  chibiPacksLoading.add(key as ChibiPack);
  const load = facing === 'goal'
    ? (pack === '256' ? import('@/engine/chibiBackAssets256') : import('@/engine/chibiBackAssets384'))
    : (pack === '256' ? import('@/engine/chibiAssets256') : import('@/engine/chibiAssets384'));
  load.then(({ CHIBI_FRAMES }) => {
    for (const [frameKey, uri] of Object.entries(CHIBI_FRAMES)) {
      chibiData.set(`${key}/${frameKey}`, uri);
      const img = new Image();
      img.src = uri;
      chibiImages.set(`${key}/${frameKey}`, img);
    }
    chibiListeners.forEach((fn) => fn());
  }).catch(() => { chibiPacksLoading.delete(key as ChibiPack); });
}

export function chibiImage(pack: ChibiPack, action: ChibiAction, index: number, facing: ChibiFacing = 'camera'): HTMLImageElement | null {
  ensureChibiAssets(pack, facing);
  const shown = facing === 'goal' ? chibiBackAction(action) : action;
  const img = chibiImages.get(`${facingKey(pack, facing)}/${shown}_${index}`);
  return img && img.complete && img.naturalWidth > 0 ? img : null;
}

/** Estilo escolhido no freestyle vale pro jogo todo (padrão: chibi). */
export function chibiStyleEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const v = window.localStorage.getItem('bnr_visual_style');
    return v === null || v === 'chibi';
  } catch {
    return true;
  }
}

/** Pacote pela qualidade salva; Básico (ou estilo não-chibi) = null, zero download. */
export function useChibiPack(facing: ChibiFacing = 'camera'): ChibiPack | null {
  const qualitySetting = useGameStore((s) => s.graphicsQuality ?? 'auto');
  const pack = useSyncExternalStore(
    () => () => undefined,
    () => {
      if (!chibiStyleEnabled()) return null;
      const nav = navigator as Navigator & { deviceMemory?: number };
      const q = resolveQuality(qualitySetting, {
        deviceMemory: nav.deviceMemory,
        hardwareConcurrency: navigator.hardwareConcurrency,
        devicePixelRatio: window.devicePixelRatio,
        screenWidth: window.screen?.width,
      });
      return chibiPackForQuality(q.id);
    },
    () => null,
  );
  useEffect(() => { if (pack) ensureChibiAssets(pack, facing); }, [pack, facing]);
  return pack;
}

export interface DrawChibiOpts {
  /** Centro horizontal; y = chão (sola da chuteira). */
  x: number;
  y: number;
  /** Altura do frame inteiro (512×1024 -> largura = height/2). */
  height: number;
  action: ChibiAction;
  index: number;
  flip?: boolean;
  /** goal = costas pra câmera encarando o gol (pacote de costas). */
  facing?: ChibiFacing;
  alpha?: number;
  /** Amplificação procedural da pose (silhueta distinta por ação). */
  pose?: boolean;
  rot?: number;
  scaleX?: number;
  scaleY?: number;
}

/** Desenha o chibi no canvas; false se o pacote ainda não chegou (fallback em código). */
export function drawChibiSprite(ctx: CanvasRenderingContext2D, pack: ChibiPack, o: DrawChibiOpts): boolean {
  const img = chibiImage(pack, o.action, o.index, o.facing ?? 'camera');
  if (!img) return false;
  const w = o.height / 2;
  const pose = o.pose === false ? { dx: 0, dy: 0, rot: 0, scaleX: 1, scaleY: 1 } : chibiPose(o.action, o.index);
  const unit = o.height / 308; // pose foi calibrada no frame de 308px do freestyle
  ctx.save();
  if (o.alpha !== undefined) ctx.globalAlpha = o.alpha;
  ctx.translate(o.x + pose.dx * unit, o.y + pose.dy * unit);
  ctx.rotate(pose.rot + (o.rot ?? 0));
  ctx.scale((o.flip ? -1 : 1) * pose.scaleX * (o.scaleX ?? 1), pose.scaleY * (o.scaleY ?? 1));
  ctx.drawImage(img, -w / 2, -o.height * CHIBI_FOOT_Y, w, o.height);
  ctx.restore();
  return true;
}

interface ChibiCharacterProps {
  /** Ação fixa animada; 'respiracao' pisca junto. */
  action?: ChibiAction;
  /** Estado do jogo (comemora/chuta/equilibra/truque/corre). */
  state?: ChibiState;
  animated?: boolean;
  className?: string;
  label?: string;
  /** Mostrado no Básico, em outro estilo ou enquanto o pacote baixa. */
  fallback?: React.ReactNode;
  /** goal = de costas encarando o gol; camera = rosto pra câmera (padrão). */
  facing?: ChibiFacing;
}

/** Chibi animado em DOM (dashboard, Arena, jornada, casa, partida...). */
export function ChibiCharacter({
  action = 'respiracao',
  state,
  animated = true,
  className = '',
  label = 'Personagem chibi 3D',
  fallback = null,
  facing = 'camera',
}: ChibiCharacterProps) {
  const pack = useChibiPack(facing);
  const [, setLoadedTick] = useState(0);
  const [frame, setFrame] = useState<{ action: ChibiAction; index: number }>({ action, index: 0 });

  useEffect(() => {
    const fn = () => setLoadedTick((v) => v + 1);
    chibiListeners.add(fn);
    return () => { chibiListeners.delete(fn); };
  }, []);

  useEffect(() => {
    if (!pack) return;
    if (!animated) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let lastKey = '';
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (document.hidden) return;
      if (reduced) {
        const still = state ? chibiFrame(0, state) : { action, index: 0 };
        const key = `${still.action}_${still.index}`;
        if (key !== lastKey) { lastKey = key; setFrame(still); }
        return;
      }
      const next = state
        ? chibiFrame(now, state)
        : action === 'respiracao'
          ? chibiPreviewFrame(now)
          : { action, index: Math.floor(now / 150) % 8 };
      const key = `${next.action}_${next.index}`;
      if (key !== lastKey) { lastKey = key; setFrame(next); }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [pack, action, animated, state?.celebrating, state?.shooting, state?.balancing, state?.tricking]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!pack) return <>{fallback}</>;
  const shownFrame = animated ? frame : (state ? chibiFrame(0, state) : { action, index: 0 });
  const shownAction = facing === 'goal' ? chibiBackAction(shownFrame.action) : shownFrame.action;
  const src = chibiData.get(`${facingKey(pack, facing)}/${shownAction}_${shownFrame.index}`);
  if (!src) return <>{fallback}</>;
  const pose = chibiPose(shownFrame.action, shownFrame.index);
  return (
    // eslint-disable-next-line @next/next/no-img-element -- sprite WebP data URI animado por frame
    <img
      src={src}
      alt={label}
      draggable={false}
      className={className}
      style={{ transform: `translate(${pose.dx * 0.4}px, ${pose.dy * 0.4}px) rotate(${pose.rot}rad) scale(${pose.scaleX}, ${pose.scaleY})` }}
    />
  );
}
