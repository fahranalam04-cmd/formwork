// node check/page.mjs <width> <height> <name>   photographs the whole page, screen by screen, and reports anything wrong
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.resolve(here, '../../..'),
  port = 4800 + Math.floor(Math.random() * 200),
  [W, H, name] = [+process.argv[2], +process.argv[3], process.argv[4]];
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
  args: [
    '--mute-audio',
    '--use-angle=d3d11',
    '--ignore-gpu-blocklist',
    '--autoplay-policy=no-user-gesture-required',
  ],
});
try {
  const p = await b.newPage();
  p.on('pageerror', e => {
    console.log('page error', e.message);
    server.kill();
    b.close().finally(() => process.exit(1));
  });
  p.on('console', m => {
    if (['error', 'warning'].includes(m.type())) console.log(m.type(), m.text().slice(0, 200));
  });
  p.on('requestfailed', r => {
    if (!r.url().endsWith('.mp4')) console.log('failed', r.url());
  });
  p.on('response', r => {
    if (r.status() >= 400) console.log(r.status(), r.url());
  });
  await p.setViewport({ width: W, height: H, isMobile: W < 760, hasTouch: W < 760 });
  await p.goto(`http://localhost:${port}/prototypes/studio/?intro=off`);
  await p.waitForFunction('window.ready', { timeout: 60000 });
  await new Promise(r => setTimeout(r, 3500));
  console.log(
    name,
    'wider than the screen by',
    await p.evaluate('document.documentElement.scrollWidth-innerWidth'),
    'smallest text',
    await p.evaluate(() =>
      Math.min(
        ...[...document.querySelectorAll('p,span,dd,dt,li,i,button,a,figcaption')]
          .filter(e => e.offsetParent && e.textContent.trim())
          .map(e => parseFloat(getComputedStyle(e).fontSize)),
      ),
    ),
  );
  const steps = [
    '0',
    "document.querySelector('.about').click()",
    "document.querySelector('.shut').click(); studio.enter({ kind: 'chest', side: 1 })",
    "studio.uplift('cable-fly')",
    "studio.unlift(); studio.enter({ kind: 'quads', side: 1 }); studio.compete('football')",
  ];
  for (const [i, q] of steps.entries()) {
    await p.evaluate(q);
    await new Promise(r => setTimeout(r, i > 2 ? 4500 : 1500));
    await p.screenshot({ path: path.join(here, 'pics', `${name}_${i}.jpg`), type: 'jpeg', quality: 88 });
  }
} finally {
  await b.close();
  server.kill();
}
