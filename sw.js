// Service worker: la app funciona sin internet y se actualiza sola al publicar una versión nueva.
const VERSION = 'v9';
const CACHE = `entreno-${VERSION}`;
const SHELL = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css', 'data/plan.json',
  'js/app.js', 'js/util.js', 'js/store.js', 'js/strong.js', 'js/exercises.js', 'js/progression.js', 'js/model.js',
  'js/runs.js', 'js/charts.js', 'js/icons.js',
  'js/views/hoy.js', 'js/views/importar.js', 'js/views/carrera.js', 'js/views/editar.js', 'js/views/semana.js',
  'js/views/mes.js', 'js/views/progreso.js', 'js/views/plan.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('entreno-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  // Código de la app: primero la red (para coger actualizaciones), si no hay, la caché.
  if (url.origin === location.origin) {
    e.respondWith(fetch(e.request).then((r) => {
      const copy = r.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('index.html'))));
    return;
  }
  // Fuentes y librerías externas: caché primero.
  if (/fonts\.(googleapis|gstatic)\.com|cdn\.jsdelivr\.net/.test(url.host)) {
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((r) => {
      const copy = r.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
      return r;
    })));
  }
});
