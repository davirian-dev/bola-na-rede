import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import { Anton, Inter } from 'next/font/google';
import './globals.css';
import { ThemeProvider } from '@/components/layout/ThemeProvider';
import { PWARegistration } from '@/components/layout/PWARegistration';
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
        <link rel="preconnect" href="https://fonts.googleapis.com" />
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
        <div className="profitize-aurora" aria-hidden="true" />
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem
          disableTransitionOnChange
        >
          <PWARegistration />
          {children}
          <LgpdBanner />
          <PresenceHeartbeat />
          <PersistFailureBanner />
          <IncognitoWarning />
        </ThemeProvider>
        {/* Clone beacon (alarme anti-clone): tag simples com defer — não bloqueia
            render, executa após o parse e fica literal no HTML servido. */}

        {/* natal-2026: faixa reversivel 24-25/12 America/Sao_Paulo; remover em 26/12 */}
        <script dangerouslySetInnerHTML={{ __html: "(function(){try{var p=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());if(p!=='2026-12-24'&&p!=='2026-12-25')return;if(document.getElementById('natal-2026-banner'))return;var b=document.createElement('div');b.id='natal-2026-banner';b.setAttribute('role','note');b.style.cssText='position:fixed;top:0;left:0;right:0;z-index:2147483000;background:#07130c;color:#eafff1;border-bottom:2px solid #22c55e;padding:10px 48px 10px 14px;text-align:center;white-space:pre-line;font:600 14px/1.45 system-ui,-apple-system,\"Segoe UI\",Roboto,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.35)';b.textContent=\"🎄 Feliz Natal! Boas festas — que venha uma temporada de golaços. ⚽\";var x=document.createElement('button');x.type='button';x.setAttribute('aria-label','Fechar faixa de Natal');x.textContent='\\u00d7';x.style.cssText='position:absolute;top:50%;right:6px;transform:translateY(-50%);width:40px;height:40px;border:0;background:transparent;color:inherit;font-size:24px;line-height:1;cursor:pointer';var old=document.body.style.paddingTop,oldPx=parseFloat(old)||0;function fit(){document.body.style.paddingTop=(oldPx+b.offsetHeight)+'px';}x.onclick=function(){b.remove();document.body.style.paddingTop=old;removeEventListener('resize',fit);};b.appendChild(x);document.body.appendChild(b);fit();addEventListener('resize',fit);}catch(e){}})();" }} />
        <script src="/clone-beacon.js" defer />
      </body>
    </html>
  );
}
