import type { NextConfig } from "next";

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
  {
    key: 'Content-Security-Policy',
    value: [
      "default-src 'self'",
      // GTM/gtag + scripts inline do Next/landing exigem unsafe-inline hoje.
      // 'unsafe-eval' removido em 26/12/2026 (varredura): nenhum eval/new
      // Function no código e runtime provado sem violação de CSP.
      "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https:",
      "font-src 'self' data:",
      "media-src 'self' data: blob:",
      // blob:/data: no connect-src: GLTFLoader busca textura embutida via fetch(blob:) (chibi) e colormap via data: (altinha).
      // bolanarede.davirian.live no connect-src: clone beacon reporta pro
      // domínio original mesmo rodando num clone (senão a CSP copiada bloqueia).
      "connect-src 'self' blob: data: https://bolanarede.davirian.live https://*.supabase.co wss://*.supabase.co https://www.googletagmanager.com https://www.google-analytics.com https://*.google-analytics.com",
      "worker-src 'self' blob:",
      "frame-src 'self'",
      "frame-ancestors 'self'",
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'",
    ].join('; '),
  },
];

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
  async rewrites() {
    // Iframe do chibi aponta pra /chibi3d/ (cleanUrls evita 308 do .html na
    // Vercel); localmente o Next precisa do rewrite pro index estático.
    return [
      { source: '/chibi3d', destination: '/chibi3d/index.html' },
      // Clone beacon: endpoint público no domínio próprio, proxy server-side
      // pro coletor na VPS (cliente/clone nunca fala direto com o IP).
      { source: '/clone-beacon', destination: 'http://77.216.198.126:8791/clone-beacon' },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
