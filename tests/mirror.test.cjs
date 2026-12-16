const test = require('node:test');
const assert = require('node:assert/strict');
const { openApp } = require('./helpers.cjs');

for (const [width, height, path] of [[390, 844, '#/t/demo'], [1440, 900, '#/t/demo/totem']]) {
  test(`La compra no queda bajo el carrusel a ${width} × ${height}`, async t => {
    const page = await openApp(t, path, { viewport: { width, height } });
    // Aislar la geometría del estado de compra del detector de postura.
    const box = await page.evaluate(() => {
      const $ = s => document.querySelector(s);
      $('.to-splash').hidden = true;
      $('.to-buy').hidden = false;
      $('.to-buy-name').textContent = 'Camisa de lino';
      $('.to-buy-price').textContent = '$139.900';
      const buy = $('.to-buy').getBoundingClientRect();
      const card = $('.to-card').getBoundingClientRect();
      const info = $('.to-buy div');
      return { gap: card.top - buy.bottom, clipped: info.scrollWidth > info.clientWidth };
    });
    assert.ok(box.gap >= 0, 'La tarjeta tapa ' + (-box.gap) + ' px del botón de compra');
    assert.equal(box.clipped, false, 'El precio está cortado');
  });
}

for (const [width, height, path] of [[320, 568, '#/t/demo'], [390, 844, '#/t/demo'], [844, 390, '#/t/demo'], [1440, 900, '#/t/demo/totem']]) {
  test(`El espejo deja la prenda libre de controles a ${width} × ${height}`, async t => {
    const page = await openApp(t, path, { viewport: { width, height } });
    const result = await page.evaluate(() => {
      const $ = s => document.querySelector(s);
      $('.to-splash').hidden = true;
      $('.to-buy').hidden = false;
      $('.to-status').textContent = $('.to-buy-name').textContent = 'Camisa de cuadros';
      $('.to-buy-price').textContent = '$129.900';
      $('.to-cta').textContent = 'Compartir por WhatsApp';
      const view = $('.to-view').getBoundingClientRect();
      const overlaps = selector => {
        const r = $(selector).getBoundingClientRect();
        return r.left < view.right && view.left < r.right && r.top < view.bottom && view.top < r.bottom;
      };
      const visible = selector => {
        const r = $(selector).getBoundingClientRect();
        return r.width > 5 && r.height > 5 && r.left >= 0 && r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth;
      };
      return {
        over: ['.to-buy', '.to-cta', '.to-rail'].filter(overlaps),
        clipped: ['.to-buy-name', '.to-buy-price', '.to-cta'].filter(s => $(s).scrollWidth > $(s).clientWidth),
        missing: ['.to-buy-name', '.to-buy-price', '.to-cta', '.to-tools', '.to-rail'].filter(s => !visible(s)),
        duplicate: visible('.to-status'),
        area: view.width * view.height / (innerWidth * innerHeight)
      };
    });
    assert.deepEqual(result.over, [], 'Los controles cubren la imagen');
    assert.deepEqual(result.missing, [], 'Faltan controles visibles');
    assert.deepEqual(result.clipped, [], 'Se corta el nombre, el precio o la acción de compra');
    assert.equal(result.duplicate, false, 'El nombre se repite sobre la prenda');
    assert.ok(result.area > 0.6, 'La imagen ocupa menos del 60 % de la pantalla');
    assert.equal(await page.locator('.to').getByRole('status').count(), 1);
  });
}

test('Si se oculta una prenda se explica por qué su enlace no abre el espejo', async t => {
  const page = await openApp(t, '#/panel/prendas');
  const card = page.locator('.gcard').first();
  const link = await card.getByText('Probar', {exact: true}).getAttribute('href');
  await card.getByText('Ocultar', {exact: true}).click();
  await card.getByText('Oculta', {exact: true}).waitFor();
  await page.evaluate(hash => { location.hash = hash; }, link);
  await page.getByRole('link', { name: 'Probar otras prendas' }).waitFor();
  assert.equal(await page.locator('.to-start').count(), 0);
});
