// Change VERSION whenever any file below changes, or phones keep the old copy.
const PREFIX = 'gratitude-garden-';
const VERSION = '1';
const CACHE = PREFIX + VERSION;
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/style.css',
  'js/app.js', 'js/dates.js', 'js/finale.js', 'js/flower.js', 'js/jar.js', 'js/meadow.js', 'js/sample.js', 'js/store.js',
  'fonts/averia-serif-400.woff2', 'fonts/averia-serif-700.woff2', 'fonts/averia-sans-400.woff2', 'fonts/averia-sans-700.woff2',
  'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  // Other sites on the same github.io account share this cache list: only clear our own.
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.endsWith('.ics')) return;
  e.respondWith(caches.open(CACHE)
    .then((c) => c.match(e.request, { ignoreSearch: true }))
    .then((hit) => hit || fetch(e.request)));
});
