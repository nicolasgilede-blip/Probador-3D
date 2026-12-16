const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs/promises');
const { openApp } = require('./helpers.cjs');

test('El diagnóstico cuenta cuadros presentados, incluso intervalos sin cuadros, y solo pierde ajustes ya logrados', async () => {
  const { Measurements } = await import('../web/probador/js/diagnostics.js');
  const m = new Measurements(150);
  m.observe(300, false, 9, 'worker');
  assert.equal(m.summary().lostPercent, null);
  m.observe(700, true, 11, 'worker');
  m.observe(900, false, 12, 'worker');
  m.observe(1100, true, 7, 'worker');
  m.sample(0, 6);
  m.sample(1000, 31);
  m.sample(2000, 31);
  m.sample(3500, 61);
  const s = m.summary();
  assert.equal(s.inputFps, 20);
  assert.equal(s.inputP5, 0);
  assert.equal(s.inputP50, 20);
  assert.equal(s.intervals, 3);
  assert.equal(s.firstFitMs, 550);
  assert.equal(s.lostPercent, 33.3);
  assert.equal(s.inferenceMs, 7);
  m.sample(4500, 4); // Reinicio del contador del dispositivo
  assert.equal(m.summary().intervals, 3);
  m.sample(5500, null);
  assert.equal(m.summary().inputFps, null);
});

test('El modo normal no solicita la revisión ni crea controles de diagnóstico', async t => {
  const page = await openApp(t, '?diag=0#/t/demo');
  await page.locator('.to-start').waitFor();
  assert.equal(await page.locator('.to-diag').count(), 0);
  assert.equal(await page.evaluate(() => performance.getEntriesByType('resource').some(r => r.name.includes('revision.json'))), false);
});

async function diagnostic(t, route) {
  const page = await openApp(t, route, { viewport: { width: 390, height: 844 } });
  await page.locator('.to-start').waitFor();
  assert.equal(await page.locator('.to-diag').count(), 1);
  await page.route('**/js/vision.js', r => r.fulfill({
    contentType: 'text/javascript',
    body: `export async function openVision() {
      return async () => {
        const pts = Array.from({length:33}, () => ({x:.5,y:.5,z:0}));
        for (const i of [11,13,15,23]) {
          const y = ({11:.34,13:.5,15:.65,23:.63})[i];
          pts[i] = {x:.56,y,z:0}; pts[i+1] = {x:.44,y,z:0};
        }
        return {result: {landmarks: window.missing ? [] : [pts]}, inferenceMs: 8.5, engine:'worker'};
      };
    }`,
  }));
  return page;
}

async function report(page) {
  const file = page.waitForEvent('download');
  await page.getByRole('button', {name: 'Descargar mediciones'}).click();
  const download = await file;
  return JSON.parse(await fs.readFile(await download.path(), 'utf8'));
}

test('La cámara sintética informa pista, lienzo, ajuste, pérdidas y revisión. Al salir cierra los callbacks', async t => {
  const page = await diagnostic(t, '?diag=1#/t/demo');
  await page.reload();
  const sha = execFileSync('git', ['rev-parse', 'HEAD'], {encoding:'utf8'}).trim();
  await page.evaluate(() => {
    const proto = HTMLVideoElement.prototype;
    const request = proto.requestVideoFrameCallback, cancel = proto.cancelVideoFrameCallback;
    const pending = window.pending = new Set();
    proto.requestVideoFrameCallback = function(cb) {
      const id = request.call(this, (...args) => { pending.delete(id); cb(...args); });
      pending.add(id);
      return id;
    };
    proto.cancelVideoFrameCallback = function(id) { pending.delete(id); cancel.call(this, id); };
    navigator.mediaDevices.getUserMedia = async () => {
      const c = document.createElement('canvas'), ctx = c.getContext('2d');
      const stream = c.captureStream(20);
      const track = window.track = stream.getVideoTracks()[0];
      const settings = track.getSettings();
      track.getSettings = () => ({...settings, width:640, height:480, deviceId:'secreto', groupId:'datos privados'});
      const timer = setInterval(() => {
        if (track.readyState === 'ended') clearInterval(timer);
        else ctx.fillRect(0, 0, 300, 150);
      }, 40);
      return stream;
    };
  });
  await page.locator('.to-start').click();
  await page.locator('.to-buy').waitFor();
  const panel = page.locator('.to-diag');
  await panel.locator('summary').click();
  await panel.getByText(sha, {exact:true}).waitFor();
  await page.evaluate(() => { window.missing = true; });
  await page.waitForFunction(() => /[1-9][\d.]* %/.test(document.querySelector('.to-diag').innerText));
  await page.evaluate(() => { window.missing = false; });
  await page.waitForFunction(() => /[1-9][\d.]* fps/.test(document.querySelector('.to-diag').innerText));
  const s = await report(page);
  assert.equal(s.sha, sha);
  assert.equal(s.source, 'camera');
  assert.equal(s.method, 'rVFC');
  assert.equal(s.track, '640 × 480');
  assert.equal(s.input, '300 × 150');
  assert.equal(s.canvas, await page.locator('.to-view').evaluate(c => c.width + ' × ' + c.height));
  assert.ok(s.inputFps > 0 && s.firstFitMs > 0 && s.lostPercent > 0);
  assert.equal(s.inferenceMs, 8.5);
  assert.doesNotMatch(JSON.stringify(s), /deviceId|secreto|datos privados|data:image|landmarks|Tienda/);
  await page.getByRole('link', {name:'Salir'}).click();
  await page.locator('.to-diag').waitFor({state:'detached'});
  assert.deepEqual(await page.evaluate(() => [window.track.readyState, window.pending.size]), ['ended', 0]);
});

