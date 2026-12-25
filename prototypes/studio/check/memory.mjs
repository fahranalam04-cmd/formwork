// PAGE=web/dist node check/memory.mjs [all|pace]   opens lift after lift the way a visitor does, and measures what the page still holds of the ones that are over
// `all`: only loads every lift there is, one after the other, and says what all of them together keep, like a pointer that sweeps over the whole list. `pace`: sixteen of them, waiting until he could begin each
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PAGE } from './address.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.resolve(here, '../../..'),
  port = 4800 + Math.floor(Math.random() * 200),
  wait = ms => new Promise(r => setTimeout(r, ms)),
  PACE = process.argv[2] === 'pace',
  ALL = PACE || process.argv[2] === 'all';
/** the machines may hold this much, in MB, and this many lifts may be loaded at once */
const MOST = 60,
  LIFTS = 5;
const puppeteer = (
  await import(
    pathToFileURL(
      path.join(
        root,
        'prototypes/storyboard/render/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js',
      ),
    )
  )
).default;
const server = spawn(process.execPath, [path.join(root, 'prototypes/explorer/serve.mjs')], {
  env: { ...process.env, PORT: port },
  stdio: 'ignore',
});
const b = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist'],
});
let bad = 0;
const fail = text => {
  bad++;
  console.log('BAD', text);
};
try {
  const p = await b.newPage();
  p.on('pageerror', e => fail('page error ' + e.message));
  p.on('console', m => {
    if (m.type() === 'error') fail(m.text().slice(0, 200));
  });
  await p.setViewport({ width: 1000, height: 600 });
  await p.goto(`http://localhost:${port}${PAGE}?intro=off`);
  await p.waitForFunction('window.ready && studio.state().ready !== undefined', { timeout: 60000 });
  await wait(4500);
  const cdp = await p.createCDPSession();
  await cdp.send('HeapProfiler.enable');
  const lifts = await p.evaluate(
    () =>
      studio.app.content.exercises &&
      Object.keys(studio.app.content.exercises).filter(id => id !== 'lat-pulldown'),
  );
  const held = async () => {
    await cdp.send('HeapProfiler.collectGarbage');
    const heap = await cdp.send('Runtime.getHeapUsage');
    const page = await p.evaluate(() => {
      const seen = new Set();
      let bytes = 0,
        pictures = 0;
      const moves = Object.entries(studio.moves).filter(([, m]) => m.d.gym);
      const count = a => {
        const array = a?.array ?? a?.data?.array;
        if (array && !seen.has(array)) {
          seen.add(array);
          bytes += array.byteLength;
        }
      };
      for (const [, m] of moves)
        for (const g of [m.group, m.set?.group])
          g?.traverse(o => {
            Object.values(o.geometry?.attributes ?? {}).forEach(count);
            count(o.geometry?.index);
            count(o.instanceMatrix);
            const t = o.material?.map;
            if (t && !seen.has(t)) {
              seen.add(t);
              pictures += t.image.width * t.image.height * 4;
            }
          });
      const { geometries, textures } = studio.S.r.info.memory;
      return {
        lifts: moves.length,
        machines: bytes / 1e6,
        pictures: pictures / 1e6,
        geometries,
        textures,
        shaders: studio.S.r.info.programs.length,
      };
    });
    return { ...page, all: (heap.backingStorageSize + heap.usedSize) / 1e6 };
  };
  const say = (what, h) =>
    console.log(
      what.padEnd(26),
      `${h.lifts} lifts loaded, machines ${h.machines.toFixed(0)} MB, signs ${h.pictures.toFixed(0)} MB | shapes on the graphics chip ${h.geometries}, pictures ${h.textures}, shaders ${h.shaders} | all of the page's data ${h.all.toFixed(0)} MB`,
    );
  const load = async id => {
    await p.evaluate(id => studio.fetchMove(id), id);
    await p.waitForFunction(
      id =>
        !!(
          studio.moves[id]?.able && studio.moves[id].feed
        ) /* only yes or no: the page keeps whatever a test is handed */,
      { timeout: 30000, polling: 30 },
      id,
    );
  };
  say('at the start', await held());
  if (ALL) {
    const t = Date.now();
    if (PACE) lifts.splice(16);
    for (const [i, id] of lifts.entries()) {
      await load(id);
      if (PACE)
        await p.waitForFunction(id => studio.moves[id].feed?.done(), { timeout: 20000, polling: 30 }, id);
      if (i % (PACE ? 4 : 15) === (PACE ? 3 : 14)) say(`after ${i + 1} lifts`, await held());
    }
    const end = await held();
    say(`after all ${lifts.length}`, end);
    console.log(`${((Date.now() - t) / 1000).toFixed(0)} s`);
    if (end.machines > MOST) fail(`the machines hold ${end.machines.toFixed(0)} MB, more than ${MOST}`);
    if (end.lifts > LIFTS) fail(`${end.lifts} lifts are still loaded`);
  } else {
    // two rounds of the same machines: the second one must not add anything
    const round = [
        'cable-fly',
        'single-arm-pushdown',
        'leg-extension',
        'seated-cable-row',
        'cable-lateral-raise',
        'hip-adduction-machine',
        'machine-shoulder-press',
        'back-squat',
      ].filter(id => lifts.includes(id)),
      after = [],
      shapes = {};
    for (let r = 0; r < 2; r++) {
      for (const id of round) {
        const t = Date.now();
        await p.evaluate(id => {
          const part = studio.app.content.exercises[id].main[0];
          if (studio.state().open !== part) {
            if (studio.state().open) studio.leave();
            studio.enter({ kind: part, side: 1 }, true);
          }
          studio.uplift(id);
        }, id);
        await p.waitForFunction(() => !!studio.act(), { timeout: 30000, polling: 30 });
        const ms = Date.now() - t;
        await wait(900);
        const n = await p.evaluate(id => {
          let n = 0;
          studio.moves[id].set.group.traverse(o => {
            n += o.geometry?.attributes.position?.count ?? 0;
          });
          return n;
        }, id);
        if (r && n !== shapes[id]) fail(`${id} came back with ${n} corners instead of ${shapes[id]}`);
        shapes[id] = n;
        await p.evaluate(() => studio.unlift());
        await p.waitForFunction(() => !studio.act(), { timeout: 15000, polling: 30 });
        console.log(`  ${id}: begins after ${ms} ms`);
      }
      after.push(await held());
      say(`round ${r + 1}`, after[r]);
    }
    const [one, two] = after;
    if (two.geometries > one.geometries)
      fail(`${two.geometries - one.geometries} shapes more on the graphics chip after the second round`);
    if (two.textures > one.textures)
      fail(`${two.textures - one.textures} pictures more after the second round`);
    if (two.all > one.all + 15) fail(`${(two.all - one.all).toFixed(0)} MB more after the second round`);
    if (two.lifts > LIFTS) fail(`${two.lifts} lifts are still loaded`);
  }
} catch (e) {
  fail(e.message);
} finally {
  await b.close();
  server.kill();
}
console.log(bad ? `${bad} bad` : 'good');
process.exit(bad ? 1 : 0);
