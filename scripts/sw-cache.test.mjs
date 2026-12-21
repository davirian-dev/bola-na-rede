// Teste focado do Service Worker (public/sw.js): teto/eviction de
// cache, RSC, offline e o que NÃO pode entrar em cache.
// Rodar: node --test scripts/sw-cache.test.mjs
// Fora do vitest de propósito (include é só src/**/*.test.ts), pra
// não mexer na suíte do jogo. Carrega o sw.js real num vm com mocks
// de Cache API e fetch.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const SW_SOURCE = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
const ORIGIN = 'https://bolanarede.davirian.live';

class MockCache {
  constructor(env) {
    this.env = env;
    this.map = new Map(); // chave -> Response (clone guardado)
    this.failNextPut = false;
  }
  norm(key) {
    return typeof key === 'string' ? key : key.url;
  }
  async add(url) {
    const response = await this.env.fetch({ url: ORIGIN + url, method: 'GET', headers: new Headers() });
    if (!response.ok) throw new TypeError(`cache.add falhou: ${url}`);
    await this.put(url, response);
  }
  async put(key, response) {
    if (this.failNextPut) {
      this.failNextPut = false;
      throw new DOMException('cota cheia', 'QuotaExceededError');
    }
    this.map.set(this.norm(key), response.clone());
  }
  async match(key) {
    const hit = this.map.get(this.norm(key));
    return hit ? hit.clone() : undefined;
  }
  async delete(key) {
    return this.map.delete(this.norm(key));
  }
  async keys() {
    return [...this.map.keys()];
  }
}

function makeEnv() {
  const listeners = {};
  const store = new Map(); // nome do cache -> MockCache
  const env = {
    online: true,
    // handler opcional: (url) => Response | null (null = padrão)
    handler: null,
    sizes: new Map(), // pathname -> content-length fingido
    store,
    async fetch(request) {
      if (!env.online) throw new TypeError('offline');
      const url = new URL(request.url);
      if (env.handler) {
        const custom = env.handler(url, request);
        if (custom) return custom;
      }
      const headers = {};
      if (env.sizes.has(url.pathname)) {
        headers['content-length'] = String(env.sizes.get(url.pathname));
      }
      return new Response(`body:${url.pathname}${url.search}`, { status: 200, headers });
    },
  };
  const caches = {
    async open(name) {
      if (!store.has(name)) store.set(name, new MockCache(env));
      return store.get(name);
    },
    async keys() {
      return [...store.keys()];
    },
    async delete(name) {
      return store.delete(name);
    },
    async match(key, options = {}) {
      if (options.cacheName) {
        const cache = store.get(options.cacheName);
        return cache ? cache.match(key) : undefined;
      }
      for (const cache of store.values()) {
        const hit = await cache.match(key);
        if (hit) return hit;
      }
      return undefined;
    },
  };
  const self = {
    location: { origin: ORIGIN },
    addEventListener: (type, fn) => { listeners[type] = fn; },
    skipWaiting: () => {},
    clients: { claim: async () => {}, matchAll: async () => [], openWindow: async () => {} },
    registration: { showNotification: async () => {}, pushManager: { subscribe: async () => {} } },
  };
  const context = vm.createContext({
    self, caches, fetch: env.fetch, URL, Response, Headers, console,
  });
  vm.runInContext(SW_SOURCE, context);

  async function dispatch(type, event) {
    const waits = [];
    event.waitUntil = (p) => waits.push(Promise.resolve(p));
    listeners[type](event);
    await Promise.all(waits);
    return event;
  }

  // Dispara um fetch pelo SW. Retorna { intercepted, response }.
  async function swFetch(path, { method = 'GET', mode = 'cors', destination = '', headers = {} } = {}) {
    const waits = [];
    let responsePromise = null;
    const event = {
      request: {
        url: path.startsWith('http') ? path : ORIGIN + path,
        method, mode, destination,
        headers: new Headers(headers),
      },
      respondWith(p) { responsePromise = Promise.resolve(p); },
      waitUntil(p) { waits.push(Promise.resolve(p)); },
    };
    listeners.fetch(event);
    if (!responsePromise) return { intercepted: false, response: null };
    const response = await responsePromise;
    await Promise.all(waits);
    return { intercepted: true, response };
  }

  return { env, store, dispatch, swFetch };
}

