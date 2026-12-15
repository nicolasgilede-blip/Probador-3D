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
