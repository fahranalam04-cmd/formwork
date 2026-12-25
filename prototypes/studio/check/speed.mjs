// node check/speed.mjs [w h]   how long each frame takes while a person sweeps over him, goes into a lift, trains, and comes back out
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.resolve(here, '../../..'),
  port = 4800 + Math.floor(Math.random() * 200),
  W = +(process.argv[2] ?? 1440),
  H = +(process.argv[3] ?? 810),
  wait = ms => new Promise(r => setTimeout(r, ms));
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
  b = await puppeteer.launch({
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
    if (m.type() === 'error') console.log('console', m.text().slice(0, 400));
  });
  await p.setViewport({ width: W, height: H, isMobile: W < 760, hasTouch: W < 760 });
  await p.goto(`http://localhost:${port}/prototypes/studio/?intro=off`);
  await p.waitForFunction('window.ready', { timeout: 60000 });
  await wait(4000);
  const time = async (n, ms, act) => {
    const c = p.evaluate(
      ms =>
        new Promise(r => {
          const t = [],
            z = performance.now() + ms;
          let a = performance.now();
          const f = n => {
            t.push(n - a);
            a = n;
            n < z ? requestAnimationFrame(f) : r(t.slice(2).sort((x, y) => x - y));
          };
          requestAnimationFrame(f);
        }),
      ms,
    );
    await act?.();
    const t = await c;
    console.log(
      n.padEnd(22),
      'typical',
      t[t.length >> 1].toFixed(1),
      'ms  slowest 5%',
      t[Math.floor(t.length * 0.95)].toFixed(1),
      ' worst',
      t.at(-1).toFixed(1),
      ' frames',
      t.length,
      'sharpness',
      (await p.evaluate('studio.state().dpr')).toFixed(2),
    );
  };
  await time('sweeping over him', 2500, async () => {
    for (let i = 0; i < 34; i++) {
      await p.mouse.move(W * (0.24 + 0.16 * Math.abs(Math.sin(i))), H * (0.15 + 0.02 * i));
      await wait(45);
    }
  });
  await p.evaluate(() => studio.enter({ kind: 'lats', side: 1 }));
  await wait(1500);
  const t0 = Date.now();
  await p.waitForFunction('studio.state().ready', { timeout: 30000 });
  console.log('poses ready after a further', Date.now() - t0, 'ms');
  await time('sliding into the lift', 3000, () => p.evaluate(() => studio.uplift('lat-pulldown')));
  await time('training', 3500);
  await time('coming back out', 2600, () => p.evaluate('studio.unlift()'));
  console.log(JSON.stringify(await p.evaluate('studio.state()')).slice(0, 60));
} finally {
  await b.close();
  server.kill();
}
