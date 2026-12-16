// Servidor local para desarrollo y pruebas. Sirve web/ y el identificador de la revisión.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { localRevision } = require('./revision.cjs');
const root = path.resolve(__dirname, '../web');
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream'
};

function createServer() {
  // Consultar Git una vez al iniciar, sin demorar las solicitudes de archivos.
  const revision = localRevision();
  return http.createServer((req, res) => {
    if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(405).end();
    const route = req.url.split('?')[0];
    if (route === '/probador/revision.json') {
      return revision.then(body => {
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Length': Buffer.byteLength(body),
          'Cache-Control': 'no-store'
        });
        res.end(req.method === 'HEAD' ? undefined : body);
      });
    }
    if (['/', '/probador'].includes(route)) return res.writeHead(302, { Location: '/probador/' }).end();
    const file = route.endsWith('/') ? route + 'index.html' : route;
    const mime = types[path.extname(file)];
    if (!mime || !/^\/[a-zA-Z0-9_./-]+$/.test(file) || file.includes('..')) return res.writeHead(404).end();
    const filename = path.join(root, file);
    fs.stat(filename, (err, stat) => {
      if (err || !stat.isFile()) return res.writeHead(404).end();
      res.writeHead(200, { 'Content-Type': mime, 'Content-Length': stat.size, 'Cache-Control': 'no-cache' });
      if (req.method === 'HEAD') return res.end();
      fs.createReadStream(filename).on('error', () => res.destroy()).pipe(res);
    });
  });
}
module.exports = { createServer };
if (require.main === module) {
  const port = Number(process.env.PORT || 8000);
  createServer().listen(port, '127.0.0.1', () => {
    console.log('Probador local en http://localhost:' + port + '/probador/');
  });
}
