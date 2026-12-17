'use client';

// Error boundary do dashboard: um erro na tela da carreira não derruba o
// app inteiro nem mostra tela branca. O save no navegador fica intacto.

import React, { useEffect } from 'react';
import Link from 'next/link';
import { House, RotateCcw } from 'lucide-react';
import {
  StatusScreen,
  statusPrimaryButtonClass,
  statusSecondaryButtonClass,
} from '@/components/layout/StatusScreen';

export default function DashboardError({
  error,
  retry,
  reset,
}: {
  error: unknown;
  retry?: () => void;
  reset?: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const handleRetry = () => {
    if (retry) retry();
    else if (reset) reset();
    else window.location.reload();
  };

  return (
    <StatusScreen
      variant="error"
      eyebrow="Erro no dashboard"
      title="A bola saiu pela lateral"
      message="Algo deu errado ao carregar sua carreira nesta tela. Seu save continua guardado neste navegador — tente de novo."
    >
      <button type="button" onClick={handleRetry} className={statusPrimaryButtonClass}>
        <RotateCcw className="w-4 h-4" aria-hidden="true" />
        Tentar de novo
      </button>
      <Link href="/" className={statusSecondaryButtonClass}>
        <House className="w-4 h-4 text-emerald-400" aria-hidden="true" />
        Voltar ao início
      </Link>
    </StatusScreen>
  );
}
