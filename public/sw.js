// Service Worker Oficial - Bola na Rede: Carreira
// Cache inteligente offline e aceleração para Celular e PC
//
// v4 (21/12/2026): caches separados por tipo, cada um com teto de
// entradas e teto aproximado de bytes (via Content-Length; resposta
// sem o header conta só no teto de entradas, que é o limite duro).
// Ao passar do teto, eviction FIFO: sai a entrada mais antiga.
// Como todo put apaga a chave antes de gravar, a ordem da fila é a
// ordem do último uso em páginas/RSC (network-first grava sempre) e
// a ordem de inserção nos cache-first (chunk de build velho, com
// hash antigo, é o mais antigo e sai primeiro).
// O save do jogo é localStorage e não passa por aqui.

const VERSION = 'v4';
const CACHES = {
  // Shell fixo do install: nunca sofre eviction.
  precache: { name: `bola-na-rede-precache-${VERSION}` },
  // Documentos HTML (network-first). Chave = pathname, sem query:
  // o app não lê searchParams, e assim ?utm=... não multiplica entrada.
  pages: { name: `bola-na-rede-pages-${VERSION}`, maxEntries: 30, maxBytes: 8 * 1024 * 1024 },
  // Payload RSC do Next (?_rsc=...). Chave = URL completa, porque o
  // payload pode variar com a árvore de rotas; o teto curto é o que
  // impede o crescimento infinito que a v3 tinha.
  rsc: { name: `bola-na-rede-rsc-${VERSION}`, maxEntries: 24, maxBytes: 4 * 1024 * 1024 },
  // Chunks com hash, imagens, ícones e fontes (cache-first) +
  // arquivos estáticos sem hash (stale-while-revalidate).
  static: { name: `bola-na-rede-static-${VERSION}`, maxEntries: 150, maxBytes: 20 * 1024 * 1024 },
  // Modelos 3D do chibi (.glb ~2MB o corpo). Teto próprio pra um
  // modelo novo nunca expulsar página/chunk, e vice-versa.
  models: { name: `bola-na-rede-models-${VERSION}`, maxEntries: 8, maxBytes: 12 * 1024 * 1024 },
};
const CURRENT_CACHES = Object.values(CACHES).map((c) => c.name);

