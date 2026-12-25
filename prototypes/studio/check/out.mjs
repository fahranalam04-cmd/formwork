// node check/out.mjs <pictures folder, or -> [lift ...]   the way out of every lift, left halfway through a rep: the muscle he came from stays in the picture, the gear stays until he is getting up, and he is standing within a few seconds. PHONE=1 does it at phone size
import { PAGE } from './address.mjs';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..'),
  port = 7100 + Math.floor(Math.random() * 300),
  wait = ms => new Promise(r => setTimeout(r, ms)),
  [out = '-', ...ids] = process.argv.slice(2),
  pics = out !== '-';
if (pics) fs.mkdirSync(out, { recursive: true });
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
    if ((await fetch(`http://localhost:${port}${PAGE}`)).ok) break;
  } catch {
    await wait(100);
  }
}
const b = await puppeteer.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
    args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist'],
  }),
  phone = !!process.env.PHONE,
  [W, H] = phone ? [390, 844] : [960, 540];
let n = 0,
  bad = 0;
const say = (ok, ...w) => {
  n++;
  if (!ok) {
    bad++;
    console.log('  BAD', ...w);
  }
};
try {
  const p = await b.newPage();
  p.on('pageerror', e => say(false, 'page error', e.message));
  await p.setViewport({ width: W, height: H, isMobile: phone, hasTouch: phone });
  await p.goto(`http://localhost:${port}${PAGE}?intro=off`);
  await p.waitForFunction('window.ready', { timeout: 25000 });
  await wait(400);
  const C = await p.evaluate(async () => (await fetch('/prototypes/explorer/content.json')).json()),
    all = [
      ...fs.readFileSync(path.join(root, 'prototypes/studio/lifts.js'), 'utf8').matchAll(/"([a-z-]+)"/g),
    ].map(m => m[1]);
  for (const id of ids.length ? ids : all) {
    const m = Object.keys(C.muscles).find(m => C.muscles[m].exercises.slice(0, 6).includes(id));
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
      go = await p.evaluate(() => {
        studio.film(16);
        return !!studio.act();
      });
      if (!go) await wait(40);
    }
    if (!go) {
      say(false, id, 'never began');
      continue;
    }
    await p.evaluate(id => {
      const half = studio.moves[id].done * 0.45;
      for (let i = 0; i < 1500; i++) {
        studio.film(1000 / 60);
        const a = studio.act();
        if (a.phase === 'play' && a.t >= half) return;
      }
    }, id);
    await p.evaluate(() => document.querySelector('.unlift').click());
    const step = f =>
      p.evaluate(
        (id, m, f) => {
          const S = studio.S,
            all = S.points(m),
            pts = all.filter((_, i) => i % Math.max(1, Math.floor(all.length / 60)) === 0),
            rows = [];
          for (let i = 0; i < f; i++) {
            studio.film(1000 / 60);
            const a = studio.act();
            if (i % 3 && a) continue;
            const c = [0, 0, 0];
            for (const j of pts) {
              const v = S.at(j);
              for (let x = 0; x < 3; x++) c[x] += v[x] / pts.length;
            }
            const s = S.screen(c),
              M = studio.moves[id];
            rows.push([s[0] / S.w, s[1] / S.h, a ? a.k / M.d.ready : 0, M.set?.k ?? 1, !!a]);
            if (!a) break;
          }
          return rows;
        },
        id,
        m,
        f,
      );
    const R = [];
    let shot = 0;
    for (let i = 0; i < 22; i++) {
      const r = await step(18);
      R.push(...r);
      if (pics)
        await p.screenshot({
          path: `${out}/${id}.${String(shot++).padStart(2, '0')}.jpg`,
          type: 'jpeg',
          quality: 80,
          clip: { x: 0, y: 0, width: W * 0.54, height: H },
        });
      if (!r.at(-1)[4]) break;
    }
    if (pics)
      for (let i = 0; i < 2; i++) {
        await p.evaluate(() => {
          for (let i = 0; i < 18; i++) studio.film(1000 / 60);
        });
        await p.screenshot({
          path: `${out}/${id}.${String(shot++).padStart(2, '0')}.jpg`,
          type: 'jpeg',
          quality: 80,
          clip: { x: 0, y: 0, width: W * 0.54, height: H },
        });
      }
    const off = R.filter(
        r => r[0] < 0.02 || r[0] > (phone ? 0.98 : 0.56) || r[1] < 0.02 || r[1] > (phone ? 0.62 : 0.98),
      ),
      hang = R.filter(r => r[2] > 0.75 && r[3] < 0.35),
      secs = R.length * 0.05;
    say(
      !off.length,
      id,
      m,
      'is out of the picture for',
      (off.length * 0.05).toFixed(1),
      's, at',
      off[0]
        ?.slice(0, 2)
        .map(v => v.toFixed(2))
        .join(','),
    );
    say(!hang.length, id, 'gear gone while he still needs it,', (hang.length * 0.05).toFixed(1), 's');
    say(!R.at(-1)[4] && secs < 5, id, 'takes', secs.toFixed(1), 's to get up');
    console.log(id, m, secs.toFixed(1) + ' s');
    await p.keyboard.press('Escape');
    await p.evaluate(() => {
      for (let i = 0; i < 20; i++) studio.film(1000 / 60);
    });
  }
  console.log('out', n, 'checks', bad, 'bad');
} finally {
  await b.close();
  server.kill();
}
process.exit(bad ? 1 : 0);
