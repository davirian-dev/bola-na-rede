'use client';

// Boneco chibi 3D personalizável (protótipo aprovado embutido em
// public/chibi3d). Qualidade governa de verdade: no Básico o iframe nem
// monta, então Three.js/.glb não baixam; Equilibrado roda leve (pixel
// ratio 1, sem sombra), Alto/Ultra com o boneco completo. Mudanças de
// personalização vão por postMessage, sem recarregar o modelo.
import React, { useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import type { CharacterAvatar } from '@/types/game';
import { useGameStore } from '@/store/gameStore';
import { resolveQuality } from '@/engine/momentPhysics';
import { chibi3dState, shouldLoadChibi3d, type Chibi3dScene, type ChibiMove } from '@/engine/chibiAge';

interface Chibi3DProps {
  avatar?: CharacterAvatar;
  age?: number;
  name?: string;
  number?: number;
  kitColor?: string;
  scene?: Chibi3dScene;
  move?: ChibiMove;
  className?: string;
  fallback?: React.ReactNode;
  label?: string;
}

export function Chibi3D({
  avatar, age, name, number, kitColor, scene = 'campo', move = '',
  className = '', fallback = null, label = 'Seu boneco 3D personalizável',
}: Chibi3DProps) {
  const qualitySetting = useGameStore((s) => s.graphicsQuality ?? 'auto');
  const preset = useSyncExternalStore(
    () => () => undefined,
    () => {
      const nav = navigator as Navigator & { deviceMemory?: number };
      return resolveQuality(qualitySetting, {
        deviceMemory: nav.deviceMemory,
        hardwareConcurrency: navigator.hardwareConcurrency,
        devicePixelRatio: window.devicePixelRatio,
        screenWidth: window.screen?.width,
      }).id;
    },
    () => 'basico' as const,
  );

  const state = chibi3dState(avatar, { age, name, number, kitColor, scene, move });
  const stateKey = JSON.stringify(state);
  const frameRef = useRef<HTMLIFrameElement>(null);

  // src inicial captura o estado; depois só postMessage (sem reload do .glb)
  const src = useMemo(() => {
    const q = new URLSearchParams({
      embed: '1', quality: preset, scene: state.scene, age: state.age,
      name: state.name, num: state.number, kit: state.kit, hair: state.hair,
      hairColor: state.hairColor, skin: state.skin, beard: state.beard,
      tattoo: state.tattoo ? '1' : '0', move: state.move,
    });
    // cleanUrls (vercel.json) redireciona /index.html com 308; apontar direto.
    return `/chibi3d?${q.toString()}`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset]);

  useEffect(() => {
    const send = () => frameRef.current?.contentWindow?.postMessage(
      { type: 'bnr-chibi', state: JSON.parse(stateKey) }, window.location.origin);
    send();
    // Iframe lazy: se ainda não carregou, a 1ª mensagem se perde — reenvia.
    const t1 = setTimeout(send, 400);
    const t2 = setTimeout(send, 1400);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [stateKey]);

  if (!shouldLoadChibi3d(preset)) return <>{fallback}</>;
  return (
    <iframe
      ref={frameRef}
      src={src}
      title={label}
      loading="lazy"
      className={className}
      style={{ border: 0, display: 'block', background: '#7ec8e3' }}
      onLoad={() => {
        frameRef.current?.contentWindow?.postMessage(
          { type: 'bnr-chibi', state: JSON.parse(stateKey) }, window.location.origin);
      }}
    />
  );
}
