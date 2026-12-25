// node check/plays.mjs <folder> <W> <H> <frames> [sports...]   photographs each sport on the real page, evenly from its start to its very end (balls landing included), one browser visit for all
import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..'),
  port = 6100 + Math.floor(Math.random() * 300),
  wait = ms => new Promise(r => setTimeout(r, ms)),
  [out, W, H, N, ...ids] = process.argv.slice(2);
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
  protocolTimeout: 60000,
  args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist'],
});
try {
  const p = await b.newPage();
  p.on('pageerror', e => console.log('page error', e.message));
  await p.setViewport({ width: +W, height: +H });
  await p.goto(`http://localhost:${port}/prototypes/studio/?intro=off`);
  await p.waitForFunction('window.ready', { timeout: 30000 });
  await wait(400);
  const all = await p.evaluate(async () => {
    document.querySelector('[data-tab=sports]').click();
    for (let i = 0; i < 50; i++) studio.film(1000 / 60);
    return [...document.querySelectorAll('.plays [data-play]')].map(e => e.dataset.play);
  });
  for (const id of ids.length ? ids : all) {
    await p.evaluate(id => {
      studio.fetchMove(id);
    }, id);
    for (let i = 0; i < 200; i++) {
      if (await p.evaluate(id => !!studio.moves[id]?.group, id)) break;
      await wait(50);
    }
    await wait(200);
    await p.evaluate(id => document.querySelector(`.plays [data-play="${id}"]`).click(), id);
    const end = await p.evaluate(id => {
        const m = studio.moves[id];
        return m.d.loop ? Math.min(m.length * 0.98, 9) : Math.max(m.length, m.set?.end ?? 0);
      }, id),
      to = t =>
        p.evaluate(t => {
          for (let i = 0; i < 1500; i++) {
            const a = studio.act();
            if (a && a.phase === 'play' && a.t >= t) return true;
            studio.film(1000 / 60);
          }
          return false;
        }, t);
    for (let i = 0; i < +N; i++) {
      if (!(await to(0.04 + ((end * i) / (N - 1)) * 0.97))) console.log(id, 'never reached', i);
      await p.screenshot({ path: `${out}/${id}.${i}.jpg`, type: 'jpeg', quality: 88 });
    }
    await p.evaluate(() => {
      document.querySelector('.unlift').click();
      for (let i = 0; i < 400; i++) {
        studio.film(1000 / 60);
        if (!studio.act() && !studio.state().q) break;
      }
      for (let i = 0; i < 30; i++) studio.film(1000 / 60);
    });
    console.log(id, end.toFixed(1) + ' s');
  }
} finally {
  await b.close();
  server.kill();
}
