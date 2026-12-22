/* FAHRT FREI – Service Worker: erst das Netz, sonst der Zwischenspeicher (damit Updates sofort ankommen) */
const CACHE = 'fahrtfrei-v2-k22';
const FILES = ['./', 'index.html', 'manifest.json', 'js/util.js', 'js/routes.js', 'js/gfx.js', 'js/tex.js', 'js/post.js', 'js/world.js', 'js/scenery.js', 'js/train.js', 'js/audio.js', 'js/sim.js', 'js/hud.js', 'js/main.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES).catch(() => {})).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then((r) => { if (r && r.ok) { const cp = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, cp)); } return r; }).catch(() => caches.match(e.request)));
});