const MB = 1024 * 1024;

test('install precacheia / e /jogar mesmo com um asset falhando', async () => {
  const { env, store, dispatch } = makeEnv();
  env.handler = (url) =>
    url.pathname === '/favicon.ico' ? new Response('x', { status: 404 }) : null;
  await dispatch('install', {});
  const precache = store.get('bola-na-rede-precache-v4');
  assert.ok(precache, 'cache de precache v4 existe');
  assert.ok(precache.map.has('/'));
  assert.ok(precache.map.has('/jogar'));
  assert.ok(!precache.map.has('/favicon.ico'));
});

test('activate apaga o cache v3 e mantém os v4', async () => {
  const { store, dispatch } = makeEnv();
  store.set('bola-na-rede-v3', new MockCache({}));
  await dispatch('install', {});
  await dispatch('activate', {});
  assert.ok(!store.has('bola-na-rede-v3'));
  assert.ok(store.has('bola-na-rede-precache-v4'));
});

test('RSC ?_rsc= tem teto curto: 30 payloads viram 24, sai o mais antigo', async () => {
  const { store, swFetch } = makeEnv();
  for (let i = 0; i < 30; i += 1) {
    const { response } = await swFetch(`/jogar?_rsc=hash${i}`, { headers: { rsc: '1' } });
    assert.equal(response.status, 200);
  }
  const rsc = store.get('bola-na-rede-rsc-v4');
  assert.equal(rsc.map.size, 24);
  assert.ok(![...rsc.map.keys()].some((k) => k.includes('hash0')));
  assert.ok([...rsc.map.keys()].some((k) => k.includes('hash29')));
});

test('página normaliza query, abre offline e RSC offline falha honesto', async () => {
  const { env, store, dispatch, swFetch } = makeEnv();
  await dispatch('install', {});
  await swFetch('/jogar?utm_source=a', { mode: 'navigate', destination: 'document' });
  await swFetch('/jogar?utm_source=b', { mode: 'navigate', destination: 'document' });
  const pages = store.get('bola-na-rede-pages-v4');
  assert.deepEqual([...pages.map.keys()], ['/jogar'], 'uma entrada só, sem query');

  env.online = false;
  const offline = await swFetch('/jogar', { mode: 'navigate', destination: 'document' });
  assert.equal(offline.response.status, 200);
  assert.match(await offline.response.text(), /body:\/jogar/);

  const rscMiss = await swFetch('/dashboard?_rsc=nunca-visto', { headers: { rsc: '1' } });
  assert.equal(rscMiss.response.status, 504, 'RSC offline não recebe HTML disfarçado');
});

test('offline sem página em cache cai no shell do precache', async () => {
  const { env, dispatch, swFetch } = makeEnv();
  await dispatch('install', {});
  env.online = false;
  const nav = await swFetch('/jogar', { mode: 'navigate', destination: 'document' });
  assert.equal(nav.response.status, 200, '/jogar do precache abre offline');
  const unknown = await swFetch('/rota-nunca-visitada', { mode: 'navigate', destination: 'document' });
  assert.equal(unknown.response.status, 200);
  assert.match(await unknown.response.text(), /body:\/$/);
});

test('páginas: revisitar renova a posição na fila (não expulsa /jogar)', async () => {
  const { store, swFetch } = makeEnv();
  const nav = (p) => swFetch(p, { mode: 'navigate', destination: 'document' });
  await nav('/jogar');
  for (let i = 0; i < 29; i += 1) await nav(`/pagina-${i}`);
  await nav('/jogar'); // network-first regrava: /jogar vai pro fim da fila
  await nav('/pagina-nova'); // estoura o teto de 30
  const pages = store.get('bola-na-rede-pages-v4');
  assert.equal(pages.map.size, 30);
  assert.ok(pages.map.has('/jogar'), 'página revisitada sobrevive');
  assert.ok(!pages.map.has('/pagina-0'), 'a mais antiga sem revisita sai');
});

