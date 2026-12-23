/* Fa funzionare l'app senza rete. Cambia il numero a ogni aggiornamento dei file. */
const V = 'pesca-1';
const FILES = ['./', 'index.html', 'css/app.css', 'js/db.js', 'js/art.js', 'js/app.js', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', ...[400, 500, 600].map(w => `fonts/barlow-latin-${w}-normal.woff2`), 'fonts/barlow-condensed-latin-700-normal.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('pesca-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
