// Caches the app so it opens instantly (and offline) after the first visit.
const CACHE = 'swing-check-v1';
const SHELL = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'icon.png',
  'js/app.js', 'js/events.js', 'js/extract.js', 'js/measure.js', 'js/feedback.js', 'js/render.js', 'js/store.js',
  'vendor/mediapipe/vision_bundle.mjs', 'vendor/mediapipe/wasm/vision_wasm_internal.js',
  'vendor/mediapipe/wasm/vision_wasm_internal.wasm', 'vendor/mediapipe/pose_landmarker_full.task'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const big = e.request.url.includes('/vendor/');
  e.respondWith(big
    ? caches.match(e.request).then(r => r || fetch(e.request))
    : fetch(e.request).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; })
        .catch(() => caches.match(e.request)));
});
