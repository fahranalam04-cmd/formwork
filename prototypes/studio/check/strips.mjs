// node check/strips.mjs [a|b|c|s|p|look ...]   photographs the live page for the storyboard: each still is its own run, so its time is true
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.resolve(here, '../../..'),
  port = 4800 + Math.floor(Math.random() * 200),
  out = path.join(here, '../frames'),
  want = process.argv.slice(2),
  wait = ms => new Promise(r => setTimeout(r, ms));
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
  });
const b = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist'],
});
const POINTER = `<svg id="ptr" style="position:fixed;z-index:9;left:0;top:0;width:26px;pointer-events:none;filter:drop-shadow(0 1px 3px #000)" viewBox="0 0 24 24"><path d="M5 2l14 11-6.5.9L16 21l-3 1.300-3.400-7.200L5 19z" fill="#fff" stroke="#111" stroke-width="1"/></svg>`;
const open = async (w, h, dpr = 1, look) => {
  const p = await b.newPage();
  p.on('pageerror', e => {
    console.log('page error', e.message);
    server.kill();
    b.close().finally(() => process.exit(1));
  });
  await p.setViewport({ width: w, height: h, deviceScaleFactor: dpr, isMobile: w < 760, hasTouch: w < 760 });
  await p.goto(`http://localhost:${port}/prototypes/studio/?intro=off`, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction('window.studio', { timeout: 60000 });
  await p.addStyleTag({ content: '.top{display:none!important}' });
  if (w >= 760)
    await p.evaluate(h => {
      document.body.insertAdjacentHTML('beforeend', h);
      ptr.style.display = 'none';
      addEventListener(
        'pointermove',
        e => {
          ptr.style.display = '';
          ptr.style.transform = `translate(${e.clientX - 4}px,${e.clientY - 2}px)`;
        },
        true,
      );
    }, POINTER);
  return p;
};
const shot = (p, n, q = 88) => p.screenshot({ path: path.join(out, n + '.webp'), type: 'webp', quality: q }),
  at = (p, m) => p.evaluate(m => studio.find(m, 0), m);
try {
  if (want.includes('a'))
    for (const [i, t] of [400, 900, 1500, 2600].entries()) {
      const p = await open(1280, 720);
      await p.evaluate(
        () =>
          new Promise(r => {
            const t = performance.now();
            studio.replay();
            r(t);
          }),
      );
      await wait(t - 40);
      await shot(p, 'a' + i, 84);
      await p.close();
    }
  if (want.includes('b')) {
    const p = await open(1280, 720);
    await wait(4000);
    const [x, y] = await at(p, 'chest', 1);
    for (const [i, t] of [-1, 110, 300, 500, 1300].entries()) {
      await p.mouse.move(700, 330);
      await wait(1900);
      await p.mouse.move(x + 60, y + 40);
      if (t < 0) {
        await p.mouse.move(x + 130, y + 90);
        await wait(400);
      } else {
        await p.mouse.move(x, y, { steps: 3 });
        await wait(Math.max(0, t - 50));
      }
      await shot(p, 'b' + i, 84);
    }
    await p.close();
  }
  if (want.includes('c')) {
    const p = await open(1280, 720);
    await wait(4000);
    for (const [i, t] of [-1, 300, 600, 900, 1700].entries()) {
      if (i) {
        await p.keyboard.press('Escape');
        await p.mouse.move(640, 60);
        await wait(1900);
      }
      await p.hover('.index [data-m=lats]');
      if (t < 0) {
        await wait(30);
      } else {
        await p.click('.index [data-m=lats]');
        await wait(Math.max(0, t - 60));
      }
      await shot(p, 'c' + i, 84);
    }
    await p.close();
  }
  if (want.includes('s')) {
    const p = await open(1920, 1080);
    await p.mouse.move(1000, 700);
    await wait(4200);
    await p.evaluate(() => (ptr.style.display = 'none'));
    await shot(p, 's1');
    const [x, y] = await at(p, 'chest', 1);
    await p.mouse.move(x, y, { steps: 5 });
    await wait(1900);
    await shot(p, 's2');
    await p.hover('.index [data-m=lats]');
    await p.click('.index [data-m=lats]');
    await wait(2200);
    await p.mouse.move(1000, 540);
    await wait(700);
    await p.evaluate(() => (ptr.style.display = 'none'));
    await shot(p, 's3');
    await p.close();
  }
  if (want.includes('p')) {
    const p = await open(390, 844, 2);
    await wait(4200);
    await shot(p, 'p1');
    const [x, y] = await at(p, 'chest', 1);
    await p.touchscreen.tap(x, y);
    await wait(1800);
    await shot(p, 'p2');
    const s = await p.evaluate('studio.state()');
    await p.touchscreen.tap(...(await at(p, 'chest')));
    await wait(2200);
    await shot(p, 'p3');
    console.log('phone', s.hot, s.zoom, 'then', (await p.evaluate('studio.state()')).open);
    await p.close();
  }
  if (want.includes('look'))
    for (const l of ['porcelain', 'ice', 'stone']) {
      const p = await open(1200, 1500);
      await p.addStyleTag({
        content: '.stage>*:not(canvas){display:none!important}#ptr{display:none!important}',
      });
      await p.evaluate(l => {
        studio.S.restyle(l);
        studio.still({ at: [0, 131, 0], yaw: -20, pitch: 1, h: 108, shift: [0, 0] }, { chest: 1 });
      }, l);
      await wait(600);
      await shot(p, 'look-' + l);
      await p.close();
    }
} finally {
  await b.close();
  server.kill();
}