const STATIC_ASSETS = [
  '/',
  '/jogar',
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
    caches.open(CACHES.precache.name).then((cache) =>
      // Um por um: se um asset falhar, os outros ainda entram
      // (cache.addAll derrubava o install inteiro por um 404).
      Promise.all(
        STATIC_ASSETS.map((asset) => cache.add(asset).catch(() => {}))
      )
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => !CURRENT_CACHES.includes(key))
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

// --- Limite e eviction ---

function contentLength(response) {
  const raw = response.headers.get('content-length');
  const size = raw ? Number(raw) : 0;
  return Number.isFinite(size) && size > 0 ? size : 0;
}

// Apaga as entradas mais antigas até caber nos tetos. Nunca apaga a
// última entrada restante (a recém-gravada fica, mesmo se sozinha
// passar do teto de bytes: melhor um modelo grande em cache do que
// baixar 2MB toda vez).
async function trimCache(cache, limits) {
  if (!limits.maxEntries && !limits.maxBytes) return;
  let keys = await cache.keys();
  while (keys.length > 1 && limits.maxEntries && keys.length > limits.maxEntries) {
    await cache.delete(keys[0]);
    keys = keys.slice(1);
  }
  if (!limits.maxBytes || keys.length <= 1) return;
  const sizes = [];
  let total = 0;
  for (const key of keys) {
    const cached = await cache.match(key);
    const size = cached ? contentLength(cached) : 0;
    sizes.push(size);
    total += size;
  }
  let index = 0;
  while (total > limits.maxBytes && keys.length - index > 1) {
    await cache.delete(keys[index]);
    total -= sizes[index];
    index += 1;
  }
}

// Grava respeitando o teto. Se o navegador recusar por cota cheia,
// esvazia metade das entradas mais antigas e tenta uma vez; se ainda
// falhar, segue sem cache (a resposta já foi entregue à página).
async function putWithLimit(cacheName, limits, key, response) {
  const cache = await caches.open(cacheName);
  // Clone antes do put: se o put falhar por cota, o corpo original
  // já foi consumido e só o clone serve pra segunda tentativa.
  const backup = response.clone();
  try {
    await cache.delete(key);
    await cache.put(key, response);
  } catch {
    try {
      const keys = await cache.keys();
      const half = Math.floor(keys.length / 2);
      for (let i = 0; i < half; i += 1) await cache.delete(keys[i]);
      await cache.put(key, backup);
    } catch {
      return;
    }
  }
  await trimCache(cache, limits).catch(() => {});
}

function isCacheable(response) {
  if (!response || response.status !== 200) return false;
  const cacheControl = (response.headers.get('cache-control') || '').toLowerCase();
  if (cacheControl.includes('no-store') || cacheControl.includes('private')) return false;
  if (response.headers.get('set-cookie')) return false;
  return true;
}

// --- Classificação da requisição ---

const MODEL_PATTERN = /\.(glb|gltf)(\.b64)?$/i;
const MEDIA_PATTERN = /\.(mp4|webm|mov|mp3|ogg|wav|m4a)$/i;
const STATIC_PATTERN = /\.(css|js|mjs|json|woff2?|ttf|otf|eot|png|jpe?g|webp|avif|gif|svg|ico)$/i;

function classify(url, request) {
  // API dinâmica nunca entra em cache (ranking, push, etc.):
  // offline tem que falhar honesto, não servir dado velho.
  if (url.pathname.startsWith('/api/')) return null;
  if (url.pathname === '/sw.js') return null;
  // Vídeo/áudio usa Range (206) e o cache do navegador já cuida;
  // guardar resposta parcial/full aqui só quebra o player.
  if (request.headers.get('range')) return null;
  if (request.destination === 'video' || request.destination === 'audio') return null;
  if (MEDIA_PATTERN.test(url.pathname)) return null;

  if (MODEL_PATTERN.test(url.pathname)) {
    return { bucket: CACHES.models, key: url.pathname, strategy: 'cache-first' };
  }

  const isRsc =
    url.searchParams.has('_rsc') || request.headers.get('rsc') === '1';
  if (isRsc) {
    return { bucket: CACHES.rsc, key: url.href, strategy: 'network-first' };
  }

  const isNavigation =
    request.mode === 'navigate' || request.destination === 'document';
  if (isNavigation) {
    return { bucket: CACHES.pages, key: url.pathname, strategy: 'network-first' };
  }

  // Chunk com hash do Next e imagem/ícone/fonte: nome muda quando o
  // conteúdo muda, cache-first é seguro.
  if (
    url.pathname.startsWith('/_next/static/') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname.startsWith('/images/') ||
    /\.(png|jpe?g|webp|avif|gif|svg|ico|woff2?|ttf|otf|eot)$/i.test(url.pathname)
  ) {
    return { bucket: CACHES.static, key: url.pathname, strategy: 'cache-first' };
  }

  // Estático sem hash (ex.: /chibi3d/app.js, manifest): entrega o
  // cache na hora e atualiza por trás, pra deploy novo não ficar
  // preso na versão velha até o próximo bump do SW.
  if (STATIC_PATTERN.test(url.pathname)) {
    return { bucket: CACHES.static, key: url.pathname, strategy: 'stale-while-revalidate' };
  }

  // Qualquer outro GET same-origin (ex.: fetch de dados .txt/.xml):
  // network-first no cache de páginas, chave sem query.
  return { bucket: CACHES.pages, key: url.pathname, strategy: 'network-first' };
}

async function cacheFirst(event, bucket, key) {
  const cached = await caches.match(key, { cacheName: bucket.name });
  if (cached) return cached;
  const response = await fetch(event.request);
  if (isCacheable(response)) {
    event.waitUntil(putWithLimit(bucket.name, bucket, key, response.clone()));
  }
  return response;
}

async function staleWhileRevalidate(event, bucket, key) {
  const cached = await caches.match(key, { cacheName: bucket.name });
  const network = fetch(event.request)
    .then((response) => {
      if (isCacheable(response)) {
        return putWithLimit(bucket.name, bucket, key, response.clone()).then(
          () => response
        );
      }
      return response;
    })
    .catch(() => null);
  if (cached) {
    event.waitUntil(network);
    return cached;
  }
  const response = await network;
  if (response) return response;
  return new Response('', { status: 504, statusText: 'Offline' });
}

async function networkFirst(event, bucket, key) {
  try {
    const response = await fetch(event.request);
    if (isCacheable(response)) {
      event.waitUntil(putWithLimit(bucket.name, bucket, key, response.clone()));
    }
    return response;
  } catch {
    const cached = await caches.match(key, { cacheName: bucket.name });
    if (cached) return cached;
    const isNavigation =
      event.request.mode === 'navigate' ||
      event.request.destination === 'document';
    if (isNavigation) {
      // Precache tem '/' e '/jogar': jogo abre offline mesmo se a
      // página tiver sido expulsa do cache runtime.
      const shell =
        (await caches.match(key, { cacheName: CACHES.precache.name })) ||
        (await caches.match('/', { cacheName: CACHES.precache.name }));
      if (shell) return shell;
    }
    // RSC/API/asset offline falha honesto (504), não recebe HTML
    // com 200 mascarando o erro.
    return new Response('', { status: 504, statusText: 'Offline' });
  }
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  const target = classify(url, event.request);
  if (!target) return; // navegador cuida (API, mídia, Range...)

  if (target.strategy === 'cache-first') {
    event.respondWith(cacheFirst(event, target.bucket, target.key));
  } else if (target.strategy === 'stale-while-revalidate') {
    event.respondWith(staleWhileRevalidate(event, target.bucket, target.key));
  } else {
    event.respondWith(networkFirst(event, target.bucket, target.key));
  }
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