test('modelos .glb: teto de bytes próprio, sem expulsar página', async () => {
  const { env, store, swFetch } = makeEnv();
  await swFetch('/jogar', { mode: 'navigate', destination: 'document' });
  for (let i = 0; i < 10; i += 1) {
    env.sizes.set(`/chibi3d/assets/modelo-${i}.glb`, 2 * MB);
    await swFetch(`/chibi3d/assets/modelo-${i}.glb`);
  }
  const models = store.get('bola-na-rede-models-v4');
  assert.ok(models.map.size <= 8, 'teto de entradas');
  assert.ok(models.map.size * 2 * MB <= 12 * MB, 'teto de ~12MB');
  assert.ok(store.get('bola-na-rede-pages-v4').map.has('/jogar'));
});

test('modelo único maior que o teto fica em cache (não baixa toda vez)', async () => {
  const { env, store, swFetch } = makeEnv();
  env.sizes.set('/chibi3d/assets/corpo-base.glb', 20 * MB);
  await swFetch('/chibi3d/assets/corpo-base.glb');
  assert.equal(store.get('bola-na-rede-models-v4').map.size, 1);
});

test('estáticos: teto de 150 entradas expulsa chunk de build velho', async () => {
  const { store, swFetch } = makeEnv();
  for (let i = 0; i < 160; i += 1) {
    await swFetch(`/_next/static/chunks/chunk-${i}.js`);
  }
  const statik = store.get('bola-na-rede-static-v4');
  assert.equal(statik.map.size, 150);
  assert.ok(!statik.map.has('/_next/static/chunks/chunk-0.js'));
  assert.ok(statik.map.has('/_next/static/chunks/chunk-159.js'));
});

test('não intercepta API, vídeo, Range, POST nem cross-origin', async () => {
  const { swFetch } = makeEnv();
  assert.equal((await swFetch('/api/ranking')).intercepted, false);
  assert.equal((await swFetch('/videos/hero-loop.mp4', { destination: 'video' })).intercepted, false);
  assert.equal((await swFetch('/images/news/gol.webp', { headers: { range: 'bytes=0-99' } })).intercepted, false);
  assert.equal((await swFetch('/jogar', { method: 'POST' })).intercepted, false);
  assert.equal((await swFetch('https://outro.site/x.png')).intercepted, false);
  assert.equal((await swFetch('/sw.js')).intercepted, false);
});

test('não cacheia 404 nem no-store', async () => {
  const { env, store, swFetch } = makeEnv();
  env.handler = (url) => {
    if (url.pathname === '/images/sumiu.webp') return new Response('x', { status: 404 });
    if (url.pathname === '/images/privada.webp') {
      return new Response('x', { status: 200, headers: { 'cache-control': 'no-store' } });
    }
    return null;
  };
  await swFetch('/images/sumiu.webp');
  await swFetch('/images/privada.webp');
  const statik = store.get('bola-na-rede-static-v4');
  assert.ok(!statik || statik.map.size === 0);
});

test('estático sem hash é stale-while-revalidate (deploy novo entra)', async () => {
  const { env, swFetch } = makeEnv();
  let version = 'v1';
  env.handler = (url) =>
    url.pathname === '/chibi3d/app.js' ? new Response(version, { status: 200 }) : null;
  assert.equal(await (await swFetch('/chibi3d/app.js')).response.text(), 'v1');
  version = 'v2';
  assert.equal(await (await swFetch('/chibi3d/app.js')).response.text(), 'v1', 'entrega cache na hora');
  assert.equal(await (await swFetch('/chibi3d/app.js')).response.text(), 'v2', 'atualizou por trás');
});

test('cota cheia no put: esvazia metade dos antigos e grava', async () => {
  const { store, swFetch } = makeEnv();
  for (let i = 0; i < 4; i += 1) await swFetch(`/images/foto-${i}.webp`);
  const statik = store.get('bola-na-rede-static-v4');
  statik.failNextPut = true;
  const { response } = await swFetch('/images/foto-nova.webp');
  assert.equal(response.status, 200);
  assert.ok(statik.map.has('/images/foto-nova.webp'));
  assert.equal(statik.map.size, 3, 'metade antiga saiu pra caber');
});
