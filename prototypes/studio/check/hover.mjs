// node check/hover.mjs front|back|zoom|open|sizes [w h] [half 1|2]   uses the live screen the way a person would and checks that it always names what is under the pointer
import { PAGE } from './address.mjs';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.resolve(here, '../../..'),
  port = 4800 + Math.floor(Math.random() * 200),
  what = process.argv[2],
  W = +(process.argv[3] ?? 1440),
  H = +(process.argv[4] ?? 810),
  wait = ms => new Promise(r => setTimeout(r, ms)),
  out = path.join(here, 'pics');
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
try {
  const p = await b.newPage();
  p.on('pageerror', e => {
    console.log('page error', e.message);
    server.kill();
    b.close().finally(() => process.exit(1));
  });
  p.on('console', m => {
    if (m.type() === 'error') console.log('console', m.text().slice(0, 300));
  });
  const touch = W < 760;
  await p.setViewport({ width: W, height: H, isMobile: touch, hasTouch: touch });
  await p.goto(`http://localhost:${port}${PAGE}?intro=off`);
  await p.waitForFunction('window.ready', { timeout: 60000 });
  await wait(3700);
  const state = () => p.evaluate('studio.state()'),
    shot = n => p.screenshot({ path: path.join(out, n + '.jpg'), type: 'jpeg', quality: 80 }),
    near = (x, y, r) =>
      p.evaluate(
        (x, y, r) =>
          studio
            .near(x, y, r)
            .map(q => q.kind)
            .filter((k, i, a) => a.indexOf(k) === i),
        x,
        y,
        r,
      ),
    find = (k, s) => p.evaluate((k, s, top) => studio.find(k, s, 2, top), k, s, W >= 760 ? W * 0.5 : W),
    settle = async (t = 200) => {
      await wait(t);
      for (let i = 0; i < 50 && (await state()).quiet === 0; i++) await wait(60);
    },
    all = await p.evaluate('[...studio.MUSCLES, ...Object.keys(studio.NAMED)]'),
    away = async () => {
      await p.mouse.move(W * 0.52, 12);
      await wait(400);
      await settle();
    };
  let bad = 0,
    n = 0;
  const say = (ok, ...t) => {
    n++;
    if (!ok) {
      bad++;
      console.log('BAD', ...t);
    }
  };
  if (what === 'front' || what === 'back') {
    if (what === 'back') {
      await p.click('.turn');
      await wait(1300);
    }
    const seen = [];
    for (const k of all.filter((_, i) => !process.argv[5] || i % 2 === process.argv[5] - 1)) {
      await away();
      const q = await find(k, 0);
      if (!q) {
        seen.push('(' + k + ' hidden)');
        continue;
      }
      await p.mouse.move(q[0] - 3, q[1] - 3);
      await p.mouse.move(...q);
      await settle(330);
      const s = await state(),
        here = await near(...q, 3),
        dot = await near(...s.dot, 4);
      say(s.hot === k && s.zoom === k, k, 'was named', s.hot, s.zoom);
      say(here.includes(k), k, 'slid away; pointer now on', here);
      say(dot.includes(k), k, 'dot sits on', dot);
      await shot('H_' + what + '_' + k);
      seen.push(k);
    }
    console.log(what, seen.join(' '));
  }
  if (what === 'zoom') {
    // while moved in, point at every other thing in the picture
    for (const from of ['chest', 'quads', 'abs', 'front-delt'].filter(
      (_, i) => !process.argv[5] || i % 2 === process.argv[5] - 1,
    )) {
      await away();
      const q = await find(from, 0);
      await p.mouse.move(...q, { steps: 3 });
      await settle(330);
      const list = [];
      for (const k of all) {
        const r = await find(k, 0);
        if (r && k !== from && r[0] < W * 0.5) list.push(k);
      }
      let done = 0;
      for (const k of list.slice(0, 7)) {
        const r = await find(k, 0);
        if (!r || r[0] > W * 0.5) continue;
        await p.mouse.move(...r, { steps: 5 });
        await wait(420);
        const s = await state(),
          here = await near(...r, 8);
        say(
          here.includes(s.hot),
          'from',
          from,
          'pointed at',
          k,
          r.map(Math.round).join(),
          'named',
          s.hot,
          'but under the pointer is',
          here,
        );
        done++;
        await settle();
        const c = (await state()).cam.yaw;
        for (const [a, d] of [
          [3, 0],
          [0, 3],
          [-3, 0],
          [2, -2],
        ]) {
          await p.mouse.move(r[0] + a, r[1] + d);
          await wait(40);
        }
        await wait(350);
        const e = await state();
        say(Math.abs(e.cam.yaw - c) < 4, k, 'a small wobble swung the view', (e.cam.yaw - c).toFixed(1));
      }
      console.log('from', from, 'tried', done);
    }
  }
  if (what === 'open' || what === 'sizes') {
    const clash = () =>
      p.evaluate(() => {
        const r = q => document.querySelector(q).getBoundingClientRect(),
          m = r('.more'),
          s = r('.step'),
          t = r('.tag'),
          o = document.querySelector('.more');
        return {
          gap: Math.round(s.top - m.bottom),
          cut: o.scrollHeight - o.clientHeight,
          top: Math.round(t.top),
          low: Math.round(innerHeight - s.bottom),
          wide: Math.max(0, Math.round(r('.step .back').right - innerWidth)),
        };
      });
    const sizes =
      what === 'open'
        ? [[W, H]]
        : [
            [1920, 1080],
            [1680, 1050],
            [1536, 864],
            [1440, 900],
            [1536, 730],
            [1366, 650],
            [1280, 720],
            [1024, 768],
          ];
    for (const [w, h] of sizes) {
      if (what === 'sizes') {
        await p.setViewport({ width: w, height: h });
        await wait(700);
      }
      await p
        .click('.index [data-m=chest]')
        .catch(() => p.evaluate(() => studio.enter({ kind: 'chest', side: 1 })));
      for (let i = 0; i < 20; i++) {
        what === 'open' ? await settle(500) : await wait(90);
        const s = await state(),
          c = await clash();
        say(
          c.gap >= 8 && c.cut <= 1 && c.top > 60 && c.low >= 0 && !c.wide,
          w + 'x' + h,
          s.open,
          JSON.stringify(c),
        );
        if (what === 'open') await shot('O_' + s.open);
        if (what === 'sizes' && i === 0) {
          await wait(1400);
          await shot(`S_${w}x${h}`);
        }
        await p.click('.step .next');
      }
      await p.keyboard.press('Escape');
      await wait(900);
      if (what === 'sizes') await shot(`S0_${w}x${h}`);
    }
  }
  console.log(what, n, 'checks', bad, 'bad', 'frame scale', (await state()).dpr);
} finally {
  await b.close();
  server.kill();
}
