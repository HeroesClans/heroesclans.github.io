// Servidor local. Solo sirve lo que es público: la página, css, js, data y assets.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const root = path.join(import.meta.dirname, '..'), port = process.env.PORT || 4173;
const T = { html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript', json: 'application/json', webp: 'image/webp', ttf: 'font/ttf', mp4: 'video/mp4' };
http.createServer((q, r) => {
  const p = path.posix.normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)).replace(/^\/$/, '/index.html').replace(/^\/estudio\/?$/, '/tools/cine/index.html'), f = path.join(root, p);
  if (!/^\/(index\.html|(css|js|data|assets|tools\/cine)\/.+)$/.test(p) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.statusCode = 404; return r.end('No encontrado'); }
  r.setHeader('Content-Type', T[p.split('.').pop()] || 'application/octet-stream'); const size = fs.statSync(f).size, m = /^bytes=(\d+)-(\d*)$/.exec(q.headers.range || ''); r.setHeader('Accept-Ranges', 'bytes'); // los navegadores piden los vídeos a trozos
  if (m && +m[1] < size) { const a = +m[1], b = Math.min(m[2] ? +m[2] : size - 1, size - 1); r.writeHead(206, { 'Content-Range': `bytes ${a}-${b}/${size}`, 'Content-Length': b - a + 1 }); return fs.createReadStream(f, { start: a, end: b }).pipe(r); }
  fs.createReadStream(f).pipe(r);
}).listen(port, process.env.HOST || '127.0.0.1', () => console.log('http://127.0.0.1:' + port));
