// 404 na identidade do jogo: rota inexistente não vira tela branca nem
// página padrão do framework.

import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { House, LayoutDashboard } from 'lucide-react';
import {
  StatusScreen,
  statusPrimaryButtonClass,
  statusSecondaryButtonClass,
} from '@/components/layout/StatusScreen';

export const metadata: Metadata = {
  title: 'Página não encontrada | Bola na Rede: Carreira',
};

export default function NotFound() {
  return (
    <StatusScreen
      variant="not-found"
      eyebrow="Erro 404"
      title="Fora de jogo"
      message="Esta página não existe ou foi movida. Volte para o início ou direto para a sua carreira."
    >
      <Link href="/dashboard" className={statusPrimaryButtonClass}>
        <LayoutDashboard className="w-4 h-4" aria-hidden="true" />
        Minha carreira
      </Link>
      <Link href="/" className={statusSecondaryButtonClass}>
        <House className="w-4 h-4 text-emerald-400" aria-hidden="true" />
        Voltar ao início
      </Link>
    </StatusScreen>
  );
}