test('Una foto en modo tótem sin red conserva su tamaño y no inventa pista, fps o SHA', async t => {
  const page = await diagnostic(t, '#/t/demo/totem?diag=1');
  await page.route('**/revision.json', r => r.abort());
  await page.reload();
  const data = await page.evaluate(() => document.createElement('canvas').toDataURL().split(',')[1]);
  await page.locator('[data-act=file]').setInputFiles({name:'test.png', mimeType:'image/png', buffer:Buffer.from(data, 'base64')});
  await page.locator('.to-meta').filter({hasText:'Foto'}).waitFor();
  await page.locator('.to-diag summary').click();
  await page.setViewportSize({width: 320,height: 568});
  await page.keyboard.press('ArrowRight');
  const s = await report(page);
  assert.equal(s.sha, null);
  assert.equal(s.source, 'photo');
  assert.equal(s.input, '300 × 150');
  assert.equal(s.track, null);
  assert.equal(s.inputFps, null);
  assert.equal(s.intervals, 0);
  assert.equal(s.analyzed, 1);
  assert.equal(await page.locator('.to-diag').evaluate(el => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().right <= innerWidth), true);
});

test('La cadencia del detector se calcula aparte y no suplanta una cámara sin contador', async () => {
  const { Measurements } = await import('../web/probador/js/diagnostics.js');
  const m = new Measurements(0);
  m.sample(0, 0);
  for (let i = 0; i < 10; i++) m.observe(i * 100, true, 25, 'main');
  m.sample(1000, 30);
  const s = m.summary();
  assert.equal(s.inputFps, 30);
  assert.equal(s.processedFps, 10);
  m.sample(2000, null);
  assert.equal(m.summary().inputFps, null);
  assert.equal(m.summary().processedFps, 0);
});

test('Sin rVFC el archivo de video muestra la estimación de cuadros presentados sin fingir una cámara', async t => {
  const page = await diagnostic(t, '#/t/demo?diag=1');
  await page.reload();
  const clip = await page.evaluate(async () => {
    HTMLVideoElement.prototype.requestVideoFrameCallback = undefined;
    const c = document.createElement('canvas'), ctx = c.getContext('2d');
    const stream = c.captureStream(0), [track] = stream.getVideoTracks();
    const recorder = new MediaRecorder(stream, {mimeType:'video/webm;codecs=vp8'});
    const chunks = [];
    const stopped = new Promise((resolve, reject) => {
      recorder.onstop = resolve;
      recorder.onerror = () => reject(new Error('No se pudo crear el video sintético'));
      recorder.ondataavailable = e => {
        if (e.data.size) chunks.push(e.data);
        if (chunks.length === 2 && recorder.state === 'recording') recorder.stop();
      };
    });
    recorder.start(250);
    let i = 0;
    const paint = setInterval(() => {
      ctx.fillStyle = i++ % 2 ? 'red' : 'blue';
      ctx.fillRect(0, 0, c.width, c.height);
      track.requestFrame();
    }, 80);
    const timer = setTimeout(() => recorder.stop(), 8000);
    await stopped;
    clearInterval(paint);
    clearTimeout(timer);
    track.stop();
    return Array.from(new Uint8Array(await new Blob(chunks).arrayBuffer()));
  });
  assert.ok(clip.length > 200, 'El video de prueba no contiene cuadros');
  await page.locator('[data-act=file]').setInputFiles({name:'prueba.webm', mimeType:'video/webm', buffer:Buffer.from(clip)});
  await page.waitForFunction(() => document.querySelector('.to-err').textContent || !document.querySelector('.to-diag').hidden);
  assert.equal(await page.locator('.to-err').textContent(), '');
  await page.locator('.to-diag summary').click();
  await page.locator('.to-diag').getByText(/fps · est\./).waitFor();
  const s = await report(page);
  assert.equal(s.source, 'video');
  assert.equal(s.track, null);
  assert.equal(s.method, 'playbackQuality');
  assert.ok(s.intervals >= 1 && s.inputFps >= 0);
});
