const { chromium } = require('playwright-core');
const { before, after } = require('node:test');
const { once } = require('node:events');
const assert = require('node:assert/strict');
const { createServer } = require('../scripts/server.cjs');

let browser, server, base;
before(async () => {
  server = createServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = 'http://localhost:' + server.address().port + '/probador/';
  browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', headless: true });
});
after(async () => {
  await browser?.close();
  server?.close();
});

async function openApp(t, path = '', options = {}) {
  const context = await browser.newContext({ serviceWorkers: 'block', ...options });
  const errors = [];
  t.after(async () => {
    await context.close();
    assert.deepEqual(errors, [], 'Errores JavaScript en la página: ' + errors.join(', '));
  });
  // Las pruebas usan el modelo y los binarios del repositorio, sin servicios externos.
  await context.route('**/*', route => {
    if (route.request().url().startsWith(base)) return route.continue();
    return route.abort();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  page.on('pageerror', err => errors.push(err.message));
  const response = await page.goto(base + path, { waitUntil: 'domcontentloaded' });
  assert.equal(response.status(), 200);
  await page.locator('#app > *').first().waitFor({state: 'attached'});
  return page;
}
module.exports = { openApp };
