// LUMEN service worker: cache-first for the app shell so everything works offline after the first load.
// Bump CACHE when files change so old copies are replaced.
const CACHE = "lumen-v1";
const FILES = [
  "./",
  "icons/icon.svg",
  "index.html",
  "manifest.webmanifest",
  "src/data/glossary.js",
  "src/data/lessons.js",
  "src/engine/camera.js",
  "src/engine/exif.js",
  "src/engine/exposure.js",
  "src/engine/flash.js",
  "src/engine/histogram.js",
  "src/engine/lighting.js",
  "src/engine/noise.js",
  "src/engine/optics.js",
  "src/engine/whitebalance.js",
  "src/main.js",
  "src/render/renderer.js",
  "src/scenes/helpers.js",
  "src/scenes/library.js",
  "src/ui/controls.js",
  "src/ui/diagram.js",
  "src/ui/dom.js",
  "src/ui/explain.js",
  "src/ui/lab.js",
  "src/ui/offscreen.js",
  "src/ui/panels.js",
  "src/ui/progress-store.js",
  "src/ui/stage.js",
  "src/ui/store.js",
  "src/views/academy.js",
  "src/views/camera.js",
  "src/views/challenges.js",
  "src/views/coach.js",
  "src/views/diagnose.js",
  "src/views/dof.js",
  "src/views/exif.js",
  "src/views/experiments.js",
  "src/views/flash.js",
  "src/views/focus-controls.js",
  "src/views/focus.js",
  "src/views/glossary.js",
  "src/views/home.js",
  "src/views/lens.js",
  "src/views/lighting.js",
  "src/views/progress.js",
  "src/views/random.js",
  "src/views/simulator.js",
  "src/views/triangle.js",
  "src/views/wb.js",
  "styles.css"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request).then((res) => {
    const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return res;
  }).catch(() => caches.match("./index.html"))));
});
