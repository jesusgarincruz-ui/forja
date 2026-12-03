/* Forja — caché para funcionar sin conexión */
importScripts('js/core.js'); // solo para conocer la lista de ejercicios con fotos
const CACHE = 'forja-v10';
// Las fotos de los ejercicios van en una caché aparte que se conserva entre versiones de la app
const MEDIA = 'forja-media-v1';
const FILES = ['./', 'index.html', 'css/app.css', 'js/core.js', 'js/analysis.js', 'js/service.js', 'js/cloud.js', 'js/app.js', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== MEDIA).map(k => caches.delete(k)))).then(() => self.clients.claim()));
  cacheAllMedia(); // en segundo plano: las fotos quedan disponibles sin conexión (unos 3 MB, una sola vez)
});
/** Descarga, de una en una, las fotos que aún no estén guardadas. */
async function cacheAllMedia() {
  try {
    const ids = Object.keys(self.Core.EXERCISES).filter(id => self.Core.hasMedia(id));
    const c = await caches.open(MEDIA);
    for (const id of ids) for (const n of [0, 1]) {
      const url = 'img/ex/' + id + '-' + n + '.jpg';
      if (await c.match(url)) continue;
      const res = await fetch(url);
      if (res.ok) await c.put(url, res);
    }
  } catch (e) { /* sin conexión o sin espacio: se reintenta en la próxima activación y al ver cada foto */ }
}
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // las llamadas al servicio de IA no se cachean
  // Fotos: caché primero (no cambian); si falta, se descarga y se guarda
  if (url.pathname.includes('/img/ex/')) {
    e.respondWith(caches.open(MEDIA).then(c => c.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(res => { if (res.ok) c.put(e.request, res.clone()); return res; }))));
    return;
  }
  // Resto: red primero (para recibir actualizaciones) y caché si no hay conexión
  // no-cache: revalida con el servidor para no servir versiones antiguas desde la caché HTTP
  const req = e.request.mode === 'navigate' ? fetch(e.request) : fetch(e.request, { cache: 'no-cache' });
  e.respondWith(req.then(res => {
    const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
