'use client';

import { useEffect, useRef } from 'react';

/**
 * Watchdog do lance: se a física/rAF travar (aba oculta, celular fraco,
 * bola sem chegar ao estado terminal), o setTimeout — independente do
 * requestAnimationFrame — encerra o lance em vez de congelar a tela.
 */
export function useShotWatchdog(active: boolean, onTimeout: () => void, ms = 4000): void {
  const callbackRef = useRef(onTimeout);
  useEffect(() => {
    callbackRef.current = onTimeout;
  }, [onTimeout]);

  useEffect(() => {
    if (!active) return;
    const timer = setTimeout(() => callbackRef.current(), ms);
    return () => clearTimeout(timer);
  }, [active, ms]);
}
