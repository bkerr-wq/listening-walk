// Cache only this install's public app shell; recordings stay in IndexedDB.
const scope = new URL(self.registration.scope);
const prefix = `listening-walk:${scope.pathname}:`;
const cacheName = prefix + 'v0.1.0';
const mandatory = ['index.html', 'app.js', 'data.js', 'manifest.webmanifest',
  'icon.svg', 'icon-192.png', 'icon-512.png'];
const optional = ['styles.css'];
const assets = new Set([...mandatory, ...optional].map(path => new URL(path, scope).href));
const home = new URL('index.html', scope).href;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    // Bypass the HTTP cache when assembling a new release.
    const request = path => new Request(new URL(path, scope), { cache: 'reload' });
    await cache.addAll(mandatory.map(request));
    await Promise.all(optional.map(path => cache.add(request(path)).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || req.headers.has('Range')) return;
  const url = new URL(req.url);
  if (url.origin !== scope.origin) return;
  url.search = '';
  url.hash = '';
  const shellNavigation = req.mode === 'navigate' && (url.href === scope.href || url.href === home);
  if (!shellNavigation && !assets.has(url.href)) return;
  const key = shellNavigation ? home : url.href;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName).catch(() => null);
    const saved = await cache?.match(key).catch(() => null);
    if (saved) return saved;
    const response = await fetch(req);
    if (cache && response.ok) await cache.put(key, response.clone()).catch(() => {});
    return response;
  })());
});
