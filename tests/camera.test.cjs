const test = require('node:test');
const assert = require('node:assert/strict');
const { openApp } = require('./helpers.cjs');

const mirror = { name: 'Espejo', path: '#/t/demo', start: '.to-start', file: '[data-act=file]', review: '.to-splash[hidden]' };
const capture = { name: 'Prendas', path: '#/panel/prendas/nueva', start: '#cam', file: '#file', review: '#ph canvas' };

// Cada pista es un MediaStreamTrack
// del navegador y el vídeo se reproduce desde un canvas, sin cámara física.
async function cameraPage(t, flow, mode = 'normal') {
  const page = await openApp(t, flow === mirror ? '#/' : flow.path);
  await page.evaluate(({ mode, holdModel }) => {
    const tracks = [], grants = [];
    navigator.mediaDevices.getUserMedia = () => new Promise(resolve => {
      grants.push(() => {
        const canvas = document.createElement('canvas');
        const stream = canvas.captureStream(10);
        const [track] = stream.getVideoTracks();
        tracks.push(track);
        const paint = () => {
          if (track.readyState === 'ended') return;
          canvas.getContext('2d').fillRect(0, 0, canvas.width, canvas.height);
          requestAnimationFrame(paint);
        };
        paint();
        resolve(stream);
      });
    });
    window.camera = { grants, tracks };
    if (mode === 'playError') {
      HTMLMediaElement.prototype.play = async () => { throw new Error('Reproducción fallida'); };
    }
    // Dejamos pendiente el modelo externo para aislar el flujo de medios
    // de la inferencia de poses y simular de forma determinista su fallo.
    if (holdModel) {
      const fetchResource = window.fetch;
      const pending = new Promise(resolve => { window.failModel = resolve; });
      window.fetch = async (url, options) => {
        if (!String(url).endsWith('.task')) return fetchResource(url, options);
        await pending;
        throw new Error('Modelo no disponible');
      };
    }
  }, { mode, holdModel: flow === mirror });
  if (flow === mirror) await page.evaluate(path => { location.hash = path; }, flow.path);
  await page.locator(flow.start).click();
  return page;
}

const grant = page => page.evaluate(() => window.camera.grants.shift()());
const states = page => page.evaluate(() => window.camera.tracks.map(track => track.readyState));
async function chooseImage(page, flow) {
  const data = await page.evaluate(() => document.createElement('canvas').toDataURL().split(',')[1]);
  await page.locator(flow.file).setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: Buffer.from(data, 'base64') });
  await page.waitForSelector(flow.review, { state: 'attached' });
}

for (const flow of [mirror, capture]) {
  test(`${flow.name} descarta el permiso concedido después de salir`, async t => {
    const page = await cameraPage(t, flow);
    await page.evaluate(() => { location.hash = '#/'; });
    await page.locator('#heroCv').waitFor();
    await grant(page);
    assert.deepEqual(await states(page), ['ended']);
  });

  test(`${flow.name} libera la cámara si falla video.play()`, async t => {
    const page = await cameraPage(t, flow, 'playError');
    await grant(page);
    await page.waitForFunction(() => document.querySelector('.to-err').textContent.length > 0);
    assert.deepEqual(await states(page), ['ended']);
  });

  test(`${flow.name} conserva la foto si el permiso llega después de seleccionarla`, async t => {
    const page = await cameraPage(t, flow);
    await chooseImage(page, flow);
    await grant(page);
    assert.deepEqual(await states(page), ['ended']);
    assert.equal(await page.locator(flow.review).count(), 1);
  });

  test(`${flow.name} libera la cámara al cambiar a un archivo ilegible`, async t => {
    const page = await cameraPage(t, flow);
    await grant(page);
    await page.waitForFunction(() => document.querySelector('video').readyState >= 2);
    await page.locator(flow.file).setInputFiles({ name: 'error.png', mimeType: 'image/png', buffer: Buffer.from('error') });
    assert.deepEqual(await states(page), ['ended']);
  });
}

test('Espejo solicita un solo permiso al pulsar dos veces', async t => {
  const page = await cameraPage(t, mirror);
  await page.locator(mirror.start).evaluate(button => button.click());
  assert.equal(await page.evaluate(() => window.camera.grants.length), 1);
});

test('Espejo apaga la cámara y permite reintentar si falla el modelo', async t => {
  const page = await cameraPage(t, mirror);
  await grant(page);
  await page.waitForSelector('.to-splash[hidden]', { state: 'attached' });
  await page.evaluate(() => window.failModel());
  await page.locator('.to-start').waitFor();
  assert.deepEqual(await states(page), ['ended']);
  assert.equal(await page.locator('.to-start').isEnabled(), true);
});

test('Prendas permite volver a iniciar sin que el primer permiso reemplace la nueva cámara', async t => {
  const page = await cameraPage(t, capture);
  await page.locator('#back').click();
  await page.locator('#cam').click();
  await page.evaluate(() => window.camera.grants.pop()());
  await page.locator('#snap:enabled').waitFor();
  await grant(page);
  assert.deepEqual(await states(page), ['live', 'ended']);
  await page.locator('#snap').click();
  await page.locator('#ph canvas').waitFor();
  assert.deepEqual(await states(page), ['ended', 'ended']);
});
