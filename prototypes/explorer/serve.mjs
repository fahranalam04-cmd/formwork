// node prototypes/explorer/serve.mjs   then open http://localhost:4173/prototypes/explorer/
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'),
  type = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.webp': 'image/webp',
    '.jpg': 'image/jpeg',
    '.woff2': 'font/woff2',
  },
  port = +(process.env.PORT ?? 4173);
http
  .createServer((q, s) => {
    let f = path.join(root, decodeURIComponent(q.url.split('?')[0]));
    if (f !== root && !f.startsWith(root + path.sep)) return s.writeHead(404).end();
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) {
      if (!q.url.split('?')[0].endsWith('/')) return s.writeHead(302, { location: q.url + '/' }).end();
      f = path.join(f, 'index.html');
    }
    if (!fs.existsSync(f)) return s.writeHead(404).end('not here');
    s.writeHead(200, {
      'content-type': type[path.extname(f)] ?? 'application/octet-stream',
      'cache-control': 'no-cache',
    });
    fs.createReadStream(f).pipe(s);
  })
  .listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}/prototypes/explorer/`));
