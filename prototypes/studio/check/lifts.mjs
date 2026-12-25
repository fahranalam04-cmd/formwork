// node check/lifts.mjs [lifts ...]   every gym lift on the real page: it opens from each muscle that lists it, he and all his equipment stay in the picture and clear of the words, the written steps light in order, machines are heard, and he stands clear afterwards
import { addModules, PAGE } from './address.mjs';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.resolve(here, '../../..'),
  port = 5800 + Math.floor(Math.random() * 200),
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
  args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist'],
});
let bad = 0,
  n = 0;
const say = (ok, ...m) => {
  n++;
  if (!ok) {
    bad++;
    console.log('BAD', ...m);
  }
};
try {
  const p = await b.newPage();
  p.on('pageerror', e => say(false, 'page error', e.message));
  p.on('console', m => {
    if (m.type() === 'error' || /no movement|shader/i.test(m.text())) say(false, m.text().slice(0, 300));
  });
  await p.setViewport({ width: 1280, height: 720 });
  await p.goto(`http://localhost:${port}${PAGE}?intro=off`);
  await p.waitForFunction('window.ready', { timeout: 25000 });
  await addModules(p);
  await wait(400);
  const C = await p.evaluate(async () => (await fetch('/prototypes/explorer/content.json')).json()),
    have = await p.evaluate(async () => [...(await import('/prototypes/studio/lifts.js')).GYM]),
    want = process.argv.slice(2).length ? process.argv.slice(2) : have;
  const run = (w, max = 1500) =>
    p.evaluate(
      (w, max) => {
        const ok = new Function('a', 's', 'return ' + w);
        for (let i = 0; i < max; i++) {
          studio.film(1000 / 60);
          if (ok(studio.act(), studio.state())) return i;
        }
        return -1;
      },
      w,
      max,
    );
  // how far he and his equipment stick out of the picture or into the words, in pixels. min: smallest side of the picture he fills
  const seen = id =>
    p.evaluate(async id => {
      const T = await import('three'),
        S = studio.S,
        M = studio.moves[id],
        w = document.querySelector('.lift').getBoundingClientRect(),
        c = document.querySelector('canvas').getBoundingClientRect(),
        B = [1e9, 1e9, -1e9, -1e9],
        K = {};
      const put = (o, v) => {
        const [x, y] = S.screen(v);
        o[0] = Math.min(o[0], x);
        o[1] = Math.min(o[1], y);
        o[2] = Math.max(o[2], x);
        o[3] = Math.max(o[3], y);
      };
      const N = S.g.attributes.position.count;
      for (let i = 0; i < N; i += 97) put(B, S.at(i));
      const v = new T.Vector3();
      M.set.group.traverse(o => {
        if (!o.isMesh || !o.visible) return;
        let k = null;
        for (let q = o; q; q = q.parent) if (q.userData.kit) k = q.userData.kit;
        if (!k) return;
        const P = o.geometry.attributes.position,
          e = Math.max(1, Math.floor(P.count / 60));
        o.updateWorldMatrix(true, false);
        for (let i = 0; i < P.count; i += e) {
          v.fromBufferAttribute(P, i);
          if (o.isInstancedMesh) return;
          put((K[k] ??= [1e9, 1e9, -1e9, -1e9]), v.applyMatrix4(o.matrixWorld).toArray());
        }
      });
      return {
        him: B.map(Math.round),
        kit: Object.fromEntries(Object.entries(K).map(([k, b]) => [k, b.map(Math.round)])),
        words: [w.left, w.top].map(Math.round),
        w: c.width,
        h: c.height,
      };
    }, id);
  // how much of the muscle being trained a visitor really sees, with everything that stands in front of it: the same picture with the muscle lit and dark, compared. [thousands of pixels, brightness 0-1]
  const glow = () =>
    p.evaluate(() => {
      const S = studio.S,
        u = S.u,
        c = document.querySelector('canvas'),
        o = (window.__o ??= Object.assign(document.createElement('canvas'), { width: 640, height: 360 })),
        g = o.getContext('2d', { willReadFrequently: true }),
        t = u.uTime.value,
        grab = () => {
          S.render(t);
          g.drawImage(c, 0, 0, 640, 360);
          return g.getImageData(0, 0, 640, 360).data;
        },
        L = (d, i) => (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
      const A = grab().slice(),
        lit = u.uLit.value.clone(),
        gl = u.uGlow.value;
      u.uLit.value.set(0, 0, 0);
      u.uGlow.value = 0;
      const B = grab().slice();
      u.uLit.value.copy(lit);
      u.uGlow.value = gl;
      S.render(t);
      let n = 0,
        sum = 0;
      for (let i = 0; i < A.length; i += 4) {
        const a = L(A, i);
        if (a - L(B, i) > 0.07) {
          n++;
          sum += a;
        }
      }
      return [(n * 4) / 1000, n ? sum / n : 0];
    });
  // what is left of the picture behind the words: how many hundredths of it are brighter than a fifth of white
  const behind = async () => {
    const clip = await p.evaluate(() => {
      const w = document.querySelector('.lift'),
        r = w.getBoundingClientRect();
      w.style.opacity = 0;
      w.style.transition = 'none';
      return { x: r.left, y: r.top, width: r.width, height: Math.min(r.height, innerHeight - r.top) };
    });
    const pic = await p.screenshot({ type: 'png', encoding: 'base64', clip });
    return p.evaluate(async pic => {
      document.querySelector('.lift').style.opacity = '';
      const m = new Image();
      m.src = 'data:image/png;base64,' + pic;
      await m.decode();
      const o = Object.assign(document.createElement('canvas'), { width: m.width, height: m.height }),
        g = o.getContext('2d');
      g.drawImage(m, 0, 0);
      const d = g.getImageData(0, 0, m.width, m.height).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4)
        if (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2] > 51) n++;
      return (n * 400) / d.length;
    }, pic);
  };
  let worst = 0;
  for (const id of want) {
    if (id === 'lat-pulldown') continue;
    /* it runs on its own machine: see below */ const E = C.exercises[id],
      from = Object.keys(C.muscles).filter(m => C.muscles[m].exercises.slice(0, 6).includes(id));
    say(E && from.length, id, 'is on no muscle page');
    if (!from.length) continue;
    let first = true;
    for (const m of from) {
      await p.evaluate(m => studio.enter({ kind: m, side: 1 }, true), m);
      await run('1', 20);
      const ok = await p.evaluate(id => {
        const b = document.querySelector(`[data-lift="${id}"]`);
        if (!b) return false;
        const r = b.getBoundingClientRect(),
          s = document.querySelector('.step').getBoundingClientRect(),
          t = [...b.children].some(e => {
            const q = document.createRange();
            q.selectNodeContents(e);
            return q.getBoundingClientRect().right > r.right - 14;
          });
        window.__row = !r.height
          ? 'is hidden from this screen'
          : r.bottom > s.top
            ? 'runs into the buttons below'
            : t
              ? 'has words on its arrow'
              : '';
        studio.sound.on = true;
        studio.sound.log.length = 0;
        b.click();
        return true;
      }, id);
      say(ok, id, 'has no button on', m);
      if (!ok) continue;
      const row = await p.evaluate(() => window.__row);
      say(!row, id, 'on', m, row);
      let go = false;
      for (let i = 0; i < 160 && !go; i++) {
        go = (await run('a', 4)) >= 0;
        if (!go) await wait(50);
      }
      say(go, id, 'never began from', m);
      if (!go) continue;
      if (first) {
        await run('a&&(a.phase!="in"||a.r>.4)', 400);
        const air = await p.evaluate(id => {
          const out = [];
          studio.moves[id].set.group.traverse(o => {
            if (o.userData.kit !== 'barbell') return;
            let on = true;
            for (let q = o; q; q = q.parent) on &&= q.visible;
            const y = studio.moves[id].d.gear.find(g => g.kind === 'barbell'),
              h = y.path[y.from ?? studio.moves[id].d.ready][1];
            if (on && h > 26 && !(y.from < studio.moves[id].d.ready)) out.push(Math.round(h));
          });
          return out;
        }, id);
        say(!air.length, id, 'has a bar hanging in the air', air + ' cm up, before he holds it');
      }
      const shine = [];
      const d = await p.evaluate(id => {
        const { d, done } = studio.moves[id];
        return {
          beats: d.beats,
          lines: d.lines,
          close: ['thigh', 'waist', 'legs'].includes(d.see.crop),
          bar: d.see.bar < 90,
          crop: d.see.crop,
          stack: d.gear.some(g => g.kind === 'cable' || g.stack),
          done,
          main: studio.state().lift && document.querySelector('.lift .name').textContent,
        };
      }, id);
      say((await run('a&&a.phase=="play"&&a.t>=0')) >= 0, id, 'never gets to the movement');
      const lit = [],
        size = [];
      let out = '';
      for (const [t] of [...d.beats, [d.done - 0.05]]) {
        say(
          (await run(`a&&a.phase=="play"&&a.t>=${t + 0.03}`, 700)) >= 0,
          id,
          'stops before',
          t.toFixed(1),
          's',
        );
        lit.push(
          await p.evaluate(() =>
            [...document.querySelectorAll('.lift li')].findIndex(l => l.classList.contains('on')),
          ),
        );
        shine.push(await glow());
        const s = await seen(id);
        for (const [who, B] of [['he', s.him], ...Object.entries(s.kit)]) {
          const over = [-B[0], -B[1], B[2] - s.w, B[3] - s.h, B[2] - s.words[0]];
          const big = !['he', 'dumbbell', 'barbell', 'grip', 'band'].includes(who);
          const lim = who === 'he' ? 0 : big ? 170 : who === 'barbell' ? 26 : 6;
          /* the squat rack stands behind him and its brace has faded into the dark before it reaches the words */ over.forEach(
            (o, i) => {
              if ((big && i < 4 && i !== 2) || (i === 4 && who !== 'he' && who !== 'dumbbell')) return;
              /* machines, racks and cables may run out of the picture: it is framed on him. Towards the words it fades into the dark, and behind() looks at what is left of them there */ if (
                who === 'barbell' &&
                d.bar &&
                i === 0
              )
                return;
              /* and so may the far end of a long bar */ if (who === 'he' && i === 1 && d.crop === 'legs')
                return;
              if (i === 1 && who === 'wall') return;
              /* a wall is taller than the picture */ if (
                i === 3 &&
                d.close &&
                (who === 'he' || ['frame', 'rack', 'machine', 'cable'].includes(who))
              )
                return;
              /* an arm or shoulder lift is seen from closer: his shins may leave the picture, what he holds may not */ if (
                o > (who === 'he' && i === 4 && d.crop === 'waist' ? 60 : lim)
              )
                /* the knees of a seated man seen from close by fade out under the last line */ out ||= `${who} ${Math.round(o)} px ${['off the left', 'off the top', 'off the right', 'off the bottom', 'into the words'][i]} at ${t.toFixed(1)} s`;
            },
          );
        }
        size.push([s.him[2] - s.him[0], s.him[3] - s.him[1]]);
      }
      if (!size.some(([w, h]) => h >= 340 || w >= 380))
        out ||= `he is never bigger than ${Math.max(...size.map(q => q[0]))} by ${Math.max(...size.map(q => q[1]))} px`;
      const under = await behind();
      if (under > 0.3)
        out ||= `${under.toFixed(1)}% of what lies behind the words is too bright to read them on`;
      worst = Math.max(worst, under);
      const most = shine.reduce((a, b) => (b[0] > a[0] ? b : a)),
        least = shine.slice(0, -1).reduce((a, b) => (b[0] < a[0] ? b : a), most);
      if (process.env.SHOW)
        console.log('  lit', id, m, shine.map(q => q[0].toFixed(1) + '/' + q[1].toFixed(2)).join('  '));
      say(
        await p.evaluate(m => {
          const { MUSCLES, S } = studio,
            i = MUSCLES.indexOf(m),
            v = S.u.uSel.value;
          return i < 0 || Math.max(v[i * 3], v[i * 3 + 1], v[i * 3 + 2]) > 0.5;
        }, m),
        id,
        'does not light',
        m,
        'although it was opened from there',
      );
      say(!out, id, 'from', m + ':', out);
      if (first) {
        const steps = d.lines.map(l => l[1]);
        say(
          steps.every(s => s >= 0 && s < E.how.length) && lit.every(l => l >= 0),
          id,
          'lights a step that is not there',
          JSON.stringify(lit),
        );
        say(
          new Set(steps).size >= Math.min(2, d.beats.length),
          id,
          'only ever lights one step',
          JSON.stringify(steps),
        );
        if (d.stack) {
          await run('a&&a.t<.3', 900);
          const L = await p.evaluate(() => studio.sound.log.map(e => e.n ?? '').join(' '));
          const need = ['pull', ...['return', 'down'].filter(k => id !== 'pallof-press')];
          /* he holds that one off its stack from start to finish */ say(
            need.every(k => L.includes(k)),
            id,
            'the machine is silent',
            L.slice(0, 160),
          );
        }
      }
      await p.evaluate(() => {
        studio.sound.on = false;
        document.querySelector('.unlift').click();
      });
      const f = await run('!a&&!s.q', 700);
      say(f >= 0 && f < 330, id, 'took too long to stand clear', f);
      await p.keyboard.press('Escape');
      await run('1', 10);
      first = false;
    }
    const sided = E.how.some(h => /switch|swap|both sides|other side/i.test(h));
    if (sided)
      say(
        E.note || (await p.evaluate(id => !!studio.moves[id].d.sides, id)),
        id,
        'talks about the other side but never shows it, and does not say so',
      );
    console.log(id, 'from', from.join(' '));
  }
  if (want.includes('lat-pulldown') || !process.argv[2]) {
    await p.evaluate(() => {
      studio.enter({ kind: 'lats', side: 1 }, true);
      studio.uplift('lat-pulldown');
    });
    let at = -1;
    for (let i = 0; i < 160 && at < 0; i++) {
      at = await run('s.q===1', 4);
      if (at < 0) await wait(50);
    }
    say(at >= 0, 'lat-pulldown never sits down');
    const lit = new Set();
    for (let i = 0; i < 40; i++) {
      await run('0', 8);
      lit.add(
        await p.evaluate(() =>
          [...document.querySelectorAll('.lift li')].findIndex(l => l.classList.contains('on')),
        ),
      );
    }
    say(lit.has(1) && lit.has(2), 'lat-pulldown lights only', [...lit].join(' '));
    await p.evaluate(() => document.querySelector('.unlift').click());
    say((await run('!s.q', 700)) >= 0, 'lat-pulldown never stands up again');
    console.log('lat-pulldown');
  }
  console.log(
    'lifts',
    n,
    'checks',
    bad,
    'bad. The brightest place behind the words:',
    worst.toFixed(2) + '% over a fifth of white',
  );
} finally {
  await b.close();
  server.kill();
}
process.exit(bad ? 1 : 0);
