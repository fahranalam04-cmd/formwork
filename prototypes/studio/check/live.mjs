// node check/live.mjs   drives the live sample like a person would: moves the mouse, waits, clicks, and photographs each moment
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.resolve(here, '../../..'),
  port = 4800 + Math.floor(Math.random() * 200),
  out = path.join(here, 'pics'),
  W = +(process.argv[2] ?? 1440),
  H = +(process.argv[3] ?? 810);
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
  wait = ms => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist'],
});
try {
  const p = await b.newPage();
  p.on('pageerror', e => {
    console.log('page error', e.message);
    server.kill();
    b.close().finally(() => process.exit(1));
  });
  p.on('console', m => {
    if (m.type() === 'error') console.log('console', m.text().slice(0, 300));
  });
  await p.setViewport({ width: W, height: H });
  await p.goto(`http://localhost:${port}/prototypes/studio/?intro=off`);
  await p.waitForFunction('window.ready', { timeout: 60000 });
  const shot = async n => p.screenshot({ path: path.join(out, `L_${n}.jpg`), type: 'jpeg', quality: 90 }),
    state = () => p.evaluate('JSON.stringify(studio.state())'),
    spot = m => p.evaluate(m => studio.find(m, 0), m);
  await wait(500);
  await shot('0');
  await wait(3600);
  await shot('1');
  const [x, y] = await spot('chest', 1);
  await p.mouse.move(x - 200, y);
  await p.mouse.move(x, y, { steps: 6 });
  await wait(140);
  await shot('2');
  await wait(260);
  await shot('3');
  await wait(1300);
  await shot('4');
  console.log(await state());
  const q = await spot('quads', -1);
  await p.mouse.move(...q, { steps: 14 });
  await wait(1500);
  await shot('5');
  console.log(await state());
  await p.mouse.click(...q);
  await wait(1900);
  await shot('6');
  console.log(await state());
  await p.keyboard.press('Escape');
  await wait(1200);
  await p.hover('.index [data-m=lats]');
  await wait(1900);
  await shot('7');
  console.log(await state());
  await p.click('.index [data-m=lats]');
  await wait(1700);
  await shot('8');
  console.log(await state());
  // speed: sweep the pointer over the whole body and count frames
  await p.keyboard.press('Escape');
  await wait(900);
  const count = p.evaluate(
    () =>
      new Promise(r => {
        const t = [];
        let a = performance.now();
        const f = n => {
          t.push(n - a);
          a = n;
          t.length < 200 ? requestAnimationFrame(f) : r(t.sort((x, y) => x - y));
        };
        requestAnimationFrame(f);
      }),
  );
  for (let i = 0; i < 40; i++) {
    await p.mouse.move(W * (0.24 + 0.18 * Math.abs(Math.sin(i))), H * (0.15 + 0.02 * i));
    await wait(45);
  }
  const t = await count;
  console.log(
    'ms per frame: typical',
    t[100].toFixed(1),
    'slowest 5%',
    t[190].toFixed(1),
    'worst',
    t[199].toFixed(1),
    await state(),
  );
} finally {
  await b.close();
  server.kill();
}
