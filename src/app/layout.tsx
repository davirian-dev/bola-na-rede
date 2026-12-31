import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import { Anton, Inter } from 'next/font/google';
import './globals.css';
import { ThemeProvider } from '@/components/layout/ThemeProvider';
import { PWARegistration } from '@/components/layout/PWARegistration';
import { TapFeedback } from '@/components/layout/TapFeedback';
import { LgpdBanner } from '@/components/layout/LgpdBanner';
import { PresenceHeartbeat } from '@/components/layout/PresenceHeartbeat';
import { PersistFailureBanner } from '@/components/layout/PersistFailureBanner';
import { IncognitoWarning } from '@/components/layout/IncognitoWarning';

// Etapa B: fonte display esportiva OFL (Anton) nos títulos/.font-display.
const anton = Anton({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-display',
  display: 'swap',
  preload: false, // Lote 1: landing usa system-ui; fonte não disputa banda com o JS
});

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL('https://bolanarede.davirian.live'),
  alternates: {
    canonical: 'https://bolanarede.davirian.live',
  },
  title: 'Bola na Rede: Carreira | Simulador de Futebol Brasileiro',
  description: 'Modo Jogador (Sub-20 ao estrelato) e Modo Treinador com base brasileira, editor comunitário e suporte a PWA.',
  applicationName: 'Bola na Rede: Carreira',
  authors: [{ name: 'Bola na Rede Team' }],
  manifest: '/manifest.json',
  icons: {
    icon: '/favicon.ico',
    apple: '/icons/apple-touch-icon.png',
  },
  openGraph: {
    title: 'Bola na Rede: Carreira | Simulador de Futebol',
    description: 'Comece na base Sub-20 ou comande um clube da Série D até a glória nacional!',
    url: 'https://bolanarede.davirian.live',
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

export const viewport: Viewport = {
  themeColor: '#0c1510',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning className="dark">
      <head>
        <meta name="color-scheme" content="dark" />
        <meta name="darkreader-lock" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="Bola na Rede" />
        <meta name="application-name" content="Bola na Rede: Carreira" />
        <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'VideoGame',
              name: 'Bola na Rede: Carreira',
              url: 'https://bolanarede.davirian.live',
              description: 'Modo Jogador (Sub-20 ao estrelato) e Modo Treinador com base brasileira, editor comunitário e suporte a PWA.',
              genre: ['Sports', 'Simulation', 'Management'],
              gamePlatform: 'Web Browser',
              applicationCategory: 'Game',
              operatingSystem: 'All',
              offers: {
                '@type': 'Offer',
                price: '0',
                priceCurrency: 'BRL',
              },
            }),
          }}
        />
        {/* Google tag (gtag.js) - carregamento leve */}
        <Script id="gtag-init" strategy="afterInteractive">
          {`window.dataLayer = window.dataLayer || [];function gtag(){dataLayer.push(arguments);}gtag('consent','default',{'ad_storage':'denied','ad_user_data':'denied','ad_personalization':'denied','analytics_storage':'denied'});try{if(localStorage.getItem('bolanarede_lgpd_consent')==='accepted'){gtag('consent','update',{'analytics_storage':'granted'});}}catch(e){}gtag('js', new Date());gtag('config', 'GTM-WW9ZW6DM');`}
        </Script>
        <Script
          src="https://www.googletagmanager.com/gtag/js?id=GTM-WW9ZW6DM"
          strategy="lazyOnload"
        />
      </head>
      <body
        className={`${inter.variable} ${anton.variable} font-sans antialiased bg-background text-foreground min-h-screen overflow-x-hidden selection:bg-emerald-500 selection:text-white`}
      >
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[9999] focus:px-4 focus:py-2 focus:rounded-xl focus:bg-emerald-500 focus:text-zinc-950 focus:font-black"
        >
          Pular para o conteúdo
        </a>
        <div className="profitize-aurora" aria-hidden="true" />
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem
          disableTransitionOnChange
        >
          <PWARegistration />
          <TapFeedback />
          {children}
          <LgpdBanner />
          <PresenceHeartbeat />
          <PersistFailureBanner />
          <IncognitoWarning />
        </ThemeProvider>
        {/* Clone beacon (alarme anti-clone): tag simples com defer — não bloqueia
            render, executa após o parse e fica literal no HTML servido. */}

        <script src="/clone-beacon.js" defer />
      </body>
    </html>
  );
}
