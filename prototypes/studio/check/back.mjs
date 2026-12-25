// node check/back.mjs <out.jpg>   his shorts, front and back, under the same light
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
  });
await wait(900);
const b = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist'],
});
try {
  const p = await b.newPage();
  p.on('pageerror', e => console.log('page error', e.message));
  await p.setViewport({ width: 700, height: 700 });
  await p.goto(`http://localhost:${port}/prototypes/studio/?intro=off`);
  await p.waitForFunction('window.ready', { timeout: 25000 });
  await wait(1500);
  for (const [n, yaw] of [
    ['front', -12],
    ['side', 90],
    ['back', 168],
  ]) {
    await p.evaluate(y => studio.still({ at: [0, 88, 0], yaw: y, pitch: 2, h: 80, shift: [0, 0] }, {}), yaw);
    await wait(500);
    await p.evaluate(() => {
      document.querySelectorAll('#live > *:not(canvas)').forEach(e => (e.style.display = 'none'));
    });
    await p.screenshot({ path: process.argv[2].replace('.jpg', `_${n}.jpg`), type: 'jpeg', quality: 92 });
  }
} finally {
  await b.close();
  server.kill();
}
