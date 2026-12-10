// Balloons service worker (BP-37). Hand-written on purpose: the build plugin in pwaPlugin.ts
// replaces the two placeholders below with the precache list and a content hash.
// Strategy (PLAN §11 Q10): the app shell and bundles are precached and served cache-first, one
// cache per build. Dailies are generated on the device (PLAN §7), so nothing else is cached.
// It never calls skipWaiting by itself: the page asks for it when the player clicks "Reload".

const PRECACHE_URLS = /* __PRECACHE_URLS__ */ [];
const BUILD_HASH = /* __BUILD_HASH__ */ 'dev';

const PRECACHE_PREFIX = 'bp-precache-';
const PRECACHE_NAME = `${PRECACHE_PREFIX}${BUILD_HASH}`;
// Module scripts are fetched with an Origin header that the precache request did not have; a host
// that sends `Vary: Origin` would otherwise make every bundle a cache miss offline.
const PRECACHE_MATCH = { cacheName: PRECACHE_NAME, ignoreVary: true };
// Caches of the earlier design, which fetched daily files; removed when this worker activates.
const RETIRED_CACHE_NAMES = ['bp-daily', 'bp-daily-manifest'];

const SCOPE_PATH = new URL(self.registration.scope).pathname;
const SHELL_PATH = `${SCOPE_PATH}index.html`;

self.addEventListener('install', (event) => {
  event.waitUntil(precacheShell());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(removeOldCaches().then(() => self.clients.claim()));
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
  if (request.mode === 'navigate') {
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

async function removeOldCaches() {
  const names = await caches.keys();
  await Promise.all(
    names
      .filter(
        (name) =>
          (name.startsWith(PRECACHE_PREFIX) && name !== PRECACHE_NAME) ||
          RETIRED_CACHE_NAMES.includes(name),
      )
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
