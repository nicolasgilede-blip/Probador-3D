const test = require('node:test');
const assert = require('node:assert/strict');
const { openApp } = require('./helpers.cjs');

async function newShop(t) {
  const page = await openApp(t, '#/registro');
  await page.getByLabel('Nombre de la tienda').fill('Tienda QA');
  await page.getByLabel('WhatsApp de ventas').fill('+1 202 555 0147');
  await page.locator('form button[type=submit]').click();
  await page.getByRole('heading', { name: /Hola, Tienda QA/ }).waitFor();
  return page;
}

test('El catálogo demo conserva la publicación entre recargas y no ofrece probar una prenda oculta', async t => {
  const page = await openApp(t, '#/panel/prendas');
  const cards = page.locator('.gcard');
  await cards.first().waitFor();
  assert.equal(await cards.count(), 7);
  const oxford = cards.filter({ hasText: 'Camisa Oxford' });
  await oxford.getByText('Ocultar', {exact: true}).click();
  await oxford.getByText('Oculta', {exact: true}).waitFor();
  await page.reload();
  await oxford.getByText('Publicar', {exact: true}).waitFor();
  assert.equal(await oxford.getByRole('link', { name: 'Probar' }).count(), 0);
  await oxford.getByText('Publicar', {exact: true}).click();
  await oxford.getByRole('link', { name: 'Probar' }).waitFor();
});

test('Una tienda vacía explica cómo continuar antes de pedir acceso a la cámara', async t => {
  const page = await newShop(t);
  await page.locator('main').getByRole('link', { name: 'Abrir probador' }).click();
  await page.getByRole('heading', { name: /no tiene prendas publicadas/i }).waitFor();
  assert.equal(await page.locator('.to-start').count(), 0);
  assert.match(await page.locator('#app').innerText(), /sin prendas|no tiene prendas/i);
  await page.getByRole('link', { name: /prenda/i }).click();
  await page.locator('#file').waitFor({ state: 'attached' });
});

test('Analítica no intenta inventar eventos de prendas en una tienda vacía', async t => {
  const page = await newShop(t);
  await page.getByRole('link', { name: 'Analítica' }).click();
  await page.locator('table').waitFor();
  assert.equal(await page.locator('#smp:enabled').count(), 0);
  assert.equal(await page.locator('.kpi b').first().innerText(), '0');
});

test('El QR y el widget funcionan al entrar por index.html con parámetros', async t => {
  const page = await openApp(t, 'index.html?origen=qa#/panel/compartir');
  const base = new URL('/probador/', page.url()).href;
  const url = await page.getByLabel('Enlace del probador').inputValue();
  assert.equal(url, base + '#/t/demo');
  assert.ok(await page.locator('.qr img').evaluate(img => img.complete && img.naturalWidth > 0));
  assert.equal(await page.getByLabel('Enlace del modo tótem').inputValue(), base + '#/t/demo/totem');
  const snippet = await page.locator('.code').innerText();
  assert.equal(snippet, '<script src="' + base + 'widget.js" data-tienda="demo" async></script>');
  await page.evaluate(html => {
    const template = document.createElement('template');
    template.innerHTML = html;
    const script = document.createElement('script');
    for (const {name, value} of template.content.firstElementChild.attributes) script.setAttribute(name, value);
    document.body.appendChild(script);
  }, snippet);
  await page.getByRole('button', { name: 'Pruébatelo' }).click();
  const frame = page.frameLocator('iframe');
  await frame.getByRole('button', { name: 'Encender cámara' }).waitFor();
  assert.equal(await frame.locator('.to-card').count(), 7);
  await page.getByRole('button', { name: 'Cerrar probador' }).click();
  assert.equal(await page.locator('iframe').count(), 0);
});

test('El detalle y el total cuentan la primera prenda y el cambio', async t => {
  const page = await openApp(t, '#/panel/prendas');
  await page.locator('.gcard').first().waitFor();
  await page.evaluate(async () => {
    const { db, session } = await import('./js/db.js');
    const shop = session.shopId;
    const [a, b] = await db.garments(shop);
    await db.track(shop, 'fit', { garmentId: a.id });
    await db.track(shop, 'try', { garmentId: b.id });
  });
  await page.getByRole('link', { name: 'Inicio' }).click();
  assert.equal(await page.locator('.kpi').filter({hasText:'Prendas probadas'}).locator('b').innerText(), '2');
  await page.getByRole('link', { name: 'Analítica' }).click();
  for (const name of ['Camisa Oxford', 'Camisa de lino']) {
    const row = page.locator('tbody tr').filter({ hasText: name });
    assert.equal(await row.locator('td').nth(1).innerText(), '1');
  }
});

test('Si IndexedDB está bloqueado se explica cómo volver a intentar', async t => {
  const page = await openApp(t);
  await page.addInitScript(() => {
    indexedDB.open = () => { throw new DOMException('Storage unavailable', 'SecurityError'); };
  });
  await page.reload();
  assert.match(await page.locator('#app').innerText(), /almacenamiento/i);
  assert.equal(await page.getByRole('button', { name: /reintentar/i }).count(), 1);
});

test('Una fotografía de prenda recorre el asistente, se publica y aparece en el espejo', async t => {
  const page = await newShop(t);
  await page.getByRole('link', { name: 'Subir prenda', exact: true }).click();
  const data = await page.evaluate(() => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 600;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, 600, 600);
    ctx.fillStyle = '#153c70';
    ctx.fillRect(160, 90, 280, 430);
    ctx.fillRect(55, 90, 490, 110);
    return cv.toDataURL().split(',')[1];
  });
  await page.locator('#file').setInputFiles({name:'camiseta.png', mimeType:'image/png', buffer:Buffer.from(data,'base64')});
  await page.getByRole('button', {name:/Continuar/}).click();
  await page.locator('#cv canvas').waitFor();
  await page.getByRole('button', {name:'Se ve bien'}).click();
  await page.getByRole('button', {name:'Continuar'}).click();
  await page.getByLabel('Nombre de la prenda').fill('Camiseta de prueba');
  await page.getByRole('button', {name:'Guardar y publicar'}).click();
  await page.locator('.gcard').filter({hasText:'Camiseta de prueba'}).getByText('Probar').click();
  await page.locator('.to-start').waitFor();
  assert.equal(await page.locator('.to-card b').innerText(), 'Camiseta de prueba');
});
