// Balloons service worker (BP-37). Hand-written on purpose: the build plugin in pwaPlugin.ts
// replaces the two placeholders below with the precache list and a content hash.
// Strategy (PLAN §11 Q10 and §7.2):
//   app shell and bundles  precached, served cache-first, one cache per build
//   daily/manifest.json    network first, 3 s timeout, then the cached copy
//   daily/YYYY/*.json      cache first (immutable), at most 60 entries
// It never calls skipWaiting by itself: the page asks for it when the player clicks "Reload".

const PRECACHE_URLS = /* __PRECACHE_URLS__ */ [];
const BUILD_HASH = /* __BUILD_HASH__ */ 'dev';

const PRECACHE_PREFIX = 'bp-precache-';
const PRECACHE_NAME = `${PRECACHE_PREFIX}${BUILD_HASH}`;
// Module scripts are fetched with an Origin header that the precache request did not have; a host
// that sends `Vary: Origin` would otherwise make every bundle a cache miss offline.
const PRECACHE_MATCH = { cacheName: PRECACHE_NAME, ignoreVary: true };
const DAILY_CACHE_NAME = 'bp-daily';
const MANIFEST_CACHE_NAME = 'bp-daily-manifest';
const MAX_DAILY_ENTRIES = 60;
const MANIFEST_TIMEOUT_MS = 3000;

const SCOPE_PATH = new URL(self.registration.scope).pathname;
const DAILY_MANIFEST_PATH = `${SCOPE_PATH}daily/manifest.json`;
const DAILY_FILE_PATTERN = new RegExp(`^${SCOPE_PATH}daily/\\d{4}/\\d{4}-\\d{2}-\\d{2}\\.json$`);
const SHELL_PATH = `${SCOPE_PATH}index.html`;

self.addEventListener('install', (event) => {
  event.waitUntil(precacheShell());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(removeOldPrecaches().then(() => self.clients.claim()));
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') {
    void self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) {
    return;
  }
  if (url.pathname === DAILY_MANIFEST_PATH) {
    event.respondWith(networkFirst(request, MANIFEST_CACHE_NAME));
  } else if (DAILY_FILE_PATTERN.test(url.pathname)) {
    event.respondWith(cacheFirst(request, DAILY_CACHE_NAME, MAX_DAILY_ENTRIES));
  } else if (request.mode === 'navigate') {
    event.respondWith(serveShell(request));
  } else {
    event.respondWith(servePrecached(request));
  }
});

async function precacheShell() {
  const cache = await caches.open(PRECACHE_NAME);
  // `reload` skips the HTTP cache, so a new build never precaches stale files.
  await cache.addAll(PRECACHE_URLS.map((url) => new Request(url, { cache: 'reload' })));
}

async function removeOldPrecaches() {
  const names = await caches.keys();
  await Promise.all(
    names
      .filter((name) => name.startsWith(PRECACHE_PREFIX) && name !== PRECACHE_NAME)
      .map((name) => caches.delete(name)),
  );
}

/** Hash routing: every navigation is the one precached page. */
async function serveShell(request) {
  const cached = await caches.match(SHELL_PATH, PRECACHE_MATCH);
  return cached ?? fetch(request);
}

async function servePrecached(request) {
  const cached = await caches.match(request, PRECACHE_MATCH);
  return cached ?? fetch(request);
}

async function cacheFirst(request, cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) {
    return cached;
  }
  const response = await fetch(request);
  if (response.ok) {
    await cache.put(request, response.clone());
    await trimCache(cache, maxEntries);
  }
  return response;
}

async function networkFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  const network = fetch(request).then(async (response) => {
    if (response.ok) {
      await cache.put(request, response.clone());
    }
    return response;
  });
  if (!cached) {
    return network;
  }
  const timeout = new Promise((resolve) => {
    setTimeout(() => resolve(cached), MANIFEST_TIMEOUT_MS);
  });
  return Promise.race([network.catch(() => cached), timeout]);
}

/** Keeps the newest `maxEntries` responses; `keys()` lists them oldest first. */
async function trimCache(cache, maxEntries) {
  const keys = await cache.keys();
  const surplus = keys.slice(0, Math.max(0, keys.length - maxEntries));
  await Promise.all(surplus.map((key) => cache.delete(key)));
}
