// node check/lit.mjs [sport ...]   can you see which part is working? Plays each sport through once and, ten times on the way, counts how much of each listed muscle is really in view: the picture with it lit, less the picture with it dark. The one lit first must be in plain view for at least half of the round, and every other one, with the view it is given when it is pressed, for a fifth of it. SHOW=1 lists them all; YAW=20 turns every camera by that much, to try one out
import { addModules, PAGE } from './address.mjs';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.resolve(here, '../../..'),
  port = 5300 + Math.floor(Math.random() * 200),
  wait = ms => new Promise(r => setTimeout(r, ms)),
  ALL = [
    'badminton',
    'tennis',
    'golf',
    'baseball',
    'volleyball',
    'basketball',
    'football',
    'gridiron',
    'boxing',
    'martial-arts',
    'swimming',
    'climbing',
    'running',
  ],
  names = process.argv.slice(2).length ? process.argv.slice(2) : ALL;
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
  protocolTimeout: 90000,
  args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist'],
});
let bad = 0;
const SEEN = 160,
  FIRST = 0.5,
  REST = 0.2; // pixels of a 1280 by 720 page, and the shares of the round
try {
  const p = await b.newPage();
  p.on('pageerror', e => {
    bad++;
    console.log('BAD page error', e.message);
  });
  await p.setViewport({ width: 1280, height: 720 });
  await p.goto(`http://localhost:${port}${PAGE}?intro=off`);
  await p.waitForFunction('window.ready', { timeout: 30000 });
  await addModules(p);
  await wait(300);
  for (const id of names) {
    await p.evaluate(id => studio.compete(id), id);
    for (let n = 0; n < 400; n++) {
      if (
        await p.evaluate(() => {
          for (let i = 0; i < 6; i++) {
            studio.film(1000 / 60);
            const a = studio.act();
            if (a?.phase === 'play' && a.t < 0.5 && a.t >= 0) return true;
          }
          return false;
        })
      )
        break;
      await wait(4);
    }
    const R = await p.evaluate(
      async (id, yaw) => {
        const S = studio.S,
          KINDS = (await import('/prototypes/studio/stage.js')).KINDS,
          L = [...document.querySelectorAll('.lift [data-light]')].map(e => e.dataset.light),
          W = 640,
          H = 360,
          c = Object.assign(document.createElement('canvas'), { width: W, height: H }).getContext('2d', {
            willReadFrequently: true,
          }),
          grab = () => {
            S.render(1);
            c.drawImage(S.r.domElement, 0, 0, W, H);
            const d = c.getImageData(0, 0, W, H).data,
              o = new Float32Array(W * H);
            for (let i = 0; i < o.length; i++)
              o[i] = 0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2];
            return o;
          },
          out = Object.fromEntries(L.map(m => [m, []])),
          len = studio.act().length,
          sel = S.u.uSel.value;
        let next = 0,
          was = -1;
        for (let i = 0; i < 1500 && next < 10; i++) {
          studio.film(1000 / 60);
          const a = studio.act();
          if (!a || a.t < was) break;
          was = a.t;
          if (a.t < ((next + 0.5) / 10) * len) continue;
          next++;
          const keep = sel.slice(),
            main = document.querySelector('.lift .on [data-light]').dataset.light,
            back = { ...S.last };
          if (yaw) S.aim({ ...S.last, yaw: S.last.yaw + yaw, shift: S.shift });
          sel.fill(0);
          let dark = grab();
          for (const m of L) {
            const own = m !== main && studio.sees(m);
            if (own) {
              S.aim({ ...own, shift: S.shift });
              sel.fill(0);
              dark = grab();
            }
            sel.fill(0);
            const k = KINDS.indexOf(m) * 3;
            for (let s = 0; s < 3; s++) sel[k + s] = 1;
            const on = grab();
            let n = 0;
            for (let j = 0; j < on.length; j++) if (on[j] - dark[j] > 45) n++;
            out[m].push(n * 4);
            if (own) {
              S.aim({ ...back, shift: S.shift });
              sel.fill(0);
              dark = grab();
            }
          }
          sel.set(keep);
        }
        document.querySelector('.unlift').click();
        for (let i = 0; i < 500; i++) {
          studio.film(1000 / 60);
          if (!studio.act() && !studio.state().q) break;
        }
        return out;
      },
      id,
      +(process.env.YAW ?? 0),
    );
    await p.keyboard.press('Escape');
    await p.evaluate(() => {
      for (let i = 0; i < 10; i++) studio.film(1000 / 60);
    });
    const say = [],
      rows = Object.entries(R).map(([m, v], i) => {
        const s = v.filter(n => n >= SEEN).length / Math.max(1, v.length);
        if (s < (i ? REST : FIRST)) say.push(`${m} in plain view for ${Math.round(s * 100)}% of the round`);
        return `${m} ${Math.round(s * 100)}% (${v.join(' ')})`;
      });
    if (say.length) bad++;
    console.log(
      say.length ? 'BAD' : 'ok ',
      id + ':',
      say.length ? say.join('; ') : `${rows.length} parts, each lit in plain view`,
    );
    if (process.env.SHOW) console.log('     ' + rows.join('\n     '));
  }
} finally {
  await b.close();
  server.kill();
}
console.log(bad ? `${bad} BAD` : 'all good');
process.exit(bad ? 1 : 0);
