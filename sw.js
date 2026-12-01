const CACHE = 'janova-zonas-v22';
const TILES = 'janova-tiles-v1';
const MAX_TILES = 600;
const SHELL = [
  './', 'index.html', 'manifest.webmanifest',
  'vendor/leaflet.js', 'vendor/leaflet.css',
  'vendor/images/layers.png', 'vendor/images/layers-2x.png',
  'vendor/images/marker-icon.png', 'vendor/images/marker-icon-2x.png', 'vendor/images/marker-shadow.png',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/logo.png',
  'favicon.ico', 'icons/favicon-32.png', 'icons/favicon-16.png', 'bg.svg'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== TILES).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// Mismo origen: sirve de caché y actualiza en segundo plano. Teselas del mapa (otro origen): directo a la red.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname === 'server.arcgisonline.com') {
    // Teselas del mapa: red primero; se guardan las vistas para verlas sin internet
    e.respondWith(
      fetch(req).then(res => {
        if (res && (res.ok || res.type === 'opaque')) {
          const copy = res.clone();
          caches.open(TILES).then(async c => {
            await c.put(req, copy);
            const ks = await c.keys();
            if (ks.length > MAX_TILES) for (const k of ks.slice(0, ks.length - MAX_TILES)) await c.delete(k);
          });
        }
        return res;
      }).catch(() => caches.match(req).then(h => h || Response.error()))
    );
    return;
  }
  if (url.origin !== location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(hit => {
      const net = fetch(req).then(res => {
        if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
        return res;
      }).catch(() => hit || (req.mode === 'navigate' ? caches.match('index.html') : undefined));
      return hit || net;
    })
  );
});
