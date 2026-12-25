// node check/reel.mjs <out.mp4>   films the real page while somebody uses it, with the sound it makes: the way in, a few muscles, the lats, the pulldown
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.resolve(here, '../../..'),
  port = 4800 + Math.floor(Math.random() * 200),
  wait = ms => new Promise(r => setTimeout(r, ms)),
  out = path.resolve(process.argv[2]),
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'reel-'));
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
  served = await (async () => {
    for (let i = 0; i < 60; i++) {
      try {
        return (await fetch(`http://localhost:${port}/prototypes/studio/`)).ok;
      } catch {
        await wait(100);
      }
    }
  })(),
  b = await puppeteer.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
    args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist'],
  });
const F = [];
let origin = 0,
  sound = '';
try {
  const p = await b.newPage();
  p.on('pageerror', e => console.log('page error', e.message));
  await p.setViewport({ width: 1280, height: 720 });
  await p.goto(`http://localhost:${port}/prototypes/studio/`);
  await p.waitForFunction('window.ready', { timeout: 30000 });
  await p.evaluate('studio.sound.ready');
  await wait(1500);
  const c = await p.createCDPSession();
  c.on('Page.screencastFrame', f => {
    c.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
    const n = path.join(dir, `${F.length}.jpg`);
    fs.writeFileSync(n, Buffer.from(f.data, 'base64'));
    F.push([n, f.metadata.timestamp]);
  });
  await c.send('Page.startScreencast', { format: 'jpeg', quality: 90, everyNthFrame: 2 });
  const go = async m => {
    const q = await p.evaluate(m => {
      const r = [...document.querySelectorAll('.index button')]
        .find(e => e.dataset.m === m)
        .getBoundingClientRect();
      return [r.left + 24, r.top + r.height / 2];
    }, m);
    await p.mouse.move(...q, { steps: 14 });
  };
  const tap = async sel => {
    const q = await p.evaluate(s => {
      const r = document.querySelector(s).getBoundingClientRect();
      return [r.left + Math.min(40, r.width / 2), r.top + Math.min(14, r.height / 2)];
    }, sel);
    await p.mouse.move(...q, { steps: 10 });
    await wait(260);
    await p.mouse.down();
    await p.mouse.up();
  };
  if (process.argv[3] === 'sports') {
    // node check/reel.mjs <out.mp4> sports [names]: each one once, from the front page's own list
    const S = (process.argv[4] ?? 'golf,tennis,badminton').split(',');
    await tap('.go');
    await wait(700);
    await tap('.skip').catch(() => {});
    await wait(1900);
    await p.evaluate(S => {
      for (const id of S) studio.fetchMove?.(id);
    }, S);
    await tap('[data-tab=sports]');
    await wait(700);
    for (const id of S) {
      await tap(`.plays [data-play=${id}]`);
      await p.waitForFunction('studio.act()', { timeout: 20000 });
      const n = await p.evaluate(i => (studio.moves[i].d.loop ? 2.2 : 0), id);
      if (n) await wait(4800);
      else {
        await p.waitForFunction(
          'studio.act()?.phase === "play" && studio.act().t > studio.act().hit + (studio.state().lift === "gridiron" ? 2.5 : .75)',
          { timeout: 20000, polling: 30 },
        );
        await wait(id === 'football' ? 250 : 500);
      }
      await tap('.unlift');
      await p.waitForFunction('!studio.act() && !studio.state().q', { timeout: 20000 });
      await wait(250);
    }
  } else if (process.argv[3] === 'way') {
    // the way in, then pointing and choosing
    await wait(1200);
    await tap('.go');
    await wait(9300);
    for (const m of ['calves', 'quads', 'abs', 'chest', 'biceps', 'front-delt', 'traps']) {
      await go(m);
      await wait(820);
    }
    await go('lats');
    await wait(1300);
    await p.mouse.down();
    await p.mouse.up();
    await wait(2300);
    await tap('.back');
    await wait(1500);
    await go('chest');
    await wait(900);
    await p.mouse.down();
    await p.mouse.up();
    await wait(1200);
  } else {
    await wait(1700);
    {
      const q = await p.evaluate(() => {
        const r = document.querySelector('.go').getBoundingClientRect();
        return [r.left + r.width / 2, r.top + r.height / 2];
      });
      await p.mouse.click(...q);
    }
    await wait(9300);
    await go('chest');
    await wait(2300);
    await go('quads');
    await wait(2300);
    await go('lats');
    await wait(2400);
    await p.mouse.down();
    await p.mouse.up();
    await wait(1900);
    await p.evaluate(() => document.querySelector('[data-lift]').click());
    await wait(11300);
    await p.keyboard.press('Escape');
  }
  await wait(2600);
  await c.send('Page.stopScreencast');
  origin = await p.evaluate('performance.timeOrigin');
  sound = await p.evaluate(
    (f, s) => studio.sound.render(f, s),
    F[0][1] * 1000 - origin,
    F.at(-1)[1] - F[0][1],
  );
} finally {
  await b.close();
  server.kill();
}
const list = path.join(dir, 'list.txt');
fs.writeFileSync(
  list,
  F.map(
    ([n, t], i) =>
      `file '${n.replace(/\\/g, '/')}'\nduration ${Math.max(0.001, (F[i + 1]?.[1] ?? t + 0.04) - t).toFixed(4)}`,
  ).join('\n'),
);
const gaps = F.slice(1)
  .map((f, i) => f[1] - F[i][1])
  .sort((a, b) => a - b);
const long = F.slice(1)
  .map((f, i) => [F[i][1] - F[0][1], f[1] - F[i][1]])
  .filter(g => g[1] > 0.15)
  .map(g => `${g[1].toFixed(2)}s at ${g[0].toFixed(1)}s`);
console.log('gaps:', long.join(', '));
console.log(
  F.length,
  'pictures over',
  (F.at(-1)[1] - F[0][1]).toFixed(1),
  's, longest gap',
  gaps.at(-1).toFixed(2),
  's',
);
const raw = path.join(dir, 'mix.raw');
fs.writeFileSync(raw, Buffer.from(sound, 'base64'));
const r = spawnSync(
  'ffmpeg',
  [
    '-y',
    '-v',
    'error',
    '-f',
    'concat',
    '-safe',
    '0',
    '-i',
    list,
    '-f',
    's16le',
    '-ar',
    '48000',
    '-ac',
    '2',
    '-i',
    raw,
    '-map',
    '0:v',
    '-map',
    '1:a',
    '-c:a',
    'aac',
    '-b:a',
    '224k',
    '-shortest',
    '-vf',
    'fps=30,format=yuv420p',
    '-c:v',
    'libx264',
    '-crf',
    '19',
    '-preset',
    'veryfast',
    '-threads',
    '4',
    '-movflags',
    '+faststart',
    out,
  ],
  { encoding: 'utf8' },
);
console.log(r.stderr || 'saved');
fs.rmSync(dir, { recursive: true });
