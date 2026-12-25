// node prototypes/studio/phone.mjs   lets a phone on the same Wi-Fi open the site. It hands out only the files the page needs: nothing else in the project can be read
// SITE=/web/dist/ PORT=4181 node prototypes/studio/phone.mjs   the same for the finished site in web/ (build it first)
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'),
  port = +(process.env.PORT ?? 4180),
  OLD = '/prototypes/studio/',
  START = process.env.SITE ?? OLD;
const type = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
  '.bin': 'application/octet-stream',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.webm': 'audio/webm',
  '.opus': 'audio/ogg',
  '.flac': 'audio/flac',
};
const OPEN =
    START !== OLD
      ? [START]
      : [
          START,
          '/prototypes/storyboard/render/equipment.js',
          '/prototypes/explorer/content.json',
          '/prototypes/storyboard/render/node_modules/three/build/',
          '/prototypes/storyboard/render/node_modules/three/examples/jsm/',
          '/body/assets/',
        ],
  SHUT = [START + 'check/', START + 'sound/raw/'];
http
  .createServer((q, s) => {
    let p;
    try {
      p = path.posix.normalize(decodeURIComponent(q.url.split('?')[0]));
    } catch {
      return s.writeHead(400).end();
    }
    if (p === '/' || p === START.slice(0, -1)) return s.writeHead(302, { location: START }).end();
    if (p === START) p += 'index.html';
    const f = path.join(root, p),
      kind = type[path.extname(f)],
      ok =
        (q.method === 'GET' || q.method === 'HEAD') &&
        kind &&
        !p.includes('\\') &&
        f.startsWith(root + path.sep) &&
        OPEN.some(o => p.startsWith(o)) &&
        !SHUT.some(o => p.startsWith(o));
    if (!ok || !fs.existsSync(f) || !fs.statSync(f).isFile()) {
      if (ok && process.env.LOG) console.log('missing', p);
      return s.writeHead(404).end('not here');
    }
    const zip = /gzip/.test(q.headers['accept-encoding'] ?? '') && /\.(html|js|css|json|bin|svg)$/.test(f);
    s.writeHead(200, {
      'content-type': kind,
      'cache-control': 'no-cache',
      ...(zip ? { 'content-encoding': 'gzip' } : { 'content-length': fs.statSync(f).size }),
    });
    if (q.method === 'HEAD') return s.end();
    const r = fs.createReadStream(f);
    r.on('error', () => s.destroy());
    zip ? r.pipe(zlib.createGzip({ level: 4 })).pipe(s) : r.pipe(s);
  })
  .listen(port, '0.0.0.0', () => {
    for (const [n, a] of Object.entries(os.networkInterfaces()))
      for (const i of a)
        if (i.family === 'IPv4' && !i.internal && !i.address.startsWith('169.254.'))
          console.log(`${n}: http://${i.address}:${port}`);
  });
