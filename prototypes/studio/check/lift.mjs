// node check/lift.mjs <lift> <out.jpg> [w h] times...   steps the real page by hand, photographs one lift at given moments and lays them on one sheet (r0.5 = stepping up to it, 1.2 = seconds into the rep). A 6th word like m=glutes opens it from that muscle
import { spawn } from 'node:child_process';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..'),
  port = 5600 + Math.floor(Math.random() * 200),
  wait = ms => new Promise(r => setTimeout(r, ms));
const [id, out, W, H, ...rest] = process.argv.slice(2),
  times = rest.filter(t => !t.startsWith('m=')),
  from = rest.find(t => t.startsWith('m='))?.slice(2);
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
    if ((await fetch(`http://localhost:${port}/prototypes/studio/`)).ok) break;
  } catch {
    await wait(100);
  }
}
const b = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist'],
});
try {
  const p = await b.newPage();
  p.on('pageerror', e => console.log('page error', e.message, e.stack?.slice(0, 400)));
  p.on(
    'console',
    m => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 1200)),
  );
  await p.setViewport({ width: +W, height: +H });
  await p.goto(`http://localhost:${port}/prototypes/studio/?intro=off`);
  await p.waitForFunction('window.ready', { timeout: 25000 });
  await wait(400);
  await p.evaluate(async () => {
    window.__MUS = (await (await fetch('/prototypes/explorer/content.json')).json()).muscles;
  });
  await p.evaluate(
    (id, from) => {
      const m =
        from ?? Object.keys(window.__MUS).find(k => window.__MUS[k].exercises.slice(0, 6).includes(id));
      studio.enter({ kind: m, side: 1 }, true);
      studio.uplift(id);
    },
    id,
    from ?? null,
  );
  const run = (w, max = 1500) =>
    p.evaluate(
      (w, max) => {
        const ok = new Function('a', 'return ' + w);
        for (let i = 0; i < max; i++) {
          studio.film(1000 / 60);
          if (ok(studio.act())) return i;
        }
        return -1;
      },
      w,
      max,
    );
  for (let i = 0; i < 200; i++) {
    if ((await run('a', 4)) >= 0) break;
    await wait(50);
  }
  let n = 0;
  const dir = out.replace(/\.jpg$/, '');
  fs.mkdirSync(dir, { recursive: true });
  for (const t of times) {
    const w =
      t[0] === 'r'
        ? `a&&(a.phase=="play"||a.r>=${t.slice(1)})`
        : t[0] === 'b'
          ? `a&&a.phase=="back"&&a.r>=${t.slice(1)}`
          : `a&&a.phase=="play"&&a.t>=${t}`;
    const f = await run(w);
    if (f < 0) console.log('never', t);
    await p.screenshot({ path: `${dir}/${String(n++).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 90 });
  }
  console.log(
    id,
    n,
    'pictures',
    JSON.stringify(
      await p.evaluate(i => {
        const s = studio.moves[i].set;
        return (
          s && { end: +s.end.toFixed(2), cues: s.cues.map(c => [+c[0].toFixed(2), c[1], +c[2].toFixed(2)]) }
        );
      }, id),
    ),
  );
  spawnSync('ffmpeg', [
    '-y',
    '-v',
    'error',
    '-i',
    `${dir}/%02d.jpg`,
    '-frames:v',
    '1',
    '-vf',
    `scale=${+W > +H ? 800 : 390}:-1,tile=${+W > +H ? 2 : times.length}x${+W > +H ? Math.ceil(times.length / 2) : 1}`,
    '-q:v',
    '3',
    out,
  ]);
} finally {
  await b.close();
  server.kill();
}
