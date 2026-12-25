// node check/away.mjs <sport or lift ...>   leaving, at any moment: the light is gone before he changes shape, no limb is ever seen broken, nothing of the place stays behind, and he stands in full light again soon after. Also: opening something else on the way out
import { PAGE } from './address.mjs';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.resolve(here, '../../..'),
  port = 5700 + Math.floor(Math.random() * 200),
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
await wait(800);
const b = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  protocolTimeout: 90000,
  args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist'],
});
try {
  const p = await b.newPage();
  p.on('pageerror', e => {
    bad++;
    console.log('BAD', e.message);
  });
  await p.setViewport({ width: 640, height: 400 });
  await p.goto(`http://localhost:${port}${PAGE}?intro=off`);
  await p.waitForFunction('window.ready', { timeout: 40000 });
  await wait(300);
  await p.evaluate(() => {
    const S = studio.S,
      at = i => [...S.at(i)].slice(0, 3),
      F = 1000 / 60,
      d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
      P = S.g.attributes.position.array,
      rest = i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
    // the two ends of every long part of him: how far apart they are says whether the part is whole
    const bones = ['forearms', 'quads', 'calves']
      .flatMap(k =>
        [1, -1].map(side => {
          const I = S.points(k).filter(i => rest(i)[0] * side > 0);
          if (!I.length) return null;
          const hi = I.reduce((a, i) => (rest(i)[1] > rest(a)[1] ? i : a)),
            lo = I.reduce((a, i) => (rest(i)[1] < rest(a)[1] ? i : a));
          return { k, side, hi, lo, L: d(rest(hi), rest(lo)) };
        }),
      )
      .filter(Boolean);
    const some = Array.from({ length: 60 }, (_, i) => Math.floor((i * S.n) / 60)),
      dusk = () => S.film.uniforms.uDusk.value.z,
      run = (n, f) => {
        for (let i = 0; i < n; i++) {
          studio.film(F);
          if (f?.(i) === false) return i;
        }
        return n;
      };
    window.away = {
      run,
      dusk,
      home: () => {
        document.querySelector('.back')?.click();
        run(260);
      },
      open: (id, home) => {
        const lift = document.querySelector(`[data-lift="${id}"]`);
        if (home) studio.compete(id, true);
        else if (studio.moves[id]?.d.gym || !document.querySelector(`.plays [data-play="${id}"]`)) {
          studio.enter({ kind: away.kind(id), side: 1 }, true);
          studio.uplift(id);
        } else {
          studio.enter({ kind: away.kind(id, true), side: 1 }, true);
          studio.compete(id, false);
        }
      },
      kind: (id, sport) => {
        for (const m of studio.MUSCLES) {
          studio.enter({ kind: m, side: 1 }, true);
          if (document.querySelector(`.more [data-${sport ? 'play' : 'lift'}="${id}"]`)) return m;
        }
        return 'chest';
      },
      at: () => {
        const a = studio.act(),
          s = studio.state();
        return a
          ? { phase: a.phase, w: a.phase === 'in' ? a.r : a.t / a.length }
          : s.lift
            ? { phase: s.q < 1 ? 'in' : 'play', w: s.q < 1 ? s.q : s.u }
            : null;
      },
      leave: () => {
        const before = some.map(at),
          own = new Map(bones.map(o => [o, Math.min(1, d(at(o.hi), at(o.lo)) / o.L)]));
        /* a folded arm measures shorter in the movement itself: only what leaving does to it counts */ let last =
            before,
          worst = { shrink: 1, jump: 0, dark: 1 },
          gone = null,
          light = null,
          left = [];
        document.querySelector('.unlift').click();
        run(300, n => {
          const now = some.map(i => at(i)),
            k = dusk(),
            busy = !!studio.act() || studio.state().q > 0;
          if (k < 0.9) {
            for (const o of bones) {
              const v = d(at(o.hi), at(o.lo)) / o.L / own.get(o);
              if (v < worst.shrink) worst = { ...worst, shrink: v, part: o.k, when: n };
            }
            const j = Math.max(...now.map((v, i) => d(v, last[i])));
            if (j > worst.jump) worst = { ...worst, jump: j, jumped: n };
          }
          last = now;
          if (!busy && gone === null) {
            gone = n;
            worst.dark = k;
          }
          if (!busy && k === 0 && light === null) light = n;
          return light === null || n < light + 3;
        });
        for (const [n, m] of Object.entries(studio.moves))
          if (m?.group?.visible || m?.set?.group?.visible) left.push(n);
        const off = Math.max(...some.map((i, j) => d(last[j], rest(i))));
        return {
          ...worst,
          gone: gone === null ? null : gone / 60,
          light: light === null ? null : light / 60,
          left,
          off,
        };
      },
    };
  });
  const reach = async (id, phase, w) => {
    for (let i = 0; i < 500; i++) {
      const a = await p.evaluate(() => {
        away.run(3);
        return away.at();
      });
      if (a && (phase === 'in' ? a.w > w || a.phase !== 'in' : a.phase !== 'in' && a.w >= w)) return true;
      if (!a) await wait(8);
    }
    return false;
  };
  for (const id of process.argv.slice(2)) {
    const sport = await p.evaluate(id => !!document.querySelector(`.plays [data-play="${id}"]`), id);
    for (const [phase, w, home] of [
      ['in', 0.5, sport],
      ['play', 0.12, false],
      ['play', 0.55, sport],
      ['play', 0.9, false],
    ]) {
      await p.evaluate((id, h) => away.open(id, h), id, home);
      if (!(await reach(id, phase, w))) {
        bad++;
        console.log('BAD', id, 'never got to', phase, w);
        await p.evaluate(() => away.home());
        continue;
      }
      const r = await p.evaluate(() => away.leave()),
        far = r.gone !== null && r.gone < 0.6,
        why = [
          r.gone === null || r.light === null ? 'he never stands in the light again' : '',
          !far && r.light > 3.6 ? `takes ${r.light.toFixed(1)} s` : '',
          far && r.light > 1.7 ? `light back only after ${r.light.toFixed(1)} s` : '',
          far && r.dark < 0.97 ? `changes shape in the light (${r.dark.toFixed(2)} dark)` : '',
          r.shrink < 0.72
            ? `${r.part} broken: ${Math.round(r.shrink * 100)}% of its length after ${(r.when / 60).toFixed(2)} s`
            : '',
          r.jump > 22 ? `jumps ${r.jump.toFixed(0)} cm in one frame` : '',
          r.left.length ? 'still there: ' + r.left : '',
          r.off > 0.5 ? `not standing: ${r.off.toFixed(1)} cm off` : '',
        ].filter(Boolean);
      if (why.length) bad++;
      console.log(
        why.length ? 'BAD' : 'ok ',
        id,
        phase,
        w,
        home ? 'to the front page' : 'to the muscle',
        `(${far ? 'with the light' : 'eases back'}, ${r.light?.toFixed(1)} s, limbs ${Math.round(r.shrink * 100)}%)`,
        why.join('; '),
      );
      await p.evaluate(() => away.home());
    }
    // out, and straight into it again while it is dark: the light must come back on him, and it must play
    await p.evaluate((id, h) => away.open(id, h), id, sport);
    await reach(id, 'play', 0.3);
    await p.evaluate(() => {
      document.querySelector('.unlift').click();
      away.run(14);
    });
    await p.evaluate((id, h) => away.open(id, h), id, sport);
    const on = await reach(id, 'play', 0.2),
      k = await p.evaluate(() => {
        away.run(70);
        return away.dusk();
      });
    if (!on || k > 0.02) {
      bad++;
      console.log(
        'BAD',
        id,
        on ? `still ${k.toFixed(2)} dark after opening it again` : 'does not open again on the way out',
      );
    } else console.log('ok ', id, 'opened again on the way out');
    // in again while the light is still coming back, and straight out once more: the light turns round from where it is, it never jumps
    const step = await p.evaluate(
      async (id, h) => {
        document.querySelector('.unlift')?.click();
        let was = away.dusk(),
          most = 0;
        const see = () => {
          const k = away.dusk();
          most = Math.max(most, Math.abs(k - was));
          was = k;
        };
        away.run(90, () => {
          see();
          return !!studio.act() || studio.state().q > 0;
        });
        away.run(22, see);
        away.open(id, h);
        away.run(4, see);
        document.querySelector('.unlift')?.click();
        away.run(200, see);
        return most;
      },
      id,
      sport,
    );
    if (step > 0.12) {
      bad++;
      console.log(
        'BAD',
        id,
        `the light jumps by ${Math.round(step * 100)}% in one frame when he is left again at once`,
      );
    } else
      console.log(
        'ok ',
        id,
        `left twice in a row, the light never jumps (${Math.round(step * 100)}% a frame)`,
      );
    await p.evaluate(() => {
      document.querySelector('.unlift')?.click();
      away.run(200);
      away.home();
    });
  }
} finally {
  await b.close();
  server.kill();
}
console.log(bad ? bad + ' bad' : 'all good');
process.exitCode = bad ? 1 : 0;
