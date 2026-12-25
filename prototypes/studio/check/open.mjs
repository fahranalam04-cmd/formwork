// node check/open.mjs   the page opens: quickly, without an error, with its credits, on a phone too, and as plain words where the figure cannot be drawn. Pictures in check/pics/open_*.jpg
import { PAGE } from './address.mjs';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.resolve(here, '../../..'),
  port = 6100 + Math.floor(Math.random() * 90),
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
await wait(700);
const b = await puppeteer.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
    protocolTimeout: 90000,
    args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist'],
  }),
  SITE = `http://localhost:${port}${PAGE}?intro=off`,
  FEW = 2.4;
const zipped = u => {
  try {
    return zlib.gzipSync(
      fs.readFileSync(path.join(root, decodeURIComponent(new URL(u).pathname).replace(/\/$/, '/index.html'))),
      { level: 6 },
    ).length;
  } catch {
    return 0;
  }
};
const visit = async (w, h, o = {}) => {
    const p = await b.newPage(),
      seen = [];
    let still = false;
    p.on('pageerror', e => say(false, 'page error', e.message));
    p.on(
      'console',
      m => m.type() === 'error' && !o.no3d && say(false, 'the page complains:', m.text().slice(0, 200)),
    );
    p.on('requestfinished', r => !still && r.url().startsWith('http') && seen.push(r.url()));
    p.on('response', r => r.status() >= 400 && !/favicon/.test(r.url()) && say(false, r.status(), r.url()));
    await p.setViewport({
      width: w,
      height: h,
      isMobile: w < 760,
      hasTouch: w < 760,
      deviceScaleFactor: w < 760 ? 2 : 1,
    });
    if (o.no3d)
      await p.evaluateOnNewDocument(() => {
        const g = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (k, ...a) {
          return /webgl/.test(k) ? null : g.call(this, k, ...a);
        };
      });
    const t = Date.now();
    await p.goto(SITE);
    await p.waitForFunction('window.ready', { timeout: 60000 });
    still = true;
    return { p, seen: [...new Set(seen)], ms: Date.now() - t };
  },
  shot = (p, n) =>
    p.screenshot({ path: path.join(here, 'pics', `open_${n}.jpg`), type: 'jpeg', quality: 88 });
try {
  {
    const { p, seen, ms } = await visit(1440, 810),
      mb = seen.reduce((a, u) => a + zipped(u), 0) / 1e6;
    say(!(await p.evaluate('window.failed')), 'the figure starts,', ms, 'ms here');
    say(
      mb < FEW,
      `the first picture costs ${mb.toFixed(2)} MB squeezed, in ${seen.length} files (limit ${FEW})`,
    );
    if (mb >= FEW)
      console.log(
        seen
          .map(u => [zipped(u), u.split('/').slice(-2).join('/')])
          .sort((a, b) => b[0] - a[0])
          .slice(0, 8)
          .map(([n, u]) => `   ${(n / 1e6).toFixed(2)} ${u}`)
          .join('\n'),
      );
    await wait(1200);
    await shot(p, 'front');
    await p.click('.about');
    await wait(500);
    await shot(p, 'about');
    const words = await p.evaluate(() => {
      const d = document.querySelector('.credits');
      return d.open ? d.innerText : '';
    });
    for (const n of [
      'martinjario',
      'CC BY 4.0',
      'Tennis-MoCap',
      'CC BY-SA 3.0',
      'ACCAD',
      'CC BY 3.0',
      'mocap.cs.cmu.edu',
      'Special Gothic',
      'MultiSenseBadminton',
    ])
      say(words.includes(n), 'credits name', n);
    await p.keyboard.press('Escape');
    await wait(400);
    say(!(await p.evaluate(() => document.querySelector('.credits').open)), 'Escape closes the credits');
    await p.evaluate(() => studio.enter({ kind: 'chest', side: 1 }));
    await wait(300);
    await p.click('.about');
    await p.keyboard.press('Escape');
    await wait(400);
    say(await p.evaluate(() => studio.state().open === 'chest'), 'and not the muscle page under them');
    say(
      !(await p.evaluate(() => /storyboard|form check|upload/i.test(document.body.innerText))),
      'nothing left of the storyboard or the form checker',
    );
    await p.close();
  }
  {
    const { p } = await visit(390, 844);
    await wait(1200);
    say(
      await p.evaluate('document.documentElement.scrollWidth <= innerWidth'),
      'nothing is wider than a phone',
    );
    await shot(p, 'phone');
    await p.evaluate(() => document.querySelector('.about').click());
    await wait(500);
    say(
      await p.evaluate(() => {
        const d = document.querySelector('.credits');
        return d.scrollWidth <= d.clientWidth + 1;
      }),
      'the credits fit a phone',
    );
    await shot(p, 'phone_about');
    await p.close();
  }
  {
    const { p } = await visit(1280, 800, { no3d: true });
    const w = await p.evaluate(() => ({
      failed: !!window.failed,
      stage: document.querySelector('#live').offsetHeight,
      text: document.querySelector('.plain').innerText.length,
      h2: document.querySelectorAll('.plain h2').length,
      lifts: document.querySelectorAll('.plain details').length,
    }));
    say(
      w.failed && !w.stage && w.h2 === 20 && w.lifts > 60 && w.text > 6000,
      'without 3D the page is words:',
      JSON.stringify(w),
    );
    await shot(p, 'words');
    await p.close();
  }
} finally {
  await b.close();
  server.kill();
}
console.log(bad ? bad + ' bad' : 'all good');
process.exitCode = bad ? 1 : 0;
