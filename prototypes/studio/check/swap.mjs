// node check/swap.mjs [wide|phone]   old words must be gone before new ones come: watches every change of page, frame by frame, and fails if two sets of words can be read on top of each other
import { PAGE } from './address.mjs';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.resolve(here, '../../..'),
  port = 5500 + Math.floor(Math.random() * 200),
  wait = ms => new Promise(r => setTimeout(r, ms));
let bad = 0;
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
await wait(700);
const b = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist'],
});
const watch = (p, ms, act) =>
  p.evaluate(
    async (ms, act) => {
      const G = {
          front: ['.hello h1', '.hello p', '.pick'],
          muscle: ['.side > .tag .name', '.side > .tag .does', '.more', '.step'],
          lift: ['.lift .does', '.lift ol', '.lift .pace', '.unlift'],
        },
        stage = document.querySelector('.stage'),
        L = Object.entries(G).flatMap(([g, s]) => s.map(q => [g, q, document.querySelector(q)]));
      const seen = e => {
          let o = 1;
          for (let n = e; n && n !== stage; n = n.parentElement) {
            const c = getComputedStyle(n);
            if (c.visibility === 'hidden' || c.display === 'none') return 0;
            o *= +c.opacity;
          }
          return o;
        },
        over = (a, b) => {
          const x = a.getBoundingClientRect(),
            y = b.getBoundingClientRect();
          return (
            Math.min(x.right, y.right) - Math.max(x.left, y.left) > 6 &&
            Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 6
          );
        };
      let worst = { v: 0 };
      new Function(act)();
      const t0 = performance.now();
      let n = 0,
        last = null;
      while (performance.now() - t0 < ms) {
        const O = L.map(l => (l[2].textContent.trim() ? seen(l[2]) : 0));
        for (let i = 0; i < L.length; i++)
          for (let j = i + 1; j < L.length; j++)
            if (L[i][0] !== L[j][0]) {
              const v = Math.min(O[i], O[j]);
              if (v > worst.v && over(L[i][2], L[j][2]))
                worst = { v: +v.toFixed(2), a: L[i][1], b: L[j][1], at: Math.round(performance.now() - t0) };
            }
        n++;
        last = O;
        await new Promise(r => requestAnimationFrame(r));
      }
      return { worst, n, shown: L.filter((l, i) => last[i] > 0.9).map(l => l[1]) };
    },
    ms,
    act,
  );
try {
  for (const [w, h] of [
    [1280, 720],
    [390, 844],
  ].filter(z => !process.argv[2] || (process.argv[2] === 'phone') === z[0] < 500)) {
    const p = await b.newPage();
    p.on('pageerror', e => {
      bad++;
      console.log('BAD', e.message);
    });
    await p.setViewport({ width: w, height: h, isMobile: w < 500, hasTouch: w < 500 });
    await p.goto(`http://localhost:${port}${PAGE}?intro=off`);
    await p.waitForFunction('window.ready', { timeout: 25000 });
    await wait(3200);
    const q = s => `document.querySelector('${s}')?.click()`;
    for (const [name, act, ms = 1600] of [
      ['front page to a muscle', "studio.enter({ kind: 'lats', side: 1 })"],
      ['muscle to the lift', q('[data-lift]'), 4200],
      ['lift back to the muscle', q('.unlift'), 2600],
      ['muscle back to the front page', q('.back')],
      ['front page to a muscle again', "studio.enter({ kind: 'chest', side: 1 })"],
      ['muscle to a sport', q('.more [data-play=tennis]'), 4200],
      ['sport back to the muscle', q('.unlift'), 2600],
      ['muscle to the front page', q('.back')],
      ...(w > 500
        ? [
            ['front page to a sport', q('[data-tab=sports]') + ';' + q('.plays [data-play=golf]'), 4200],
            ['sport back to the front page', q('.unlift'), 2600],
          ]
        : []),
    ]) {
      const r = await watch(p, ms, act),
        ok = r.worst.v < 0.12 && r.n > 12;
      if (!ok) bad++;
      console.log(
        ok ? 'ok ' : 'BAD',
        w,
        name,
        r.worst.v ? `${r.worst.a} over ${r.worst.b} at ${r.worst.v}, ${r.worst.at} ms` : '',
        `(${r.n} frames; now ${r.shown.join(' ')})`,
      );
    }
    await p.close();
  }
} finally {
  await b.close();
  server.kill();
}
console.log(bad ? bad + ' bad' : 'all good');
process.exitCode = bad ? 1 : 0;
