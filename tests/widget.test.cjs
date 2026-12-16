const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { readFileSync } = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright-core');
const { createServer } = require('../scripts/server.cjs');

// Reproducir las cabeceras globales sencillas del sitio estático sin depender de Netlify.
function globalHeaders() {
  const config = readFileSync(path.join(__dirname, '../netlify.toml'), 'utf8');
  const rule = config.split('[[headers]]').find(part => /for\s*=\s*"\/\*"/.test(part));
  const headers = rule?.split('[headers.values]')[1] || '';
  return Object.fromEntries([...headers.matchAll(/^\s*([\w-]+)\s*=\s*"([^"]+)"\s*$/gm)]
    .map(([, name, value]) => [name, value]));
}

async function listen(t, server, host) {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.close(); server.closeAllConnections(); });
  return 'http://' + host + ':' + server.address().port;
}

test('Netlify restringe los recursos y permisos del probador sin delegar la cámara a terceros', () => {
  const headers = globalHeaders();
  assert.equal(headers['X-Content-Type-Options'], 'nosniff');
  assert.equal(headers['Referrer-Policy'], 'no-referrer');
  assert.match(headers['Permissions-Policy'], /camera=\(self\)/);
  assert.match(headers['Permissions-Policy'], /microphone=\(\)/);
  const policy = headers['Content-Security-Policy'];
  assert.match(policy, /default-src 'self'/);
  assert.match(policy, /worker-src 'self'/);
  assert.match(policy, /script-src [^;]*'wasm-unsafe-eval'/);
  assert.doesNotMatch(policy, /script-src [^;]*(?:'unsafe-inline'|'unsafe-eval'|\*)/);
});

test('El widget aísla la tienda en otro origen y permite cámara sintética y descarga', async t => {
  const app = createServer();
  const headers = globalHeaders();
  app.prependListener('request', (_, res) => {
    for (const [name, value] of Object.entries(headers)) res.setHeader(name, value);
  });
  const base = await listen(t, app, 'localhost') + '/probador/';
  const store = await listen(t, http.createServer((_, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end('<!doctype html><title>Tienda QA</title><script src="' + base + 'widget.js" data-tienda="demo" async></script>');
  }), '127.0.0.1');
  const browser = await chromium.launch({
    channel: process.env.CHROME_CHANNEL || 'chrome',
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream']
  });
  t.after(() => browser.close());
  const page = await browser.newPage({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  page.on('console', msg => {
    if (/content security policy|permissions policy/i.test(msg.text())) errors.push(msg.text());
  });
  await page.context().route('**/*', route => {
    const url = route.request().url();
    return url.startsWith(base) || url.startsWith(store + '/') ? route.continue() : route.abort();
  });
  await page.goto(store + '/');
  await page.getByRole('button', { name: 'Pruébatelo' }).click();
  const embed = page.locator('iframe[title="Probador virtual"]');
  const frame = embed.contentFrame();
  const start = frame.getByRole('button', { name: 'Encender cámara' });
  await start.waitFor();
  assert.equal(await embed.getAttribute('src'), base + '#/t/demo');
  assert.equal(await frame.locator('title').textContent(), 'Atajo Probador');
  assert.deepEqual(await embed.evaluate(el => [...el.sandbox].sort()), [
    'allow-downloads', 'allow-popups', 'allow-popups-to-escape-sandbox', 'allow-same-origin', 'allow-scripts'
  ]);
  assert.equal(await frame.locator('body').evaluate(() => document.referrer), '');
  assert.equal(await frame.locator('.to-card').count(), 7);
  // El permiso y la captura deben funcionar desde el primer cuadro, sin esperar inferencia.
  await start.click();
  await frame.locator('.to-splash[hidden]').waitFor({ state: 'attached' });
  assert.equal(await frame.locator('video').evaluate(el => el.srcObject.getVideoTracks()[0].readyState), 'live');
  const [photo] = await Promise.all([
    page.waitForEvent('download'), frame.getByRole('button', { name: 'Tomar foto' }).click()
  ]);
  assert.match(photo.suggestedFilename(), /^probador-demo-\d+\.png$/);
  assert.equal(await photo.failure(), null);
  await page.getByRole('button', { name: 'Cerrar probador' }).click();
  assert.equal(await embed.count(), 0);
  assert.equal(page.url(), store + '/');
  assert.deepEqual(errors, []);
});
