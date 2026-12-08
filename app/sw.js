// Keeps the app's own files on the phone so it opens instantly, even with weak
// signal. Pages are served from the phone first and refreshed in the
// background, so updates arrive on the next open. The large model files are
// stored separately by js/extract.js (Cache Storage "swing-check-model-v1").
const CACHE = 'swing-check-v2';
const SHELL = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'icon.png',
  'js/app.js', 'js/events.js', 'js/extract.js', 'js/measure.js', 'js/feedback.js', 'js/render.js', 'js/store.js',
  'vendor/mediapipe/vision_bundle.mjs', 'vendor/mediapipe/wasm/vision_wasm_internal.js'];
const BIG = /\.(wasm|task)$/;

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('swing-check-v') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || BIG.test(url.pathname)) return;
  e.respondWith(caches.open(CACHE).then(async c => {
    const cached = await c.match(e.request, { ignoreSearch: true });
    const fresh = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; });
    if (cached) { e.waitUntil(fresh.catch(() => {})); return cached; }
    return fresh;
  }));
});
