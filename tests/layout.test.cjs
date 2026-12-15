const test = require('node:test');
const assert = require('node:assert/strict');
const { openApp } = require('./helpers.cjs');

for (const path of ['#/', '#/planes', '#/panel/plan']) {
  test(`Los planes de ${path} aclaran el alcance y el precio de la demo`, async t => {
    const page = await openApp(t, path, { viewport: { width: 390, height: 844 } });
    await page.locator('.plan').first().waitFor();
    const text = await page.locator('main').innerText();
    assert.doesNotMatch(text, /XXX|días gratis|prueba gratis|fotos (realistas )?con IA al mes|modelos 3D al mes/i);
    assert.match(text, /precios? por definir/i);
    assert.match(text, /demo sin cobros/i);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  });
}

test('Todas las opciones del panel caben sin deslizar el menú móvil', async t => {
  const page = await openApp(t, '#/panel/prendas', { viewport: { width: 390, height: 844 } });
  const menu = page.getByRole('navigation', { name: 'Panel' });
  await menu.waitFor();
  for (const width of [390, 320, 768]) {
    await page.setViewportSize({ width, height: 844 });
    const hidden = await menu.getByRole('link').evaluateAll(links => links.filter(link => {
      const rect = link.getBoundingClientRect();
      return rect.left < 0 || rect.right > innerWidth || rect.bottom > innerHeight ||
        rect.height < 44 || link.scrollWidth > link.clientWidth;
    }).map(a => a.textContent));
    assert.deepEqual(hidden, [], 'Opciones ocultas o recortadas a ' + width + ' px');
  }
  for (const name of ['Analítica', 'Plan']) {
    const link = menu.getByRole('link', { name, exact: true });
    await link.click();
    await page.getByRole('heading', { name: name === 'Plan' ? /Tu plan/ : /Analítica/ }).waitFor();
    assert.equal(await link.getAttribute('aria-current'), 'page');
  }
});
