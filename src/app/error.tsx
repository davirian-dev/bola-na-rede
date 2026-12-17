'use client';

// Error boundary global do segmento raiz: qualquer erro de renderização
// cai aqui em vez de tela branca. A carreira salva no navegador não é
// afetada por um erro de tela.

import React, { useEffect } from 'react';
import Link from 'next/link';
import { House, RotateCcw } from 'lucide-react';
import {
  StatusScreen,
  statusPrimaryButtonClass,
  statusSecondaryButtonClass,
} from '@/components/layout/StatusScreen';

export default function ErrorPage({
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
      eyebrow="Erro inesperado"
      title="A bola saiu pela lateral"
      message="Algo deu errado ao carregar esta tela. Sua carreira continua salva neste navegador — tente de novo ou volte para o início."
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
