// Carregamento global entre rotas: esqueleto na identidade do jogo em vez
// de tela branca enquanto o próximo segmento chega.

import React from 'react';
import { StatusScreen } from '@/components/layout/StatusScreen';

export default function Loading() {
  return (
    <StatusScreen
      variant="loading"
      eyebrow="Carregando"
      title="Aquecendo no gramado"
      message="Preparando sua carreira. Só um instante..."
    />
  );
}
