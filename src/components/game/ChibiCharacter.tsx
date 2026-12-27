'use client';

// Chibi Blender v4 compartilhado por todos os modos. O pacote WebP só é
// baixado (chunk lazy, uma vez, cache do navegador) fora do Básico:
// Equilibrado ~1,0 MB (256), Alto/Ultra ~1,6 MB (384). No Básico nada
// baixa e quem chama mostra o desenho em código/SVG que já existia.
import React, { useEffect, useSyncExternalStore } from 'react';
import { useGameStore } from '@/store/gameStore';
import { resolveQuality } from '@/engine/momentPhysics';
import {
  CHIBI_FOOT_Y,
  type ChibiAction,
  type ChibiPack,
  type ChibiState,
  chibiBackAction,
  chibiFallbackAction,
  isChibiExtraAction,
  chibiPackForQuality,
  type ChibiFacing,
  chibiPose,
} from '@/engine/chibiV4';
import { kitTintFor, recolorKitPixels } from '@/engine/playerSprite';
import { Chibi3D } from '@/components/game/Chibi3D';
import { chibiMoveForAction } from '@/engine/chibiAge';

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

/** Pacote extras Colab (8 ações): só Alto/Ultra (384), sob demanda. */
export function ensureChibiExtras() {
  const key = 'extras384';
  if (typeof window === 'undefined' || chibiPacksLoading.has(key as ChibiPack)) return;
  chibiPacksLoading.add(key as ChibiPack);
  import('@/engine/chibiExtras384').then(({ CHIBI_EXTRA_FRAMES }) => {
    for (const [frameKey, uri] of Object.entries(CHIBI_EXTRA_FRAMES)) {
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
  if (facing === 'camera' && isChibiExtraAction(action)) {
    if (pack === '384') {
      ensureChibiExtras();
      const extra = chibiImages.get(`extras384/${action}_${index}`);
      if (extra && extra.complete && extra.naturalWidth > 0) return extra;
    }
    action = chibiFallbackAction(action); // Básico/Equilibrado/baixando: base, zero espera
  }
  const shown = facing === 'goal' ? chibiBackAction(action) : action;
  const img = chibiImages.get(`${facingKey(pack, facing)}/${shown}_${index}`);
  return img && img.complete && img.naturalWidth > 0 ? img : null;
}
/** Chave do frame realmente exibido (extras/fallback/costas) p/ tint e DOM. */
export function chibiShownKey(pack: ChibiPack, action: ChibiAction, index: number, facing: ChibiFacing): string {
  if (facing === 'camera' && isChibiExtraAction(action)) {
    if (pack === '384' && chibiData.has(`extras384/${action}_${index}`)) return `extras384/${action}_${index}`;
    action = chibiFallbackAction(action);
  }
  const shown = facing === 'goal' ? chibiBackAction(action) : action;
  return `${facingKey(pack, facing)}/${shown}_${index}`;
}

/**
 * Cor do kit escolhida no avatar (perfil do modo atual). Sem escolha ou
 * verde padrão = sprite como renderizado (golden intacto). A recolorização
 * é seletiva por faixa de matiz (engine/playerSprite): só camisa/calção/
 * meião mudam; pele, cabelo, olhos e faixa dourada não são tocados.
 */
function storeKitColor(): string | undefined {
  const s = useGameStore.getState();
  return (s.mode === 'manager' ? s.managerProfile : s.playerProfile)?.avatar?.kitColor;
}

const tintedCanvases = new Map<string, HTMLCanvasElement>();
const TINT_CACHE_MAX = 64; // frames animados de 1 kit cabem; troca de kit evicta os velhos

function cacheSet<V>(cache: Map<string, V>, key: string, value: V) {
  cache.set(key, value);
  while (cache.size > TINT_CACHE_MAX) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cache.delete(oldest);
  }
}

/** Frame recolorido pro kit (cacheado por frame+cor); null = usa o original. */
function tintedCanvas(frameKey: string, img: HTMLImageElement, kitColor: string): HTMLCanvasElement | null {
  if (!kitTintFor(kitColor)) return null;
  const key = `${frameKey}|${kitColor.trim().toLowerCase()}`;
  const hit = tintedCanvases.get(key);
  if (hit) return hit;
  if (!img.complete || img.naturalWidth === 0) {
    // DOM estático pode não re-renderizar sozinho: avisa quando o frame chegar.
    img.addEventListener('load', () => chibiListeners.forEach((fn) => fn()), { once: true });
    return null;
  }
  try {
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
    if (!recolorKitPixels(pixels.data, kitColor)) return null;
    ctx.putImageData(pixels, 0, 0);
    cacheSet(tintedCanvases, key, canvas);
    return canvas;
  } catch {
    return null; // qualquer falha de canvas: sprite original, nunca tela quebrada
  }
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
  /** Cor do kit; undefined = kitColor do avatar na store, null = sem recolorir. */
  kitColor?: string | null;
}

/** Desenha o chibi no canvas; false se o pacote ainda não chegou (fallback em código). */
export function drawChibiSprite(ctx: CanvasRenderingContext2D, pack: ChibiPack, o: DrawChibiOpts): boolean {
  const facing = o.facing ?? 'camera';
  const img = chibiImage(pack, o.action, o.index, facing);
  if (!img) return false;
  const kitColor = o.kitColor === undefined ? storeKitColor() : o.kitColor;
  const source = kitColor
    ? tintedCanvas(chibiShownKey(pack, o.action, o.index, facing), img, kitColor) ?? img
    : img;
  const w = o.height / 2;
  const pose = o.pose === false ? { dx: 0, dy: 0, rot: 0, scaleX: 1, scaleY: 1 } : chibiPose(o.action, o.index);
  const unit = o.height / 308; // pose foi calibrada no frame de 308px do freestyle
  ctx.save();
  if (o.alpha !== undefined) ctx.globalAlpha = o.alpha;
  ctx.translate(o.x + pose.dx * unit, o.y + pose.dy * unit);
  ctx.rotate(pose.rot + (o.rot ?? 0));
  ctx.scale((o.flip ? -1 : 1) * pose.scaleX * (o.scaleX ?? 1), pose.scaleY * (o.scaleY ?? 1));
  ctx.drawImage(source, -w / 2, -o.height * CHIBI_FOOT_Y, w, o.height);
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
  /** Cor do kit; undefined = kitColor do avatar na store, null = sem recolorir. */
  kitColor?: string | null;
}

/** Fallback do Básico: SVG em código com pele/cabelo/kit DO avatar (zero download). */
function PersonalSvg({ skin, hair, kit, className, label }: { skin: string; hair: string; kit: string; className: string; label: string }) {
  return (
    <svg viewBox="0 0 100 150" className={className} role="img" aria-label={label}>
      <ellipse cx="50" cy="146" rx="26" ry="4" fill="rgba(0,0,0,0.35)" />
      <rect x="34" y="104" width="11" height="34" rx="5" fill={skin} />
      <rect x="55" y="104" width="11" height="34" rx="5" fill={skin} />
      <rect x="30" y="134" width="18" height="8" rx="4" fill="#111" />
      <rect x="52" y="134" width="18" height="8" rx="4" fill="#111" />
      <rect x="30" y="88" width="40" height="22" rx="6" fill={kit} opacity="0.75" />
      <path d="M28 52 Q50 44 72 52 L76 92 L24 92 Z" fill={kit} />
      <rect x="14" y="54" width="12" height="34" rx="6" transform="rotate(18 20 54)" fill={skin} />
      <rect x="74" y="54" width="12" height="34" rx="6" transform="rotate(-18 80 54)" fill={skin} />
      <circle cx="50" cy="32" r="24" fill={skin} />
      <path d="M26 30 Q28 6 50 6 Q72 6 74 30 Q62 18 50 18 Q38 18 26 30Z" fill={hair} />
      <circle cx="41" cy="34" r="3" fill="#140d08" />
      <circle cx="59" cy="34" r="3" fill="#140d08" />
      <path d="M43 45 Q50 50 57 45" stroke="#140d08" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Chibi em DOM = chibi 3D PERSONALIZADO aprovado (avatar da store),
 * unificado em Altinha/Arena/jornada/casa/vida/partida. O sprite assado
 * genérico (cabelo claro, só kit recolore) ficou só no canvas de ação,
 * onde iframe não cabe. Básico: SVG personalizado, zero download.
 */
export function ChibiCharacter({
  action = 'respiracao',
  state,
  animated = true,
  className = '',
  label = 'Personagem chibi 3D',
  fallback = null,
  facing = 'camera',
  kitColor: kitColorProp,
}: ChibiCharacterProps) {
  const profile = useGameStore((s) => (s.mode === 'manager' ? s.managerProfile : s.playerProfile));
  const avatar = profile?.avatar;
  const kit = (kitColorProp === undefined ? avatar?.kitColor : kitColorProp) || '#16a34a';
  const move = !animated
    ? '' as const
    : state?.celebrating ? 'comemoracao' as const
    : state?.shooting ? 'chuteforte' as const
    : state?.tricking ? 'drible' as const
    : state?.balancing ? 'dominio' as const
    : chibiMoveForAction(action);
  const personalFallback = fallback ?? (
    <PersonalSvg
      skin={avatar?.skinTone || '#c68642'}
      hair={avatar?.hairColor || '#140d08'}
      kit={kit}
      className={`${className} pointer-events-none`}
      label={label}
    />
  );
  return (
    <Chibi3D
      avatar={avatar}
      age={profile?.age}
      name={profile?.name}
      number={(profile as { jerseyNumber?: number } | undefined)?.jerseyNumber ?? avatar?.jerseyNumber}
      kitColor={kit}
      move={move}
      transparent
      facing={facing}
      className={`${className} pointer-events-none`}
      label={label}
      fallback={personalFallback}
    />
  );
}
