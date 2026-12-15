const test = require('node:test');
const assert = require('node:assert/strict');
const { openApp } = require('./helpers.cjs');

for (const [description, phone] of [
  ['vacío', ''], ['sin prefijo', '2025550147'], ['con letras', '+1 202 XYZ 0147'],
  ['incompleto', '+57 12'], ['con prefijo inválido', '+00012345678'],
]) {
  test('El registro detiene un WhatsApp ' + description, async t => {
    const page = await openApp(t, '#/registro');
    await page.getByLabel('Nombre de la tienda').fill('QA');
    const field = page.getByLabel('WhatsApp de ventas');
    await field.fill(phone);
    await page.locator('form button[type=submit]').click();
    assert.ok(await field.evaluate(el => !el.validity.valid), 'Debe explicar el error en el número');
    assert.equal(new URL(page.url()).hash, '#/registro');
  });
}

test('El teléfono internacional se guarda con el prefijo original, incluso cuando tiene diez dígitos', async t => {
  const page = await openApp(t, '#/registro');
  await page.getByLabel('Nombre de la tienda').fill('QA');
  await page.getByLabel('WhatsApp de ventas').fill('+45 12 34 56 78');
  await page.locator('form button[type=submit]').click();
  await page.getByRole('heading', { name: /Hola, QA/ }).waitFor();
  const value = await page.evaluate(async () => {
    const { db, session } = await import('./js/db.js');
    return (await db.shop(session.shopId)).whatsapp;
  });
  assert.equal(value, '4512345678');
});
