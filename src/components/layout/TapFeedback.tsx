'use client';

import { useEffect } from 'react';
import { sound } from '@/lib/soundEffects';

// Som + tátil ao tocar menu/botões, no app inteiro.
// - Só em pointerdown real (sem autoplay, AudioContext nasce do gesto)
// - Respeita o mute do cabeçalho (bnr_sound_muted, via SoundEngine)
// - Sintetizado e curto: zero download em qualquer qualidade, Básico incluso
// - Throttle pra toque rápido não virar metralhadora
export function TapFeedback() {
  useEffect(() => {
    let last = 0;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      const el = target?.closest?.('button, a, [role="button"]') as HTMLElement | null;
      if (!el) return;
      if ((el as HTMLButtonElement).disabled || el.getAttribute('aria-disabled') === 'true') return;
      const now = performance.now();
      if (now - last < 90) return;
      last = now;
      sound.playTap();
    };
    document.addEventListener('pointerdown', onPointerDown, { passive: true });
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, []);
  return null;
}
