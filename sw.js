// Permite instalar la app y abrirla aunque la conexión falle.
const VERSION = 'aurum-v3';
const BASE = [
  './', 'index.html', 'config.js', 'manifest.webmanifest', 'css/estilos.css',
  'js/tema.js', 'js/comun.js', 'js/frases.js', 'js/app.js', 'assets/logo.png', 'assets/banner.jpg', 'assets/icon-192.png', 'assets/favicon.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(BASE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(n => Promise.all(n.filter(k => k.startsWith('aurum-') && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// Primero la red (así tus cambios se ven al instante); la copia guardada es solo respaldo.
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' })
      .then(r => {
        if (r.ok) { const copia = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copia)); }
        return r;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true })
        .then(r => r || (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error())))
  );
});
