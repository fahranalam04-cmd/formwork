// node check/mash.mjs   an impatient visitor: every button pressed at the wrong moment; afterwards the page must be whole and the machine gone
import { PAGE } from './address.mjs';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.resolve(here, '../../..'),
  port = 4800 + Math.floor(Math.random() * 200),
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
let bad = 0,
  n = 0;
const say = (ok, ...m) => {
  n++;
  if (!ok) {
    bad++;
    console.log('BAD', ...m);
  }
};
try {
  const p = await b.newPage();
  p.on('pageerror', e => {
    bad++;
    console.log('page error', e.message, e.stack?.split('\n')[1]);
  });
  await p.setViewport({ width: 1440, height: 810 });
  await p.goto(`http://localhost:${port}${PAGE}?intro=off`);
  await p.waitForFunction('window.ready', { timeout: 60000 });
  const st = () =>
      p.evaluate(() => {
        const s = studio.state();
        return {
          open: s.open ?? null,
          lift: s.lift ?? null,
          q: s.q,
          u: s.u,
          lifting: !!document.querySelector('.lifting'),
          title: document.querySelector('.lifting')
            ? document.querySelector('.lift').innerText.split('\n')[0]
            : document.querySelector('.tag')?.innerText.split('\n')[0],
        };
      }),
    box = s =>
      p.evaluate(s => {
        const r = document.querySelector(s).getBoundingClientRect();
        return [r.left + r.width / 2, r.top + r.height / 2];
      }, s);
  const lats = async () => {
      await p.evaluate(() => studio.enter({ kind: 'lats', side: 1 }));
      await wait(400);
    },
    press = async s => p.mouse.click(...(await box(s)));
  await lats();
  await press('[data-lift]');
  await p.waitForFunction('studio.state().q > .02', { timeout: 20000 });
  say(true);
  await wait(500); // pressed before the poses were there
  const cases = {
    'back half way down': async () => {
      await press('.unlift');
    },
    'back twice, quickly': async () => {
      const q = await box('.unlift');
      await p.mouse.click(...q, { count: 2, delay: 20 });
    },
    'escape in the middle of a pull': async () => {
      await wait(3300);
      await p.keyboard.press('Escape');
    },
    'right arrow during a lift': async () => {
      await wait(900);
      await p.keyboard.press('ArrowRight');
    },
    'back, then the lift again, then back': async () => {
      await press('.unlift');
      await wait(500);
      await press('[data-lift]');
      await wait(700);
      await press('.unlift');
    },
    'window resized during a lift': async () => {
      await wait(600);
      await p.setViewport({ width: 1100, height: 760 });
      await wait(500);
      await p.setViewport({ width: 1440, height: 810 });
      await press('.unlift');
    },
  };
  for (const [name, act] of Object.entries(cases)) {
    let s = await st();
    if (s.open !== 'lats') await lats();
    if (!(await st()).lift) await press('[data-lift]');
    await wait(900);
    await act();
    await wait(450);
    const mid = await st();
    await wait(4200);
    s = await st();
    console.log(name, '|', mid.open, mid.lift, (mid.q ?? 0).toFixed(2), '->', JSON.stringify(s));
    if (name.startsWith('right'))
      say(
        s.lift === 'lat-pulldown' && s.q === 1,
        name,
        'the arrows belong to the muscle pages: he should simply carry on',
      );
    else say(s.q === 0 && s.u === 0 && !s.lift && !s.lifting, name, 'left something behind');
    say(s.open === 'lats', name, 'should be back on the lats, is on', s.open);
  }
  await p.keyboard.press('Escape');
  await wait(1800);
  const s = await st();
  say(!s.open, 'should be back on the whole body', JSON.stringify(s));
  console.log('mash', n, 'checks', bad, 'bad');
} finally {
  await b.close();
  server.kill();
}
