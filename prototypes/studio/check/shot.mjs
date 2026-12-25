// node check/shot.mjs <figure> <out folder> [width height]   the faceted figure on the real page: standing, pointing at chest and lats, and the pulldown
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.resolve(here, '../../..'),
  port = 4800 + Math.floor(Math.random() * 200),
  wait = ms => new Promise(r => setTimeout(r, ms)),
  [fig, out, W = 1440, H = 810] = process.argv.slice(2);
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
let started = false;
try {
  const p = await b.newPage();
  p.on('pageerror', e => {
    console.log('page error', e.message);
    if (!started) {
      server.kill();
      b.close().finally(() => process.exit(1));
    }
  });
  p.on(
    'console',
    m => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 1500)),
  );
  p.on('response', r => r.status() >= 400 && console.log(r.status(), r.url()));
  await p.setViewport({ width: +W, height: +H });
  await p.goto(`http://localhost:${port}/prototypes/studio/?intro=off&figure=${fig}`);
  await p.waitForFunction('window.ready', { timeout: 30000 });
  started = true;
  await wait(2600);
  const pic = n => p.screenshot({ path: path.join(out, `page_${n}.jpg`), type: 'jpeg', quality: 92 });
  await pic('stand');
  if (process.env.QUICK) {
    await p.evaluate(() => {
      const S = studio.S;
      S.view({ at: [0, 122, 0], yaw: 168, pitch: 4, h: 116, shift: [-0.17, 0] });
    });
    await b.close();
    server.kill();
    process.exit(0);
  }
  const row = async m => {
    const q = await p.evaluate(m => {
      const r = [...document.querySelectorAll('.index button')]
        .find(e => e.dataset.m === m)
        .getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    }, m);
    await p.mouse.move(...q, { steps: 3 });
    await wait(2300);
  };
  await row('chest');
  await pic('chest');
  await row('lats');
  await pic('lats');
  await p.evaluate(() => studio.enter({ kind: 'lats', side: 1 }));
  await wait(1500);
  await pic('open');
  await p.evaluate(() => document.querySelector('[data-lift]').click());
  await p.waitForFunction('studio.state().q >= .999', { timeout: 20000 });
  await pic('top');
  await p.waitForFunction('studio.state().u > .97', { timeout: 9000 });
  await pic('bottom');
} finally {
  await b.close();
  server.kill();
}
