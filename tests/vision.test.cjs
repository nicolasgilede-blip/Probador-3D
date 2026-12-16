const test = require('node:test');
const assert = require('node:assert/strict');
const { openApp } = require('./helpers.cjs');

// Chrome reproduce vídeo y compone el espejo. Este detector de coste fijo
// permite contar inferencias y cambiar de prenda sin guardar fotos de personas.
async function fallbackPage(t) {
  const page = await openApp(t, '#/');
  await page.route('**/lib/vision_bundle.mjs', route => route.fulfill({
    contentType: 'text/javascript',
    body: `
      export const FilesetResolver = { forVisionTasks: () => ({}) };
      export const PoseLandmarker = { createFromOptions: () => ({
        detectForVideo() {
          performance.mark('pose');
          const pts = Array.from({length: 33}, () => ({ x: .5, y: .25, z: 0 }));
          for (const i of [11, 13, 15, 23]) {
            const y = ({11: .34, 13: .5, 15: .65, 23: .63})[i];
            pts[i] = {x: .56, y, z: 0}; pts[i + 1] = {x: .44, y, z: 0};
          }
          return { landmarks: [pts] };
        },
        close() { performance.mark('closed'); }
      }) };
    `,
  }));
  await page.evaluate(() => { window.Worker = undefined; location.hash = '#/t/demo'; });
  await page.locator('.to-start').waitFor();
  return page;
}

async function photo(page) {
  const data = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.getContext('2d').fillRect(0, 0, canvas.width, canvas.height);
    return canvas.toDataURL().split(',')[1];
  });
  await page.locator('[data-act=file]').setInputFiles({
    name: 'escena.png', mimeType: 'image/png', buffer: Buffer.from(data, 'base64'),
  });
}

const count = page => page.evaluate(() => performance.getEntriesByName('pose').length);
const waitForPaints = page => page.evaluate(async () => {
  for (let i = 0; i < 6; i++) await new Promise(requestAnimationFrame);
});

for (const engine of ['worker', 'main']) {
  test(`La inferencia en ${engine} mide solo detectForVideo en cada cuadro`, async t => {
    const page = await openApp(t, '#/');
    // Un reloj por contexto distingue el tiempo del detector del tiempo de transferencia.
    await page.context().route('**/lib/vision_bundle.mjs', route => route.fulfill({
      contentType: 'text/javascript',
      body: `
        let now = 0;
        performance.now = () => now;
        export const FilesetResolver = { forVisionTasks: () => ({}) };
        export const PoseLandmarker = { createFromOptions() {
          now += 500;
          return {
            detectForVideo(source, time) {
              now += time === 100 ? 7.5 : 11.25;
              return { landmarks: [], worldLandmarks: [] };
            },
            close() {}
          };
        } };
      `,
    }));
    const samples = await page.evaluate(async engine => {
      if (engine === 'main') window.Worker = undefined;
      const { openVision } = await import('./js/vision.js');
      const vision = new AbortController();
      try {
        const detect = await openVision(vision.signal, () => {});
        const canvas = document.createElement('canvas'), samples = [];
        for (const time of [100, 200]) {
          const frame = await detect(canvas, time);
          frame.bitmap?.close();
          samples.push([frame.engine, frame.inferenceMs]);
        }
        return samples;
      } finally { vision.abort(); }
    }, engine);
    assert.deepEqual(samples, [[engine, 7.5], [engine, 11.25]]);
  });
}

test('Foto sin Worker se analiza una vez y se recompone al cambiar la prenda y el tamaño', async t => {
  const page = await fallbackPage(t);
  await photo(page);
  await page.locator('.to-status').filter({ hasText: 'Camisa Oxford' }).waitFor();
  const snapshot = () => page.locator('.to-view').evaluate(c => c.toDataURL());
  const first = await snapshot();
  await page.keyboard.press('ArrowRight');
  await page.locator('.to-status').filter({ hasText: 'Camisa de lino' }).waitFor();
  assert.ok(await snapshot() !== first, 'El dibujo debe cambiar con la selección');
  await page.setViewportSize({width: 420, height: 700});
  await waitForPaints(page);
  const size = await page.locator('.to-view').evaluate(c => ({
    width: c.width, height: c.height, cssWidth: Math.floor(c.getBoundingClientRect().width),
    cssHeight: Math.floor(c.getBoundingClientRect().height), alpha: c.getContext('2d').getImageData(0, 0, 1, 1).data[3],
  }));
  assert.deepEqual([size.width, size.height, size.alpha], [size.cssWidth, size.cssHeight, 255]);
  assert.equal(await count(page), 1);
  await page.getByRole('link', { name: 'Salir' }).click();
  await page.locator('#heroCv').waitFor();
  assert.equal(await page.evaluate(() => performance.getEntriesByName('closed').length), 1);
});

for (const nativeFrames of [true, false]) {
  test(`Vídeo ${nativeFrames ? 'con' : 'sin'} requestVideoFrameCallback ignora imágenes repetidas`, async t => {
    const page = await fallbackPage(t);
    await page.evaluate(nativeFrames => {
      if (!nativeFrames) HTMLVideoElement.prototype.requestVideoFrameCallback = undefined;
      navigator.mediaDevices.getUserMedia = async () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        const stream = canvas.captureStream(0);
        const [track] = stream.getVideoTracks();
        window.sendFrame = () => { ctx.fillRect(0, 0, canvas.width, canvas.height); track.requestFrame(); };
        requestAnimationFrame(window.sendFrame);
        return stream;
      };
    }, nativeFrames);
    await page.locator('.to-start').click();
    await page.waitForFunction(() => performance.getEntriesByName('pose').length > 0);
    await waitForPaints(page);
    assert.equal(await count(page), 1);
    await page.evaluate(() => window.sendFrame());
    await page.waitForFunction(() => performance.getEntriesByName('pose').length >= 2);
    await waitForPaints(page);
    assert.equal(await count(page), 2);
  });
}

test('MediaPipe local analiza la foto en un Worker y libera el hilo al terminar', {timeout: 65000}, async t => {
  const page = await openApp(t, '#/');
  const workers = [], binaries = [];
  page.on('response', response => {
    if (response.url().endsWith('.wasm') && response.ok()) binaries.push(response.url());
  });
  page.on('worker', worker => {
    workers.push(new Promise(resolve => worker.once('close', resolve)));
  });
  await page.evaluate(() => { location.hash = '#/t/demo'; });
  await photo(page);
  await page.locator('.to-meta').filter({ hasText: /foto/i }).waitFor({timeout: 50000});
  assert.equal(workers.length, 1);
  assert.ok(binaries.some(url => url.startsWith(new URL('./wasm/', page.url()).href)));
  assert.equal(await page.evaluate(() => performance.getEntriesByType('resource').some(e => e.name.endsWith('vision_bundle.mjs'))), false);
  await workers[0];
});
