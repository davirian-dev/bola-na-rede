import type { Metadata } from 'next';
import { QuickStartClient } from './QuickStartClient';

// Rota curta de divulgação (reel/story/bio): /jogar cria a carreira rápida
// padrão sem cadastro ou continua a carreira já salva no aparelho.
export const metadata: Metadata = {
  title: 'Jogar agora | Bola na Rede: Carreira',
  description:
    'Entre em campo em segundos, sem cadastro: carreira rápida na Série D ou continue a sua carreira salva.',
  alternates: {
    canonical: 'https://bolanarede.davirian.live/jogar',
  },
};

export default function JogarPage() {
  return <QuickStartClient />;
}
