// node check/rec.mjs lift climb ...   films a clip from film.html into frames/<name>.mp4, with a still for loading
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.resolve(here, '../../..'),
  port = 4800 + Math.floor(Math.random() * 200),
  out = path.join(here, '../frames');
fs.mkdirSync(out, { recursive: true });
const puppeteer = (
    await import(
      pathToFileURL(
        path.join(
          root,
          'prototypes/storyboard/render/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js',
        ),
      )
    )
  ).default,
  server = spawn(process.execPath, [path.join(root, 'prototypes/explorer/serve.mjs')], {
    env: { ...process.env, PORT: port },
    stdio: 'ignore',
  }),
  FPS = 30;
const b = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  protocolTimeout: 90000,
  args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist'],
});
try {
  for (const n of process.argv.slice(2)) {
    const p = await b.newPage();
    p.on('pageerror', e => console.log('page error', e.message));
    p.on('console', m => {
      if (m.type() === 'error') console.log('console', m.text().slice(0, 300));
    });
    await p.setViewport({ width: 1920, height: 1080 });
    await p.goto(`http://localhost:${port}/prototypes/studio/check/film.html?clip=${n}`);
    await p.waitForFunction('window.ready', { timeout: 60000 });
    const dur = await p.evaluate('dur'),
      N = Math.round(dur * FPS),
      t0 = Date.now();
    const f = spawn(
      'ffmpeg',
      [
        '-y',
        '-loglevel',
        'error',
        '-f',
        'image2pipe',
        '-framerate',
        FPS,
        '-c:v',
        'mjpeg',
        '-i',
        '-',
        '-c:v',
        'libx264',
        '-crf',
        '24',
        '-preset',
        'slow',
        '-tune',
        'film',
        '-threads',
        '4',
        '-vf',
        'scale=in_color_matrix=bt601:in_range=pc:out_color_matrix=bt709:out_range=tv',
        '-colorspace',
        'bt709',
        '-color_primaries',
        'bt709',
        '-color_trc',
        'bt709',
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
        path.join(out, n + '.mp4'),
      ],
      { stdio: ['pipe', 'inherit', 'inherit'] },
    );
    for (let i = 0; i < N; i++) {
      const d = await p.evaluate(t => {
        at(t);
        return document.querySelector('canvas').toDataURL('image/jpeg', 0.96).slice(23);
      }, i / FPS);
      if (!f.stdin.write(Buffer.from(d, 'base64'))) await once(f.stdin, 'drain');
    }
    f.stdin.end();
    await once(f, 'close');
    console.log(
      n,
      N,
      'frames',
      ((Date.now() - t0) / 1000).toFixed(0) + ' s',
      (fs.statSync(path.join(out, n + '.mp4')).size / 1e6).toFixed(1) + ' MB',
    );
    await p.close();
  }
} finally {
  await b.close();
  server.kill();
}
