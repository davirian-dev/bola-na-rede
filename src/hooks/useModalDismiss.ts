'use client';

import { useEffect, useRef } from 'react';
import { registerModal } from '@/lib/modalStack';

/**
 * Coloca o modal na fila global enquanto ele estiver aberto:
 * Escape e o botão voltar do Android fecham só o modal do topo da fila.
 * Use no topo do componente do modal, antes de qualquer retorno antecipado.
 */
export function useModalDismiss(isOpen: boolean, onClose: () => void) {
  const closeRef = useRef(onClose);

  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    if (!isOpen) return;
    const prevFocus = typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null;
    const unregister = registerModal(() => closeRef.current());
    return () => {
      unregister();
      if (prevFocus && typeof prevFocus.focus === 'function' && prevFocus.isConnected) {
        prevFocus.focus();
      }
    };
  }, [isOpen]);
}
