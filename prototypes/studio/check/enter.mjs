// node check/enter.mjs [run|skip]   the way in, run for real: every plate gets home, it ends exactly on the page's first view, nothing jerks, Skip works at any moment, and the keyboard can do all of it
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
  served = await (async () => {
    for (let i = 0; i < 60; i++) {
      try {
        return (await fetch(`http://localhost:${port}${PAGE}`)).ok;
      } catch {
        await wait(100);
      }
    }
  })(),
  b = await puppeteer.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
    args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist'],
  });
let bad = 0;
const test = (ok, what) => {
    if (!ok) bad++;
    console.log(ok ? 'ok ' : 'BAD', what);
  },
  open = async (q = '', calm = false) => {
    const p = await b.newPage();
    p.on('pageerror', e => {
      bad++;
      console.log('page error', e.message, (e.stack ?? '').split('\n')[1]);
    });
    if (calm) await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await p.setViewport({ width: 1280, height: 720 });
    await p.goto(`http://localhost:${port}${PAGE}${q}`);
    await p.waitForFunction('window.ready', { timeout: 25000 });
    return p;
  };
const state = p =>
  p.evaluate(() => {
    const S = studio.S,
      u = S.u;
    return {
      cls: document.querySelector('#live').className,
      intro: !!studio.intro(),
      cam: studio.state().cam,
      base: { ...studio.base },
      build: u.uBuild.value,
      words: S.scene.children.filter(o => o.userData.em).length,
      same: S.g.attributes.aP0 === S.g.attributes.position,
      key: S.key.intensity / S.base[0],
      reach: S.floor.material.uniforms.reach.value,
      scroll: innerWidth - document.documentElement.scrollWidth,
    };
  });
const home = (s, what) =>
  test(
    !s.intro &&
      s.build === 99 &&
      s.same &&
      !s.words &&
      Math.abs(s.key - 1) < 0.01 &&
      s.reach > 100 &&
      /ready/.test(s.cls) &&
      !/waiting|building/.test(s.cls) &&
      Math.abs(s.cam.yaw - s.base.yaw) < 0.1 &&
      Math.abs(s.cam.h - s.base.h) < 0.5 &&
      Math.abs(s.cam.at[1] - s.base.at[1]) < 0.1,
    what + (s.intro ? ' (still running)' : '') + (process.env.SHOW ? ' ' + JSON.stringify(s) : ''),
  );
const part = process.argv[2];
try {
  let p;
  if (part !== 'skip') {
    p = await open();
    const s = await state(p);
    test(s.intro && /waiting/.test(s.cls), 'the page opens on the way in');
    test(await p.evaluate(() => document.activeElement.matches('.go')), 'the Enter key is ready to work');
    await p.mouse.move(760, 640); /* where the list of muscles will appear */
    // the last thing it draws must be the first thing the page draws
    await p.keyboard.press('Enter');
    const all = await p.evaluate(
      () =>
        new Promise(done => {
          const F = [],
            S = studio.S;
          const f = t => {
            const c = S.cam.position,
              i = studio.intro();
            F.push([t, c.x, c.y, c.z, !!i, S.cam.view?.offsetX ?? 0]);
            if (i || F.length < 5 || F.at(-1)[0] - F.findLast(g => g[4])[0] < 700) requestAnimationFrame(f);
            else done(F);
          };
          requestAnimationFrame(f);
        }),
    );
    const frames = all.filter((f, i) => !i || f.slice(1, 4).some((x, a) => x !== all[i - 1][a + 1]));
    /* only new pictures */ const last = frames.findLastIndex(f => f[4]),
      step = i => Math.hypot(...[1, 2, 3].map(a => frames[i][a] - frames[i - 1][a]));
    test(
      step(last + 1) < 1.5 && step(last + 2) < 1.5,
      `the hand-over moves the camera ${step(last + 1).toFixed(2)} cm: no jump`,
    );
    {
      const g = frames
        .slice(1)
        .map((f, i) => f[0] - frames[i][0])
        .sort((x, y) => x - y);
      if (process.env.SHOW)
        console.log(
          frames.length,
          'pictures, gaps',
          g[0].toFixed(1),
          g[g.length >> 1].toFixed(1),
          g.at(-1).toFixed(1),
        );
    }
    const v = frames.map((f, i) => (i ? (step(i) / Math.max(4, f[0] - frames[i - 1][0])) * 16.7 : 0)),
      a = v.slice(2).map((x, i) => Math.abs(x - v[i + 1])),
      gaps = frames
        .slice(1)
        .map((f, i) => f[0] - frames[i][0])
        .sort((x, y) => x - y);
    test(
      [...a].sort((x, y) => x - y)[Math.floor(a.length * 0.98)] < 4,
      `camera speed changes gently (98% of frames under ${[...a].sort((x, y) => x - y)[Math.floor(a.length * 0.98)].toFixed(1)} cm a frame)`,
    );
    test(
      gaps[Math.floor(gaps.length * 0.95)] < 45,
      `${Math.round(1000 / (gaps.reduce((x, y) => x + y) / gaps.length))} pictures a second, longest gap ${gaps.at(-1).toFixed(0)} ms`,
    );
    await wait(700);
    home(await state(p), 'it ends exactly where the page begins, with nothing left over');
    test(
      await p.evaluate(() => !studio.state().hot && !!document.elementFromPoint(760, 640).closest('.index')),
      'a mouse left lying on the list does not set it off',
    );
    {
      const q = await p.evaluate(() => {
        const r = document.querySelector('[data-m="chest"]').getBoundingClientRect();
        return [r.left + 20, r.top + 9];
      });
      await p.mouse.move(...q, { steps: 5 });
    }
    await wait(1500);
    test(await p.evaluate(() => studio.state().zoom === 'chest'), 'and the page works as soon as it moves');
    await p.close();
  }
  if (part !== 'run') {
    for (const at of process.env.SHOW ? [] : [150, 1800, 4400, 5700]) {
      p = await open();
      await p.evaluate(() => studio.begin(false));
      await wait(at);
      await p.keyboard.press('Escape');
      await wait(at > 5000 ? 2600 : 2700);
      home(await state(p), `Skip ${(at / 1000).toFixed(1)} s in lands in the same place`);
      await p.close();
    }
    p = await open('', true);
    await p.click('.hush');
    await wait(600);
    home(await state(p), 'with reduced motion it goes straight to the page');
    await p.close();
    p = await open('#/lift/back-squat');
    await wait(500);
    test(
      !(await state(p)).intro &&
        (await p.evaluate(
          () =>
            document.querySelector('.stage').classList.contains('lifting') &&
            document.title.startsWith('Back squat'),
        )),
      'a link to a lift opens it at once',
    );
    await p.close();
  }
} finally {
  await b.close();
  server.kill();
}
console.log(bad ? `${bad} BAD` : 'all good');
process.exit(bad ? 1 : 0);
