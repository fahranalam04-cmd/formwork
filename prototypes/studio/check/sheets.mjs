// node check/sheets.mjs <folder> <W> <H> [lifts...]   photographs many lifts in one visit: stepping in, the start, the middle and the end of a rep, from every muscle that has its own camera
import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..'),
  port = 6100 + Math.floor(Math.random() * 300),
  wait = ms => new Promise(r => setTimeout(r, ms)),
  [out, W, H, ...ids] = process.argv.slice(2);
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
  args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist'],
});
try {
  const p = await b.newPage(),
    phone = +W < 760;
  p.on('pageerror', e => console.log('page error', e.message));
  await p.setViewport({ width: +W, height: +H, isMobile: phone, hasTouch: phone });
  await p.goto(`http://localhost:${port}/prototypes/studio/?intro=off`);
  await p.waitForFunction('window.ready', { timeout: 25000 });
  await wait(400);
  const C = await p.evaluate(async () => (await fetch('/prototypes/explorer/content.json')).json()),
    run = (w, max = 1500) =>
      p.evaluate(
        (w, max) => {
          const ok = new Function('a', 's', 'return ' + w);
          for (let i = 0; i < max; i++) {
            studio.film(1000 / 60);
            if (ok(studio.act(), studio.state())) return i;
          }
          return -1;
        },
        w,
        max,
      );
  for (const id of ids) {
    const from = Object.keys(C.muscles).filter(m => C.muscles[m].exercises.slice(0, 6).includes(id));
    let own = [from[0]];
    for (let v = 0; v < own.length; v++) {
      const m = own[v];
      await p.evaluate(
        (m, id) => {
          studio.enter({ kind: m, side: 1 }, true);
          studio.uplift(id);
        },
        m,
        id,
      );
      let go = false;
      for (let i = 0; i < 200 && !go; i++) {
        go = (await run('a', 4)) >= 0;
        if (!go) await wait(50);
      }
      if (!go) {
        console.log(id, 'never began');
        break;
      }
      const d = await p.evaluate(id => {
        const { d, done } = studio.moves[id];
        return { done, of: Object.keys(d.see.of ?? {}) };
      }, id);
      if (!v && !phone) own = [from[0], ...from.slice(1).filter(k => d.of.includes(k))];
      for (const [i, w] of (phone
        ? ['a.phase=="play"&&a.t>=.05', `a.phase=="play"&&a.t>=${d.done * 0.4}`]
        : [
            'a.phase=="play"||a.r>=.55',
            'a.phase=="play"&&a.t>=.05',
            `a.phase=="play"&&a.t>=${d.done * 0.28}`,
            `a.phase=="play"&&a.t>=${d.done * 0.55}`,
          ]
      ).entries()) {
        if ((await run('a&&(' + w + ')')) < 0) console.log(id, 'never reached', w);
        await p.screenshot({ path: `${out}/${id}.${m}.${i}.jpg`, type: 'jpeg', quality: 88 });
      }
      await p.evaluate(() => document.querySelector('.unlift').click());
      await run('!a&&!s.q', 700);
      await p.keyboard.press('Escape');
      await run('1', 10);
    }
    console.log(id, own.join(' '));
  }
} finally {
  await b.close();
  server.kill();
}
