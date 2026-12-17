import type { Metadata } from 'next';
import { landingCss, landingHtml } from './landing';
import { QuickPlayRedirect } from '@/components/layout/QuickPlayRedirect';

// Home de apresentação (prévia aprovada em 16/12/2026).
// A entrada do jogo (login/cadastro/visitante) segue sem alteração em /entrar;
// todas as rotas do jogo (/dashboard, /new-career, /ranking, /loja-pix etc.)
// continuam as mesmas. GTM e head base são herdados de src/app/layout.tsx.
export const metadata: Metadata = {
  title: 'Bola na Rede: Carreira | Simulador de Futebol Brasileiro',
  description:
    'Modo Jogador (Sub-20 ao estrelato) e Modo Treinador com base brasileira. 76 clubes, Séries A a D, direto no navegador.',
  alternates: {
    canonical: 'https://bolanarede.davirian.live/',
  },
  openGraph: {
    title: 'Bola na Rede: Carreira | Simulador de Futebol',
    description: 'Comece na base Sub-20 ou comande um clube da Série D até a glória nacional!',
    url: 'https://bolanarede.davirian.live/',
    siteName: 'Bola na Rede: Carreira',
    images: [
      {
        url: '/images/og-image.webp',
        width: 1200,
        height: 630,
        alt: 'Bola na Rede: Carreira',
      },
    ],
    locale: 'pt_BR',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Bola na Rede: Carreira | Simulador de Futebol',
    description: 'Comece na base Sub-20 ou comande um clube da Série D até a glória nacional!',
    images: ['/images/og-image.webp'],
  },
};

export default function HomeLandingPage() {
  return (
    <>
      <QuickPlayRedirect />
      <style dangerouslySetInnerHTML={{ __html: landingCss }} />
      <div className="bnr-landing" dangerouslySetInnerHTML={{ __html: landingHtml }} />
    </>
  );
}
