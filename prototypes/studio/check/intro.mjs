// Q='?type=archivo' N=archivo_ node check/intro.mjs <out folder> [width height] [times...]   photographs the way in at chosen moments (seconds after Enter; "w" = still waiting)
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.resolve(here, '../../..'),
  port = 4800 + Math.floor(Math.random() * 200),
  wait = ms => new Promise(r => setTimeout(r, ms)),
  [out, W = 1440, H = 810, ...T] = process.argv.slice(2),
  times = T.length ? T : ['w', '1.0', '2.4', '3.6', '4.7', '5.6', '6.0', '6.6', '8.2'];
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
        return (await fetch(`http://localhost:${port}/prototypes/studio/`)).ok;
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
try {
  const p = await b.newPage();
  let up = false;
  p.on('pageerror', e => {
    console.log('page error', e.message, (e.stack ?? '').split('\n')[1]);
    if (!up) {
      server.kill();
      b.close().finally(() => process.exit(1));
    }
  });
  p.on(
    'console',
    m => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 900)),
  );
  p.on('response', r => r.status() >= 400 && console.log(r.status(), r.url()));
  await p.setViewport({ width: +W, height: +H, isMobile: W < 760, hasTouch: W < 760 });
  await p.goto(`http://localhost:${port}/prototypes/studio/${process.env.Q ?? ''}`);
  await p.waitForFunction('window.ready', { timeout: 25000 });
  up = true;
  const film = async s => {
    const n = Math.round(s * 30);
    for (let i = 0; i < n; i += 15)
      await p.evaluate(
        k => {
          for (let j = 0; j < k; j++) studio.film(1000 / 30);
        },
        Math.min(15, n - i),
      );
  };
  await film(3.4);
  let at = 0,
    went = false;
  for (const t of times) {
    if (t !== 'w') {
      if (!went) {
        await p.evaluate(() => studio.begin(false));
        went = true;
      }
      await film(+t - at);
      at = +t;
    }
    await p.screenshot({
      path: path.join(out, `intro_${process.env.N ?? ''}${t}.jpg`),
      type: 'jpeg',
      quality: 92,
    });
  }
  console.log(
    JSON.stringify(
      await p.evaluate(() => ({
        pieces: studio.intro()?.pieces,
        cls: document.querySelector('#live').className,
      })),
    ),
  );
} finally {
  await b.close();
  server.kill();
}
