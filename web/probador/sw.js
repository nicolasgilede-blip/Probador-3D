/* Service worker del probador: modo sin conexión (útil para el tótem de vitrina).
   - Archivos pesados (modelo de visión, motor wasm, librería, de esta web o de las CDN): primero la caché.
   - Páginas, estilos y código de la app: primero la red (siempre la última versión) y, sin internet, la caché.
   No guarda fotos ni video: la cámara se procesa en el equipo y nunca pasa por aquí. */
// CacheStorage se comparte entre todas las aplicaciones del mismo origen.
const SCOPE = self.registration.scope;
const PREFIX = "probador:" + encodeURIComponent(SCOPE) + ":";
const VERSION = PREFIX + "app-v1";
const HEAVY = PREFIX + "pesados-v1";
const SHELL = ["./", "index.html", "css/app.css", "favicon.svg", "widget.js", "vendor/qrcode.js",
  "js/app.js", "js/db.js", "js/engine.js", "js/garment.js", "js/filters.js", "js/ambient.js", "js/capture.js", "js/tryon.js",
  "js/vision.js", "js/vision-worker.js", "js/diagnostics.js"];
const isMediaPipe = url => url.startsWith("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@") ||
  url.startsWith("https://storage.googleapis.com/mediapipe-models/pose_landmarker/");

self.addEventListener("install", e => {
  e.waitUntil(Promise.all([
    caches.open(VERSION).then(c => c.addAll(SHELL)),
    caches.open(HEAVY).then(c => c.addAll(["lib/vision_bundle.mjs"])),
  ]).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(k => k.startsWith(PREFIX) && k !== VERSION && k !== HEAVY)
    .map(k => caches.delete(k))
  )).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const cdn = isMediaPipe(req.url);
  if (!cdn && !req.url.startsWith(SCOPE)) return;
  const path = new URL(req.url).pathname;
  if (path === new URL("revision.json", SCOPE).pathname) return;
  if (cdn || /\/(wasm|models|lib)\/|\.(wasm|task)$/.test(path)) {
    e.respondWith(caches.open(HEAVY).then(async c => {
      const hit = await c.match(req, { ignoreSearch: true });
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) e.waitUntil(c.put(req, res.clone()));
      return res;
    }));
    return;
  }
  e.respondWith(fetch(req).then(res => {
    if (res.ok) {
      const copy = res.clone();
      e.waitUntil(caches.open(VERSION).then(c => c.put(req, copy)));
    }
    return res;
  }).catch(async error => {
    const cache = await caches.open(VERSION);
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    if (req.mode === "navigate" && (!/\.[^/]+$/.test(path) || path.endsWith(".html"))) {
      const home = await cache.match("index.html");
      if (home) return home;
    }
    throw error;
  }));
});
