const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createServer } = require('../scripts/server.cjs');

function workspace(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'probador-revision-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('El servidor identifica HEAD sin publicar otras rutas JSON ni guardar la revisión en caché', async t => {
  const app = createServer().listen(0, '127.0.0.1');
  t.after(() => app.close());
  await once(app, 'listening');
  const root = 'http://127.0.0.1:' + app.address().port;
  const url = root + '/probador/revision.json';
  const res = await fetch(url + '?diag=1');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /^application\/json/);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  const sha = execFileSync('git', ['log', '-1', '--format=%H'], { cwd: __dirname, encoding: 'utf8' }).trim();
  assert.deepEqual(await res.json(), { sha });
  const head = await fetch(url, { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(head.headers.get('content-length'), res.headers.get('content-length'));
  assert.equal(await head.text(), '');
  assert.equal((await fetch(url, { method: 'POST' })).status, 405);
  assert.equal((await fetch(root + '/package.json')).status, 404);
});

test('Una copia local sin Git no anuncia la revisión de otra carpeta', async t => {
  const dir = workspace(t);
  const script = path.join(dir, 'scripts/revision.cjs');
  fs.mkdirSync(path.dirname(script));
  fs.copyFileSync(path.join(__dirname, '../scripts/revision.cjs'), script);
  const { localRevision } = require(script);
  assert.deepEqual(JSON.parse(await localRevision()), { sha: null });
});

test('La compilación solo publica el SHA completo y descarta valores inválidos o ausentes', t => {
  const dir = workspace(t);
  const target = path.join(dir, 'web/probador/revision.json');
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const script = path.join(__dirname, '../scripts/revision.cjs');
  const sha = 'ab12'.repeat(10);
  for (const ref of [sha.toUpperCase(), sha.slice(0, 7), sha + 'f', sha + '\n', 'g'.repeat(40), undefined]) {
    const env = { ...process.env, COMMIT_REF: ref, CACHED_COMMIT_REF: 'f'.repeat(40) };
    const stdout = execFileSync(process.execPath, [script], { env, cwd: dir, encoding: 'utf8' });
    assert.equal(stdout, '');
    assert.deepEqual(JSON.parse(fs.readFileSync(target, 'utf8')), { sha: ref === sha.toUpperCase() ? sha : null });
  }
});
