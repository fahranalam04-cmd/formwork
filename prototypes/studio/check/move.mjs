// node check/move.mjs <out.jpg> <sport> [w h] [pictures]   a sport as the page plays it, from stepping up to the finish
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.resolve(here, '../../..'),
  port = 4300 + Math.floor(Math.random() * 400),
  wait = ms => new Promise(r => setTimeout(r, ms)),
  [, , out, id, W = 1280, H = 720, N = 8] = process.argv;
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
  });
for (let i = 0; i < 60; i++) {
  try {
    if ((await fetch(`http://localhost:${port}/prototypes/studio/`)).ok) break;
  } catch {
    await wait(100);
  }
}
const b = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist'],
});
let bad = 0;
try {
  const p = await b.newPage();
  p.on('pageerror', e => {
    bad++;
    console.log('BAD page error', e.message.slice(0, 300));
  });
  p.on('console', m => {
    if (/no movement|shader|error/i.test(m.text())) {
      bad++;
      console.log('BAD', m.text().slice(0, 600));
    }
  });
  await p.setViewport({ width: +W, height: +H });
  await p.goto(`http://localhost:${port}/prototypes/studio/?intro=off`);
  await p.waitForFunction('window.ready', { timeout: 25000 });
  await wait(600);
  await p.evaluate(i => studio.compete(i), id);
  await p.waitForFunction('studio.act()', { timeout: 20000 });
  const L = await p.evaluate('studio.act().length');
  const pic = async n => p.screenshot({ path: out.replace('.jpg', `_${n}.jpg`), type: 'jpeg', quality: 90 });
  let n = 0;
  if (process.env.YAW)
    await p.evaluate(y => {
      const v = Object.values(studio.moves).find(m => m.d).d.view;
      v.yaw = y;
    }, +process.env.YAW);
  const step = async want => {
    for (let i = 0; i < 400; i++) {
      const a = await p.evaluate(() => {
        studio.film(1000 / 60);
        return studio.act();
      });
      if (want(a)) return a;
    }
    throw new Error('never got there');
  };
  await step(a => a.phase === 'in' && a.r > 0.55);
  await pic(n++);
  const hit = (await p.evaluate('studio.act().hit')) ?? L / 2,
    T = Array.from({ length: +N - 2 }, (_, i) => (i / (+N - 3)) * L).concat();
  const at = process.env.T
    ? process.env.T.split(',').map(t => (t[0] === 'h' ? hit + +t.slice(1) : +t))
    : [...T.filter(t => Math.abs(t - hit) > 0.06), hit].sort((x, y) => x - y);
  /* T=h-.1,h,h+.1: moments round the hit. YAW=90: look from somewhere else */ for (const t of at) {
    await step(a => a.phase === 'play' && a.t >= t - 0.009);
    await pic(n++);
  }
  if (!(await p.evaluate(i => studio.moves[i].d.loop, id))) {
    await step(a => a.phase === 'back' && a.r > 0.5);
    await pic(n++);
  }
  console.log(
    id,
    'length',
    L.toFixed(2),
    's, hit',
    hit.toFixed(2),
    's, pictures',
    n,
    bad ? `${bad} BAD` : 'no errors',
  );
} finally {
  await b.close();
  server.kill();
}
process.exit(bad ? 1 : 0);
