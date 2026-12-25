// node check/struck.mjs   boxing and martial arts: every blow that is heard is really on the bag, in the first round and in the second, when the bag is still moving
import { PAGE } from './address.mjs';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.resolve(here, '../../..'),
  port = 6700 + Math.floor(Math.random() * 200),
  wait = ms => new Promise(r => setTimeout(r, ms));
let bad = 0;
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
    if ((await fetch(`http://localhost:${port}${PAGE}`)).ok) break;
  } catch {
    await wait(100);
  }
}
const b = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  protocolTimeout: 90000,
  args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist'],
});
try {
  const p = await b.newPage();
  await p.setViewport({ width: 640, height: 360 });
  for (const id of ['boxing', 'martial-arts']) {
    await p.goto(`http://localhost:${port}${PAGE}?intro=off`);
    await p.waitForFunction('window.ready', { timeout: 30000 });
    await wait(300);
    await p.evaluate(id => studio.compete(id), id);
    let R = null;
    const seen = [];
    for (let i = 0; i < 900 && !R; i++) {
      const got = await p.evaluate(() => {
        const o = [];
        for (let k = 0; k < 6; k++) {
          studio.film(1000 / 60);
          const a = studio.act();
          if (a?.phase === 'play') o.push([a.t, studio.struck()]);
          else o.push(null);
        }
        return o;
      });
      seen.push(...got);
      const rounds = seen.reduce((n, s, j) => n + (s && !seen[j - 1] ? 1 : 0), 0);
      if (rounds >= 3) R = true;
      await wait(1);
    }
    const cues = await p.evaluate(
        id => studio.moves[id].d.cues.filter(c => c[1] === 'hit').map(c => c[0]),
        id,
      ),
      rounds = [[]];
    seen.forEach((s, j) => {
      if (!s) {
        if (rounds.at(-1).length) rounds.push([]);
      } else rounds.at(-1).push(s);
    });
    for (const n of [0, 1])
      for (const t of cues) {
        const ok = rounds[n]?.some(([at, on]) => on && Math.abs(at - t) < 0.05);
        if (!ok) {
          bad++;
          console.log('BAD', id, `round ${n + 1}: the blow at ${t} s meets nothing`);
        }
      }
    console.log(id, cues.length, 'blows, in two rounds');
  }
} finally {
  await b.close();
  server.kill();
}
console.log(bad ? `${bad} BAD` : 'ok  every blow that is heard is on the bag\nall good');
process.exit(bad ? 1 : 0);
