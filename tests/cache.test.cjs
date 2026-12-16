const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { runInNewContext } = require("node:vm");

const source = readFileSync(join(__dirname, "../web/probador/sw.js"), "utf8");
const scope = "https://ejemplo.test/probador/";
const cdn = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm/vision_wasm_internal.wasm";

// Node carece de CacheStorage. Varias instalaciones comparten los datos del origen.
function worker(base = scope, stores = new Map()) {
  const events = {};
  const self = {
    registration: { scope: base }, location: new URL("sw.js", base),
    addEventListener(type, listener) { events[type] = listener; },
    skipWaiting() {}, clients: { claim() {} },
  };
  const url = req => new URL(req.url || req, base).href;
  const caches = {
    keys: async () => [...stores.keys()],
    delete: async name => stores.delete(name),
    async open(name) {
      if (!stores.has(name)) stores.set(name, new Map());
      const entries = stores.get(name);
      return {
        async addAll(files) {
          for (const file of files) entries.set(url(file), new Response(url(file)));
        },
        async put(req, value) { entries.set(url(req), value); },
        async match(req) { return entries.get(url(req))?.clone(); },
      };
    },
    async match(req) {
      for (const name of stores.keys()) {
        const hit = await (await caches.open(name)).match(req);
        if (hit) return hit;
      }
    },
  };
  let online = false;
  async function fetch(req) {
    if (!online) throw new TypeError("sin red");
    return new Response("red " + url(req));
  }
  runInNewContext(source, { self, caches, fetch, URL, Response });
  return {
    stores, caches,
    setOnline(value) { online = value; },
    lifecycle(type) {
      let done;
      events[type]({ waitUntil(p) { done = p; } });
      return done;
    },
    get(path, mode = "cors") {
      let response;
      const request = { method: "GET", mode, url: url(path) };
      events.fetch({ request, respondWith(p) { response = p; }, waitUntil() {} });
      return response;
    },
  };
}

test("activar limpia versiones anteriores del propio ámbito y conserva cachés ajenas", async () => {
  const app = worker();
  const old = "probador:" + encodeURIComponent(scope) + ":app-v0";
  for (const key of ["tienda", "probador-v1", old]) await app.caches.open(key);
  await app.lifecycle("install");
  await app.lifecycle("activate");
  assert.ok(app.stores.has("tienda"));
  assert.ok(app.stores.has("probador-v1")); // versión sin ámbito, propiedad ambigua
  assert.ok(!app.stores.has(old));
  assert.equal(await (await app.get("js/app.js")).text(), scope + "js/app.js");
});

test("dos ámbitos del mismo origen no comparten el motor de la CDN", async () => {
  const app = worker();
  app.setOnline(true);
  await app.get(cdn);
  app.setOnline(false);
  const other = worker(scope + "otra/", app.stores);
  await other.lifecycle("activate");
  await assert.rejects(other.get(cdn), /sin red/);
  assert.equal(await (await app.get(cdn)).text(), "red " + cdn);
});

test("sin red solo se usa el código de la aplicación instalada", async () => {
  const app = worker();
  await (await app.caches.open("otra")).put("js/app.js", new Response("ajeno"));
  await app.lifecycle("install");
  assert.equal(await (await app.get("js/app.js")).text(), scope + "js/app.js");
});

test("la página de inicio se reserva para navegaciones sin conexión", async () => {
  const app = worker();
  await app.lifecycle("install");
  assert.equal(await (await app.get("panel", "navigate")).text(), scope + "index.html");
  await assert.rejects(app.get("datos.bin"), /sin red/);
  await assert.rejects(app.get("datos.bin", "navigate"), /sin red/);
  await assert.rejects(app.get("js/falta.js"), /sin red/);
  await assert.rejects(app.get("models/falta.task"), /sin red/);
});

test("la precarga deja la librería de visión disponible sin red", async () => {
  const app = worker();
  await app.lifecycle("install");
  assert.equal(await (await app.get("lib/vision_bundle.mjs")).text(), scope + "lib/vision_bundle.mjs");
});

test("no intercepta rutas de otra app ni binarios externos ajenos a MediaPipe", () => {
  const app = worker();
  assert.equal(app.get("../otra/js/app.js"), undefined);
  assert.equal(app.get("https://otra.test/motor.wasm"), undefined);
});

test("el diagnóstico funciona sin red y nunca reutiliza una revisión antigua", async () => {
  const app = worker();
  await app.lifecycle("install");
  assert.equal(await (await app.get("js/diagnostics.js")).text(), scope + "js/diagnostics.js");
  assert.equal(app.get("revision.json"), undefined);
});
