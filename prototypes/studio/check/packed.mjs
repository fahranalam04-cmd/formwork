// node check/packed.mjs [folder]   the packed site (pack.mjs) from a plain web server at an address of its own: nothing is missing, every lift and sport loads and moves, its sounds are there, and the storyboard is not. PART=2/6 does one sixth of it, in a browser of its own, so a PC short of memory gets through it
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.resolve(here, '../../..'),
  dir = path.resolve(process.argv[2] ?? path.join(root, 'dist/site')),
  wait = ms => new Promise(r => setTimeout(r, ms)),
  TYPE = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.woff2': 'font/woff2',
  },
  lost = [],
  [PART, OF] = (process.env.PART ?? '1/1').split('/').map(Number),
  mine = i => i % OF === PART - 1;
let at = 0;
const server = http
  .createServer((q, a) => {
    const u = decodeURIComponent(new URL(q.url, 'http://x').pathname),
      f = path.join(dir, u.replace(/^\/some\/place\//, '/').replace(/\/$/, '/index.html'));
    if (!u.startsWith('/some/place/') || !f.startsWith(dir) || !fs.existsSync(f)) {
      if (!/favicon/.test(u)) lost.push(u);
      a.writeHead(404);
      return a.end();
    }
    a.writeHead(200, { 'content-type': TYPE[path.extname(f)] ?? 'application/octet-stream' });
    fs.createReadStream(f).pipe(a);
  })
  .listen(0);
await wait(100);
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
    protocolTimeout: 60000,
    args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist'],
  });
let bad = 0;
const say = (ok, ...m) => {
  if (!ok) {
    bad++;
    console.log('BAD', ...m);
  }
};
try {
  const p = await b.newPage();
  p.on('pageerror', e => say(false, 'page error', e.message));
  p.on('console', m => m.type() === 'error' && say(false, m.text().slice(0, 200)));
  await p.setViewport({ width: 1280, height: 720 });
  await p.goto(`http://localhost:${server.address().port}/some/place/?intro=off`);
  await p.waitForFunction('window.ready', { timeout: 30000 });
  await wait(500);
  say(!(await p.evaluate(() => document.querySelector('#board'))), 'the storyboard is still in it');
  const C = await p.evaluate(async () => {
      const c = await (await fetch('./data/content.json')).json();
      return { muscles: c.muscles };
    }),
    first = {};
  for (const [m, v] of Object.entries(C.muscles)) for (const id of v.exercises) first[id] ??= m;
  let n = 0;
  const go = async (id, sport, m) => {
    if (sport)
      say(
        (await p.evaluate(async id => {
          await studio.sound.fetch(id);
          return Object.keys(studio.sound.bank).filter(k => k.startsWith(id + '/')).length;
        }, id)) >= 6,
        id,
        'has lost its sounds',
      );
    await p.evaluate(
      (id, sport, m) => {
        if (sport) return studio.compete(id);
        studio.enter({ kind: m, side: 1 }, true);
        studio.uplift(id);
      },
      id,
      sport,
      m,
    );
    let ok = false;
    for (let i = 0; i < 300 && !ok; i++) {
      ok = await p.evaluate(id => {
        for (let k = 0; k < 8; k++) studio.film(1000 / 60);
        const a = studio.act(),
          s = studio.state();
        return id === 'lat-pulldown' ? s.q === 1 : !!a && a.phase === 'play' && a.t > 0.3;
      }, id);
      if (!ok) await wait(10);
    }
    say(ok, id, 'never moves');
    n++;
    await p.evaluate(() => {
      document.querySelector('.unlift').click();
      for (let i = 0; i < 500; i++) {
        studio.film(1000 / 60);
        if (!studio.act() && !studio.state().q) break;
      }
    });
    await p.keyboard.press('Escape');
    await p.evaluate(() => {
      for (let i = 0; i < 10; i++) studio.film(1000 / 60);
    });
  };
  for (const [id, m] of Object.entries(first))
    if (
      mine(at++) &&
      (await p.evaluate(
        (m, id) => {
          studio.enter({ kind: m, side: 1 }, true);
          return !!document.querySelector(`[data-lift="${id}"]`);
        },
        m,
        id,
      ))
    )
      await go(id, false, m);
  for (const id of [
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
  ])
    if (mine(at++)) await go(id, true);
  await p.mouse.click(1100, 30);
  await p.evaluate(() => document.querySelector('.hush, .sound')?.click());
  await wait(2500);
  const bank = await p.evaluate(() => Object.keys(studio.sound.bank ?? {}).length);
  say(bank > 100, 'only', bank, 'sounds arrived');
  say(!lost.length, 'missing:', [...new Set(lost)].slice(0, 8).join(' '));
  console.log(
    `packed site ${PART}/${OF}:`,
    n,
    'of',
    at,
    'lifts and sports moved,',
    bank,
    'sounds there,',
    bad,
    'bad',
  );
} finally {
  await b.close();
  server.close();
}
process.exit(bad ? 1 : 0);
