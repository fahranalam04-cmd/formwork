// node check/angles.mjs <folder> [lift@muscle ...]   where should the camera stand for a lift? Tries many angles on the real page, measures how much of the working muscle
// a visitor would see over the rep and how far his body visibly travels, and draws the best ones beside the one in use. Writes <folder>/<lift>.<muscle>.jpg and scores.json
import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.resolve(here, '../../..'),
  port = 6100 + Math.floor(Math.random() * 300),
  wait = ms => new Promise(r => setTimeout(r, ms)),
  [out, ...jobs] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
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
  protocolTimeout: 120000,
  args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist'],
});
try {
  const p = await b.newPage();
  p.on('pageerror', e => console.log('page error', e.message));
  await p.setViewport({ width: 1280, height: 720 });
  await p.goto(`http://localhost:${port}/prototypes/studio/?intro=off`);
  await p.waitForFunction('window.ready', { timeout: 25000 });
  await wait(300);
  const all = await p.evaluate(async () => {
    const C = await (await fetch('/prototypes/explorer/content.json')).json(),
      { GYM } = await import('/prototypes/studio/lifts.js');
    return [...GYM]
      .filter(l => l !== 'lat-pulldown')
      .flatMap(l =>
        Object.keys(C.muscles)
          .filter(m => C.muscles[m].exercises.slice(0, 6).includes(l))
          .map(m => `${l}@${m}`),
      );
  });
  if (jobs[0] === 'list') {
    console.log(all.join(' '));
    process.exit(0);
  }
  const want = jobs.length ? all.filter(j => jobs.includes(j) || jobs.includes(j.split('@')[0])) : all,
    scores = {};
  for (const j of want) {
    const [id, m] = j.split('@');
    await p.evaluate(
      (m, id) => {
        studio.enter({ kind: m, side: 1 }, true);
        studio.uplift(id);
      },
      m,
      id,
    );
    for (let n = 0; n < 500; n++) {
      if (
        await p.evaluate(() => {
          for (let i = 0; i < 8; i++) {
            studio.film(1000 / 60);
            const a = studio.act();
            if (a && a.phase === 'play' && a.t >= 0) return true;
          }
          return false;
        })
      )
        break;
      await wait(4);
    }
    const R = await p.evaluate(
      async (id, m) => {
        const S = studio.S,
          M = studio.moves[id],
          P = M.set,
          u = S.u,
          d = M.d,
          c = document.querySelector('canvas'),
          now = P.shots[m] ?? P.shots.ready,
          W = 320,
          H = 180,
          o = Object.assign(document.createElement('canvas'), { width: W, height: H }),
          g = o.getContext('2d', { willReadFrequently: true });
        const yaws = [];
        for (let y = -165; y <= 180; y += 15) yaws.push(y);
        const cams = [
            [now.yaw, now.pitch],
            ...yaws.map(y => [y, 3]),
            ...yaws.filter((_, i) => i % 2).map(y => [y, 13]),
          ],
          out = cams.map(([yaw, pitch]) => ({ yaw, pitch, lit: [], ref: [], pic: [] })),
          idx = [];
        for (let i = 0; i < S.g.attributes.position.count; i += 211) idx.push(i);
        const L = (A, i) => (0.2126 * A[i] + 0.7152 * A[i + 1] + 0.0722 * A[i + 2]) / 255,
          grab = () => {
            S.render(1);
            g.drawImage(c, 0, 0, W, H);
            return g.getImageData(0, 0, W, H).data.slice();
          },
          dpr = S.r.getPixelRatio();
        S.size(S.w, S.h, 0.5);
        const go = to => {
          for (let i = 0; i < 1400; i++) {
            studio.film(1000 / 60);
            const a = studio.act();
            if (a.phase === 'play' && a.t >= to && a.t < to + 0.2) return;
          }
        };
        const f = d.sides ? [0, 0.25, 0.75] : [0, 0.5, 1],
          T = f.map(x => {
            let best = 0,
              e = 1e9;
            const lim = d.sides || d.air || d.see.walk ? M.done : M.done;
            for (let t = 0; t < lim; t += 0.05) {
              const v = Math.abs(M.at(t) / (d.keys - 1 - d.ready) - x);
              if (v < e - 1e-6) {
                e = v;
                best = t;
              }
            }
            return best;
          });
        for (const t of T) {
          go(Math.max(0.02, t));
          const lit = u.uLit.value.clone(),
            gl = u.uGlow.value,
            was = P.shots[m],
            fits = P.fits;
          for (const C of out) {
            P.shots[m] = { ...now, yaw: C.yaw, pitch: C.pitch };
            P.fits = {};
            const a = P.view(0, false, S.w / S.h, S.shift);
            S.view(a);
            studio.hall?.step(0, true, d, 0, false);
            C.h = a.h;
            const A = grab();
            C.pic.push(Object.assign(document.createElement('canvas'), { width: W / 2, height: H }));
            C.pic
              .at(-1)
              .getContext('2d')
              .drawImage(o, 0, 0, W / 2, H, 0, 0, W / 2, H);
            u.uLit.value.set(0, 0, 0);
            u.uGlow.value = 0;
            const B = grab();
            u.uLit.value.copy(lit);
            u.uGlow.value = gl;
            let n = 0;
            for (let i = 0; i < A.length; i += 4) if (L(A, i) > 0.4 && L(A, i) - L(B, i) > 0.12) n++;
            C.lit.push(+((n * 16) / 1000).toFixed(1));
            C.ref.push(idx.map(i => S.screen(S.at(i))));
          }
          if (was) P.shots[m] = was;
          else delete P.shots[m];
          P.fits = fits;
        }
        S.size(S.w, S.h, dpr);
        for (const C of out) {
          const far = (a, b) => {
            const v = C.ref[a]
              .map((q, i) => Math.hypot(q[0] - C.ref[b][i][0], q[1] - C.ref[b][i][1]))
              .sort((x, y) => y - x);
            return v[Math.floor(v.length * 0.06)];
          };
          C.go = Math.round(Math.max(far(0, 2), far(0, 1), far(1, 2)));
          const l = [...C.lit].sort((a, b) => a - b);
          C.score = +((l[0] + l[1] + l[2] * 0.6) * (1 + Math.min(C.go, 260) / 200)).toFixed(1);
          C.ref = null;
        }
        const pick = [out[0]],
          rest = out.slice(1).sort((a, b) => b.score - a.score);
        for (const C of rest) {
          if (pick.length >= 8) break;
          if (pick.slice(1).every(q => Math.abs(((q.yaw - C.yaw + 540) % 360) - 180) >= 25)) pick.push(C);
        }
        const s = Object.assign(document.createElement('canvas'), { width: 8 * 164, height: 3 * 184 + 18 }),
          x = s.getContext('2d');
        x.fillStyle = '#28303a';
        x.fillRect(0, 0, s.width, s.height);
        x.fillStyle = '#fff';
        x.font = '12px sans-serif';
        pick.forEach((C, i) => {
          x.fillText(
            `${i ? '' : 'NOW '}${C.yaw}/${C.pitch}  lit ${C.lit.join(' ')}  go ${C.go}`,
            i * 164 + 2,
            12,
            160,
          );
          C.pic.forEach((q, k) => x.drawImage(q, i * 164, 18 + k * 184));
        });
        return {
          url: s.toDataURL('image/jpeg', 0.88),
          pick: pick.map(({ yaw, pitch, lit, go, score }) => ({ yaw, pitch, lit, go, score })),
        };
      },
      id,
      m,
    );
    fs.writeFileSync(path.join(out, `${id}.${m}.jpg`), Buffer.from(R.url.split(',')[1], 'base64'));
    scores[j] = R.pick;
    const n = R.pick[0],
      q = R.pick[1];
    console.log(
      j,
      `now ${n.yaw}/${n.pitch} lit ${n.lit} go ${n.go} = ${n.score} | best ${q.yaw}/${q.pitch} lit ${q.lit} go ${q.go} = ${q.score}`,
    );
    await p.evaluate(() => {
      document.querySelector('.unlift').click();
      for (let i = 0; i < 700; i++) {
        studio.film(1000 / 60);
        if (!studio.act() && !studio.state().q) break;
      }
    });
    await p.keyboard.press('Escape');
    await p.evaluate(() => {
      for (let i = 0; i < 6; i++) studio.film(1000 / 60);
    });
  }
  fs.writeFileSync(path.join(out, `scores.${want[0]?.replace('@', '.')}.json`), JSON.stringify(scores));
} finally {
  await b.close();
  server.kill();
}
