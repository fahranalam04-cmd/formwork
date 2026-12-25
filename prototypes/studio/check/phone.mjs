// node check/phone.mjs <address> [picture.jpg]   opens an address the way a phone does (small touch screen, cold start), walks to a lift and a sport, and reports anything that fails to load
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..'),
  [url, pic] = process.argv.slice(2),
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
  b = await puppeteer.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
    args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist'],
  });
let bad = 0,
  bytes = 0,
  n = 0;
try {
  const p = await b.newPage();
  await p.setCacheEnabled(false);
  p.on('pageerror', e => {
    bad++;
    console.log('BAD page error', e.message);
  });
  p.on('console', m => {
    if (m.type() === 'error') {
      bad++;
      console.log('BAD', m.text().slice(0, 200));
    }
  });
  p.on('response', async r => {
    n++;
    if (r.status() >= 400) {
      bad++;
      console.log('BAD', r.status(), r.url());
    }
    bytes += +(r.headers()['content-length'] ?? 0);
  });
  p.on('requestfailed', r => {
    bad++;
    console.log('BAD never arrived', r.url(), r.failure()?.errorText);
  });
  await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const t = Date.now();
  await p.goto(url, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction('window.ready', { timeout: 60000 });
  console.log('ready after', Date.now() - t, 'ms,', n, 'files');
  await wait(500);
  const shots = [];
  const shot = async () =>
    pic &&
    shots.push(
      await p.screenshot({ type: 'jpeg', quality: 85, path: pic.replace(/\.jpg$/, `.${shots.length}.jpg`) }),
    );
  await shot();
  await p.tap('.enter .go');
  await wait(1500);
  await p.evaluate(() => document.querySelector('.skip')?.click());
  await wait(2500);
  await shot();
  await p.evaluate(() => document.querySelector('[data-m=quads]').click());
  await wait(3000);
  await shot();
  await p.evaluate(() => document.querySelector('[data-lift=leg-extension]').click());
  await p.waitForFunction('studio.act()?.phase === "play"', { timeout: 40000 });
  await wait(1200);
  await shot();
  await p.evaluate(() => document.querySelector('.unlift').click());
  await wait(2500);
  await p.evaluate(() => studio.compete('basketball'));
  await p.waitForFunction('studio.act()?.phase === "play"', { timeout: 60000 });
  await wait(1500);
  await shot();
  console.log(n, 'files in all,', bad, 'bad');
} catch (e) {
  bad++;
  console.log('BAD', e.message);
} finally {
  await b.close();
}
process.exit(bad ? 1 : 0);
