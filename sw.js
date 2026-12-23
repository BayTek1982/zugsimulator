/* FAHRT FREI – Service Worker: erst das Netz, sonst der Zwischenspeicher (damit Updates sofort ankommen) */
const CACHE = 'fahrtfrei-v3-1223';
const FILES = ['./', 'index.html', 'manifest.json', 'js/util.js', 'js/routes.js', 'js/gfx.js', 'js/tex.js', 'js/post.js', 'js/world.js', 'js/scenery.js', 'js/train.js', 'js/audio.js', 'js/sim.js', 'js/hud.js', 'js/main.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'three.min.js'];
const FONTS = 'https://fonts.googleapis.com/css2?family=Titillium+Web:wght@400;600;700;900&display=swap';
// Jede Datei einzeln ablegen: fehlt eine, sind die anderen trotzdem da. Die Schriften kommen mit in den Speicher.
async function fill() {
  const c = await caches.open(CACHE);
  await Promise.all(FILES.map((f) => c.add(f).catch(() => {})));
  try {
    const r = await fetch(FONTS); if (!r.ok) return;
    await c.put(FONTS, r.clone());
    const urls = [...new Set((await r.text()).match(/https:\/\/fonts\.gstatic\.com\/[^)'"]+/g) || [])];
    await Promise.all(urls.map((u) => c.add(u).catch(() => {})));
  } catch (e) { /* ohne Schriften geht es auch */ }
}
self.addEventListener('install', (e) => { e.waitUntil(fill().then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then((r) => { if (r && r.ok) { const cp = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, cp)); } return r; }).catch(async () => (await caches.match(e.request, { ignoreVary: true })) || (e.request.mode === 'navigate' && (await caches.match('index.html'))) || Response.error()));
});
