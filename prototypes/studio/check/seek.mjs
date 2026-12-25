// node check/seek.mjs [lift or sport ...]   Pause really stops him and his sound, half speed is half, the strip can be dragged to any moment without a burst of sounds, and all of it works from the keyboard
import { PAGE } from './address.mjs';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.resolve(here, '../../..'),
  port = 5900 + Math.floor(Math.random() * 90),
  wait = ms => new Promise(r => setTimeout(r, ms));
let bad = 0;
const say = (ok, ...w) => {
  if (!ok) bad++;
  console.log(ok ? 'ok ' : 'BAD', ...w);
};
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
await wait(800);
const b = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  protocolTimeout: 90000,
  args: [
    '--mute-audio',
    '--use-angle=d3d11',
    '--ignore-gpu-blocklist',
    '--autoplay-policy=no-user-gesture-required',
  ],
});
try {
  const p = await b.newPage();
  p.on('pageerror', e => say(false, e.message));
  await p.setViewport({ width: 1100, height: 680 });
  await p.goto(`http://localhost:${port}${PAGE}?intro=off`);
  await p.waitForFunction('window.ready', { timeout: 40000 });
  await wait(300);
  await p.evaluate(async () => {
    await studio.sound.set(true);
  });
  await p.evaluate(() => {
    const F = 1000 / 60;
    window.T = {
      run: n => {
        for (let i = 0; i < n; i++) studio.film(F);
      },
      at: () => {
        const a = studio.act(),
          s = studio.state();
        return a
          ? a.phase === 'play'
            ? a.t
            : null
          : s.q === 1
            ? +getComputedStyle(document.querySelector('.pace')).getPropertyValue('--at')
            : null;
      },
      body: () => [5, 900, 4000, 9000].map(i => [...studio.S.at(i)].slice(0, 3)).flat(),
      seek: () => document.querySelector('.pace .seek'),
      log: () => studio.sound.log.filter(e => e.n && !/bone|tick/.test(e.n)).length,
      name: () => document.querySelector('.pace .now')?.textContent,
      drag: v => {
        const e = T.seek();
        e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        e.value = v;
        e.dispatchEvent(new Event('input', { bubbles: true }));
      },
      drop: () => T.seek().dispatchEvent(new PointerEvent('pointerup', { bubbles: true })),
    };
  });
  for (const id of process.argv.slice(2).length
    ? process.argv.slice(2)
    : ['back-squat', 'lat-pulldown', 'golf', 'running']) {
    const sport = await p.evaluate(id => !!document.querySelector(`.plays [data-play="${id}"]`), id);
    await p.evaluate(
      (id, sport) => {
        if (sport) return studio.compete(id, true);
        for (const m of studio.MUSCLES) {
          studio.enter({ kind: m, side: 1 }, true);
          if (document.querySelector(`.more [data-lift="${id}"]`)) break;
        }
        studio.uplift(id);
      },
      id,
      sport,
    );
    let t = null;
    for (let i = 0; i < 500 && !(t > 0.3); i++) {
      t = await p.evaluate(() => {
        T.run(4);
        return T.at();
      });
      if (t === null) await wait(8);
    }
    say(t > 0.3, id, 'plays');
    const half = await p.evaluate(async () => {
      const from = async () => {
          T.drag(0.12);
          T.run(50);
          T.drop();
          await new Promise(r => setTimeout(r, 300));
          T.run(24);
        },
        q = n => {
          const a = T.at();
          T.run(n);
          return T.at() - a;
        };
      await from();
      const f = q(12);
      document.querySelector('.slow').click();
      await from();
      const s = q(12);
      document.querySelector('.slow').click();
      T.run(25);
      return [f, s];
    });
    say(
      half[0] > 0 && Math.abs(half[1] / half[0] - 0.5) < 0.06,
      id,
      /* both from the same place, so neither can run past the end */ `half speed is ${(half[1] / half[0]).toFixed(2)} of full`,
    );
    const stop = await p.evaluate(() => {
      document.querySelector('.hold').click();
      T.run(50);
      const n = T.log(),
        a = T.body(),
        t = T.at();
      T.run(60);
      return {
        moved: Math.max(...T.body().map((v, i) => Math.abs(v - a[i]))),
        dt: T.at() - t,
        said: T.log() - n,
        label: document.querySelector('.hold').textContent,
      };
    });
    say(
      stop.moved < 0.01 && stop.dt === 0 && !stop.said && stop.label === 'Play',
      id,
      `paused: moved ${stop.moved.toFixed(3)} cm, ${stop.said} sounds, the button says ${stop.label}`,
    );
    const drag = await p.evaluate(async () => {
      const n = T.log(),
        out = [];
      for (const v of [0.1, 0.8, 0.35]) {
        T.drag(v);
        T.run(45);
        out.push([v, +getComputedStyle(document.querySelector('.pace')).getPropertyValue('--at'), T.name()]);
      }
      const said = T.log() - n;
      T.drop();
      await new Promise(r => setTimeout(r, 300));
      T.run(20);
      const a = T.at();
      document.querySelector('.hold').click();
      T.run(40);
      return { out, said, on: T.at() !== a, sounds: T.log() - n };
    });
    say(
      drag.out.every(([v, at, now]) => Math.abs(v - at) < 0.02 && now) &&
        !drag.said &&
        drag.on &&
        drag.sounds < 12,
      id,
      'dragged to',
      drag.out.map(o => `${o[0]} (${o[1].toFixed(2)} ${o[2] ?? ''})`).join(', '),
      `with ${drag.said} sounds; plays on after`,
    );
    await p.focus('.pace .seek');
    const k0 = await p.evaluate(() => +T.seek().value);
    await p.keyboard.press('ArrowRight');
    await p.keyboard.press('ArrowRight');
    await p.evaluate(() => T.run(20));
    await wait(400);
    const k1 = await p.evaluate(() => {
      T.run(20);
      return [
        +T.seek().value,
        document.querySelector('.hold').textContent,
        T.seek().getAttribute('aria-valuetext'),
      ];
    });
    say(
      k1[0] > k0 && k1[1] === 'Play' && k1[2],
      id,
      `arrow keys step him from ${k0.toFixed(2)} to ${k1[0].toFixed(2)} and he waits there (${k1[2]})`,
    );
    await p.evaluate(() => document.activeElement.blur());
    await p.keyboard.press('Space');
    say(
      await p.evaluate(() => document.querySelector('.hold').textContent === 'Pause'),
      id,
      'Space plays on',
    );
    await p.evaluate(() => {
      document.querySelector('.hold').click();
      T.run(10);
      document.querySelector('.unlift').click();
      T.run(260);
    });
    say(await p.evaluate(() => !studio.act() && !studio.state().q), id, 'can be left while paused');
    await p.evaluate(() => {
      document.querySelector('.back')?.click();
      T.run(200);
    });
  }
} finally {
  await b.close();
  server.kill();
}
console.log(bad ? bad + ' bad' : 'all good');
process.exitCode = bad ? 1 : 0;
