// node check/rules.mjs            past mistakes on the page, each turned into a rule that measures instead of trusting my eyes
// node check/rules.mjs selftest   breaks the page on purpose, one way at a time: every rule must notice
import { PAGE } from './address.mjs';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.resolve(here, '../../..'),
  port = 4800 + Math.floor(Math.random() * 200),
  wait = ms => new Promise(r => setTimeout(r, ms)),
  self = process.argv[2] === 'selftest';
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
  }),
  b = await puppeteer.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
    args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist'],
  });
const open = async (w, h, dpr = 1) => {
  const p = await b.newPage();
  p.errors = [];
  p.on('pageerror', e => p.errors.push(e.message));
  p.on('console', m => m.type() === 'error' && p.errors.push(m.text().slice(0, 200)));
  await p.setViewport({ width: w, height: h, deviceScaleFactor: dpr, isMobile: w < 760, hasTouch: w < 760 });
  await p.goto(`http://localhost:${port}${PAGE}?intro=off`);
  await p.waitForFunction('window.ready', { timeout: 40000 });
  await wait(4200);
  return p;
};
// ---- the rules: each returns a list of complaints
const R = {
  'nothing unseen blocks the mouse': p =>
    p.evaluate(() => {
      const bad = new Set();
      for (let y = 8; y < innerHeight; y += 24)
        for (let x = 8; x < innerWidth * 0.52; x += 24) {
          let e = document.elementFromPoint(x, y);
          if (!e || e.tagName === 'CANVAS' || e.closest('button,a')) continue;
          let o = 1;
          for (let q = e; q; q = q.parentElement) o *= +getComputedStyle(q).opacity;
          if (o < 0.05) bad.add((e.className || e.tagName) + ' at ' + x + ',' + y);
        }
      return [...bad].slice(0, 3);
    }),
  'the backdrop is never cut off': p =>
    p.evaluate(() => {
      const S = studio.S,
        gl = S.r.getContext(),
        w = gl.drawingBufferWidth,
        h = gl.drawingBufferHeight,
        bad = [];
      S.render(1);
      const a = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a);
      const lum = (x, y) => {
        let t = 0;
        for (let j = 0; j < 8; j++)
          for (let i = 0; i < 8; i++) {
            const k = ((y + j) * w + x + i) * 4;
            t += a[k] + a[k + 1] + a[k + 2];
          }
        return t / 192;
      };
      const cx = innerWidth < 760 ? 0.5 : 0.33;
      for (let y = 0.45; y < 0.9; y += 0.05)
        for (const dx of [-0.17, 0.17]) {
          const v = lum(Math.round(w * (cx + dx)), Math.round(h * y));
          if (v < 2.2)
            bad.push(`pure black at ${Math.round((cx + dx) * 100)}%,${Math.round((1 - y) * 100)}%`);
        }
      return bad.slice(0, 3);
    }),
  'no yellow, orange or red': p =>
    p.evaluate(() => {
      const S = studio.S,
        gl = S.r.getContext(),
        w = gl.drawingBufferWidth,
        h = gl.drawingBufferHeight,
        a = new Uint8Array(w * h * 4);
      S.render(1);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a);
      let n = 0;
      for (let i = 0; i < a.length; i += 16) {
        const r = a[i],
          g = a[i + 1],
          b = a[i + 2];
        if (r > 60 && r - b > 45) n++;
      }
      return n > ((w * h) / 4) * 0.0005
        ? [`${((100 * n) / ((w * h) / 4)).toFixed(2)}% of the picture is warm`]
        : [];
    }),
  'words never sit on words': p =>
    p.evaluate(() => {
      const seen = e => {
          let o = 1;
          for (let q = e; q; q = q.parentElement) {
            const s = getComputedStyle(q);
            if (s.visibility === 'hidden' || s.display === 'none') return 0;
            o *= +s.opacity;
          }
          return o;
        },
        L = [...document.querySelectorAll('#live *')]
          .filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()) && seen(e) > 0.3)
          .map(e => {
            const g = document.createRange();
            g.selectNodeContents(e);
            const r = g.getBoundingClientRect(),
              z = parseFloat(getComputedStyle(e).fontSize);
            return [
              e,
              {
                left: r.left,
                right: r.right,
                width: r.width,
                top: r.top + z * 0.2,
                bottom: r.bottom - z * 0.13,
                height: r.height - z * 0.33,
              },
            ]; /* the letters, not the empty space a line keeps above and below them */
          })
          .filter(([, r]) => r.width > 2 && r.height > 2),
        bad = [];
      for (let i = 0; i < L.length; i++)
        for (let j = i + 1; j < L.length; j++) {
          const [e, r] = L[i],
            [f, s] = L[j];
          if (e.contains(f) || f.contains(e) || (e.closest('h1') && e.closest('h1') === f.closest('h1')))
            continue;
          /* the headline's own two lines are set tight on purpose */ const x =
              Math.min(r.right, s.right) - Math.max(r.left, s.left),
            y = Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top);
          if (x > 4 && y > 5) bad.push(`"${e.innerText.slice(0, 24)}" on "${f.innerText.slice(0, 24)}"`);
        }
      return bad.slice(0, 3);
    }),
  'nothing is cut off sideways, no tiny text': p =>
    p.evaluate(() => {
      const bad = [];
      if (document.documentElement.scrollWidth > innerWidth + 1) bad.push('wider than the screen');
      for (const e of document.querySelectorAll('body *'))
        if (
          [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()) &&
          !['SCRIPT', 'STYLE'].includes(e.tagName) &&
          parseFloat(getComputedStyle(e).fontSize) < 12.5
        ) {
          bad.push(
            'tiny text (' +
              parseFloat(getComputedStyle(e).fontSize).toFixed(1) +
              ' px): ' +
              e.textContent.trim().slice(0, 30),
          );
          break;
        }
      return bad;
    }),
  'no claim that a muscle improves a sport': p =>
    p.evaluate(() => {
      const t = document.body.innerText + ' ' + JSON.stringify(window.studio.content ?? ''),
        m = t.match(
          /[^.]*\b(improves?|boosts?|makes you (faster|better|stronger)|will help you (run|swim|jump|throw))\b[^.]*\./gi,
        );
      return (m ?? []).slice(0, 3);
    }),
  'no errors': async p => p.errors.slice(0, 3),
};
// ---- rules about the move into the lift, watched frame by frame on the page's own clock
async function lift(p) {
  const out = {};
  await p.evaluate(() => {
    studio.film(0);
    studio.enter({ kind: 'lats', side: 1 });
  });
  for (let i = 0; i < 70; i++) await p.evaluate('studio.film(33.3)');
  await p.waitForFunction('studio.state().ready', { timeout: 20000 }).catch(() => 0);
  const T = await p.evaluate(async () => {
    const S = studio.S,
      F = [],
      look = () => {
        const s = studio.state(),
          c = S.centre('lats', 0),
          v =
            c && S.screen
              ? S.screen(
                  S.at
                    ? (() => {
                        const L = S.points('lats', 1),
                          q = S.at(L[L.length >> 1]);
                        return q.slice(0, 3);
                      })()
                    : c,
                )
              : [0, 0];
        let ghost = 0;
        S.scene.traverse(o => {
          if (o.name === 'label' && o.isMesh) {
            let on = o.visible,
              q = o.parent;
            while (q) {
              on &&= q.visible;
              q = q.parent;
            }
            if (on && !String(o.material.customProgramCacheKey?.()).includes('rise')) ghost++;
          }
        });
        F.push({
          yaw: s.cam.yaw,
          h: s.cam.h,
          x: v[0] / S.w,
          y: v[1] / S.h,
          u: s.u,
          q: s.q,
          ghost,
          dark: S.film.uniforms.uDusk.value.z > 0.85,
        });
      };
    studio.uplift('lat-pulldown');
    for (let i = 0; i < 170; i++) {
      studio.film(33.3);
      look();
    }
    studio.unlift();
    for (let i = 0; i < 95; i++) {
      studio.film(33.3);
      look();
    }
    return F;
  });
  /* on the way out the light falls away and the camera moves in the dark: nobody sees that */ const d = (
      k,
      i,
    ) => (T[i].dark || T[i - 1].dark ? 0 : T[i][k] - T[i - 1][k]),
    spin = Math.max(...T.slice(1).map((_, i) => Math.abs(d('yaw', i + 1)) * 30)),
    jolt = Math.max(
      ...T.slice(2).map((_, i) =>
        T[i].dark || T[i + 1].dark || T[i + 2].dark ? 0 : Math.abs(d('yaw', i + 2) - d('yaw', i + 1)) * 30,
      ),
    ),
    turns = k => {
      let n = 0,
        s = 0;
      for (let i = 171; i < T.length; i++) {
        const v = d(k, i);
        if (Math.abs(v) > 0.05) {
          const g = Math.sign(v);
          if (s && g !== s) n++;
          s = g;
        }
      }
      return n;
    };
  out['the camera slides: no jolt, no spin'] = [
    ...(spin > 170 ? [`turns at ${spin.toFixed(0)} degrees a second`] : []),
    ...(jolt > 25 ? [`jolts by ${jolt.toFixed(0)} degrees a second in one frame`] : []),
  ];
  out['the way back is one move, not out and in'] =
    turns('h') > 0 ? [`zoom changes direction ${turns('h')} time(s)`] : [];
  out['the working muscle stays in the picture'] = T.some(
    f => f.x < 0.02 || f.x > 0.6 || f.y < 0.02 || f.y > 0.98,
  )
    ? ['it leaves at frame ' + T.findIndex(f => f.x < 0.02 || f.x > 0.6 || f.y < 0.02 || f.y > 0.98)]
    : [];
  out['nothing of the machine is left hanging'] = T.some(f => f.ghost && f.q < 1)
    ? [`${Math.max(...T.map(f => f.ghost))} number labels ignore the build-up`]
    : [];
  return out;
}
let bad = 0;
const say = (n, L) => {
  bad += !!L.length;
  console.log((L.length ? 'FAIL ' : 'pass ') + n + (L.length ? '  ->  ' + L.join(' | ') : ''));
};
try {
  if (self) {
    const p = await open(1280, 720),
      BREAK = {
        'nothing unseen blocks the mouse': () => {
          const d = document.createElement('div');
          d.id = 'brk';
          d.style.cssText =
            'position:fixed;left:200px;top:200px;width:200px;height:200px;opacity:0;z-index:99';
          document.body.append(d);
        },
        'the backdrop is never cut off': () => {
          studio.S.back.visible = false;
          studio.S.floor.visible = false;
        },
        'no yellow, orange or red': () => {
          studio.S.u.uBody.value.set('#ff8800');
        },
        'words never sit on words': () => {
          const d = document.querySelector('.hello p');
          d.style.cssText = 'position:absolute;top:0;margin:0;opacity:1';
        },
        'nothing is cut off sideways, no tiny text': () => {
          document.querySelector('.hello p').style.fontSize = '9px';
        },
        'no claim that a muscle improves a sport': () => {
          document.querySelector('.hello p').textContent = 'Training the lats improves your swimming.';
        },
        'no errors': () => {
          setTimeout(() => {
            throw new Error('made on purpose');
          });
        },
      };
    for (const [n, f] of Object.entries(R)) {
      const before = await f(p);
      await p.evaluate(BREAK[n]);
      await wait(300);
      const after = await f(p);
      say(
        `"${n}" notices when I break it`,
        after.length > before.length || (after.length && !before.length)
          ? []
          : [`before ${before.length}, after ${after.length}`],
      );
      await p.reload();
      p.errors.length = 0;
      await p.waitForFunction('window.ready', { timeout: 40000 });
      await wait(3900);
    }
  } else
    for (const [w, h, d] of [
      [1440, 810, 1],
      [1280, 720, 1],
      [390, 844, 2],
    ]) {
      console.log(`-- ${w} x ${h}`);
      const p = await open(w, h, d);
      for (const [n, f] of Object.entries(R)) say(n, await f(p));
      if (w === 1440) for (const [n, L] of Object.entries(await lift(p))) say(n, L);
      await p.close();
    }
} catch (e) {
  bad++;
  console.log('FAIL the check itself broke:', e.message.split('\n')[0]);
} finally {
  await b.close();
  server.kill();
}
console.log(bad ? `\nFAIL ${bad}` : '\nPASS');
process.exit(bad ? 1 : 0);
