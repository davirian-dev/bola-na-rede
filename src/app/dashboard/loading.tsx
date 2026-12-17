// Carregamento do dashboard: esqueleto na identidade do jogo enquanto a
// tela da carreira (a mais pesada do app) é preparada.

import React from 'react';
import { StatusScreen } from '@/components/layout/StatusScreen';

export default function DashboardLoading() {
  return (
    <StatusScreen
      variant="loading"
      eyebrow="Carregando carreira"
      title="Entrando em campo"
      message="Buscando seu save e montando o dashboard. Só um instante..."
    />
  );
}
