// Service Worker Oficial - Bola na Rede: Carreira
// Cache inteligente offline e aceleração para Celular e PC

const CACHE_NAME = 'bola-na-rede-v3';
const STATIC_ASSETS = [
  '/',
  '/manifest.json',
  '/favicon.ico',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png',
  '/images/og-image.webp',
  '/images/logo-icon.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  // Ignora chamadas que não são GET ou que são do Supabase/Next API dinâmicas
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Cache-First para imagens estáticas, ícones e fontes
  if (
    url.pathname.startsWith('/icons/') ||
    url.pathname.startsWith('/images/') ||
    url.pathname.endsWith('.webp') ||
    url.pathname.endsWith('.png') ||
    url.pathname.endsWith('.svg') ||
    url.pathname.endsWith('.ico')
  ) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        return (
          cached ||
          fetch(event.request).then((response) => {
            if (response.status === 200) {
              const clone = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
            }
            return response;
          })
        );
      })
    );
    return;
  }

  // Network-First com fallback para cache em rotas de páginas
  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (networkResponse.status === 200) {
          const clone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return networkResponse;
      })
      .catch(() => {
        return caches.match(event.request).then((cached) => {
          if (cached) return cached;
          // Fallback p/ landing SÓ em navegação de página: RSC/API/asset
          // offline tem que falhar honesto, não receber HTML com 200
          // (mascarava 404 e quebrava o payload com SyntaxError).
          const isNavigation = event.request.mode === 'navigate'
            || event.request.destination === 'document';
          if (isNavigation) return caches.match('/');
          return new Response('', { status: 504, statusText: 'Offline' });
        });
      })
  );
});

// --- Notificações push (opt-in; ver docs/push-notifications.md) ---
// Só exibe o que o servidor mandar para quem assinou. Sem assinatura
// (estado atual, sem VAPID configurado), este handler nunca dispara.

function safePushUrl(rawUrl) {
  // Só caminhos do próprio site: nada de URL externa vinda do payload.
  if (typeof rawUrl !== 'string') return '/dashboard';
  if (!rawUrl.startsWith('/') || rawUrl.startsWith('//')) return '/dashboard';
  return rawUrl;
}

self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { body: event.data ? event.data.text() : '' };
  }

  const title =
    typeof payload.title === 'string' && payload.title.trim()
      ? payload.title.slice(0, 80)
      : 'Bola na Rede: Carreira';
  const body = typeof payload.body === 'string' ? payload.body.slice(0, 200) : '';

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: typeof payload.tag === 'string' ? payload.tag.slice(0, 64) : 'bola-na-rede',
      data: { url: safePushUrl(payload.url) },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = safePushUrl(event.notification.data && event.notification.data.url);
  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if ('focus' in client) {
            if ('navigate' in client) {
              client.navigate(targetUrl).catch(() => {});
            }
            return client.focus();
          }
        }
        return self.clients.openWindow(targetUrl);
      })
  );
});

// Se o navegador trocar a assinatura, tenta reassinar com a mesma chave e
// avisar o servidor. Hoje o endpoint responde 501 (não configurado) e a
// falha é ignorada em silêncio — sem loop de retry.
self.addEventListener('pushsubscriptionchange', (event) => {
  const oldSubscription = event.oldSubscription;
  if (!oldSubscription || !oldSubscription.options) return;
  event.waitUntil(
    self.registration.pushManager
      .subscribe(oldSubscription.options)
      .then((subscription) =>
        fetch('/api/push/subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(subscription.toJSON()),
        })
      )
      .catch(() => {})
  );
});
