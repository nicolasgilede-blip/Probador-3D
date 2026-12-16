const fs = require('node:fs');
const path = require('node:path');
const execFile = require('node:util').promisify(require('node:child_process').execFile);

function revisionJson(ref) {
  const sha = typeof ref === 'string' && /^[0-9a-f]{40}$/i.test(ref) ? ref.toLowerCase() : null;
  return JSON.stringify({ sha }) + '\n';
}

async function localRevision() {
  const cwd = path.join(__dirname, '..');
  try {
    // Una copia de la web sin Git no debe heredar el SHA de una carpeta superior.
    await fs.promises.access(path.join(cwd, '.git'));
    const { stdout } = await execFile('git', ['rev-parse', '--verify', 'HEAD'], { cwd, timeout: 3000, windowsHide: true });
    return revisionJson(stdout.trim());
  } catch {
    return revisionJson(null);
  }
}

module.exports = { localRevision };
if (require.main === module) {
  fs.writeFileSync('web/probador/revision.json', revisionJson(process.env.COMMIT_REF));
}
