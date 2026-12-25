// node check/sound.mjs <out folder> [way|use|cues|lifts [names]]   uses the real page (muted) and checks what would be heard: silence before a press, every lock on its plate, levels, no crowding, mute, skip. Leaves the mix as files. lifts: every workout on the real page, step by step: heard on the way in, in each round and at the end, and every footfall on the moment the foot on the screen stops falling (LATE=80 plays them late on purpose, which must fail)
import { PAGE } from './address.mjs';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.resolve(here, '../../..'),
  port = 4800 + Math.floor(Math.random() * 200),
  wait = ms => new Promise(r => setTimeout(r, ms)),
  out = path.resolve(process.argv[2]);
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
  }),
  served = await (async () => {
    for (let i = 0; i < 60; i++) {
      try {
        return (await fetch(`http://localhost:${port}${PAGE}`)).ok;
      } catch {
        await wait(100);
      }
    }
  })(),
  b = await puppeteer.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
    args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist'],
  });
const part = process.argv[3];
let bad = 0;
const test = (ok, what) => {
    if (!ok) bad++;
    console.log(ok ? 'ok ' : 'BAD', what);
  },
  open = async (q = '') => {
    const c = await b.createBrowserContext(),
      p = await c.newPage();
    p.on('pageerror', e => {
      bad++;
      console.log('page error', e.message, (e.stack ?? '').split('\n')[1]);
    });
    p.on(
      'console',
      m => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 200)),
    );
    await p.setViewport({ width: 1280, height: 720 });
    await p.goto(`http://localhost:${port}${PAGE}${q}`);
    await p.waitForFunction('window.ready', { timeout: 25000 });
    await p.evaluate('studio.sound.ready');
    await wait(1500);
    return p;
  };
const save = async (p, name, from, s) => {
  const x = await p.evaluate((f, s) => studio.sound.render(f, s), from, s),
    raw = path.join(out, name + '.raw'),
    wav = path.join(out, name + '.wav');
  fs.writeFileSync(raw, Buffer.from(x, 'base64'));
  spawnSync('ffmpeg', ['-y', '-v', 'error', '-f', 's16le', '-ar', '48000', '-ac', '2', '-i', raw, wav]);
  fs.rmSync(raw);
  const e = spawnSync('ffmpeg', ['-hide_banner', '-i', wav, '-af', 'ebur128=peak=true', '-f', 'null', '-'], {
      encoding: 'utf8',
    }).stderr,
    g = r => +(e.slice(e.lastIndexOf('Summary')).match(r)?.[1] ?? NaN),
    M = [...e.matchAll(/ M:\s*(-?[\d.]+)/g)].map(m => +m[1]);
  return {
    file: name,
    I: g(/I:\s+(-?[\d.]+)/),
    peak: g(/Peak:\s+(-?[\d.]+)/),
    loudest: Math.max(...M.slice(4)),
  };
};
const press = async (p, q) => {
    const r = await p.evaluate(q => {
      const r = document.querySelector(q).getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    }, q);
    await p.mouse.click(...r);
  },
  go = async (p, m) => {
    const q = await p.evaluate(m => {
      const r = document.querySelector(`[data-m="${m}"]`).getBoundingClientRect();
      return [r.left + 20, r.top + r.height / 2];
    }, m);
    await p.mouse.move(...q, { steps: 6 });
  };
const main = async () => {
  const p = await open();
  test(
    await p.evaluate(() => !studio.sound.ctx && !studio.sound.log.length),
    'nothing makes a sound, or can, before a press',
  );
  const hits = await p.evaluate(() => studio.intro().hits);
  await press(p, '.go');
  await wait(400);
  const from = await p.evaluate(() => studio.intro().from);
  test(await p.evaluate(() => studio.sound.ctx.state === 'running'), 'sound starts with the press');
  const drift = [];
  for (let i = 0; i < 12; i++) {
    drift.push(
      await p.evaluate(() => {
        const a = studio.intro();
        return a ? performance.now() - a.from - a.t * 1000 : 0;
      }),
    );
    await wait(420);
  }
  test(
    Math.max(...drift) < 90,
    `picture and sound share one clock: at most ${Math.max(...drift).toFixed(0)} ms apart while filming at the page's own speed`,
  );
  const log = await p.evaluate(() => studio.sound.log),
    locks = log.filter(e => /^(lock|foot|head)/.test(e.n ?? '')).map(e => (e.t - from) / 1000),
    lands = hits.filter(h => h.kind !== 'spine').map(h => h.t);
  test(
    locks.length === lands.length && lands.every(t => locks.some(l => Math.abs(l - t) < 0.002)),
    `${locks.length} locks, each on the moment its plates land`,
  );
  const names = log.map(e => e.n).filter(Boolean);
  test(
    !names.some(
      (n, i) =>
        /^lock/.test(n) &&
        names
          .slice(0, i)
          .reverse()
          .find(o => o.slice(0, 6) === n.slice(0, 6)) === n,
    ),
    'no lock is ever the same take twice running',
  );
  await wait(3200);
  const intro = await save(p, 'intro', from, 9.5);
  test(intro.peak <= -1, `the way in peaks at ${intro.peak} dB, room left above it`);
  test(intro.loudest > -20 && intro.loudest < -12, `the head lock reaches ${intro.loudest} LUFS`);
  test(Math.abs(intro.I + 21) <= 3, `the way in sits at ${intro.I} LUFS`);
};
const use = async () => {
  const p = await open('?intro=off');
  await press(p, '.sound');
  await wait(1800);
  test(
    await p.evaluate(() => studio.sound.ctx.state === 'running'),
    'the switch brings sound in when the way in was passed by',
  );
  const t1 = await p.evaluate('performance.now()');
  for (const m of ['chest', 'front-delt', 'side-delt', 'rear-delt', 'biceps', 'triceps', 'forearms', 'abs']) {
    await go(p, m);
    await wait(45);
  }
  const ticks = await p.evaluate(
    t => studio.sound.log.filter(e => e.t > t && /^tick/.test(e.n ?? '')).map(e => e.t),
    t1,
  );
  test(
    ticks.every((t, i) => !i || t - ticks[i - 1] >= 94),
    `sweeping the list fast gives ${ticks.length} ticks, never closer than ${Math.min(...ticks.slice(1).map((t, i) => t - ticks[i])).toFixed(0)} ms`,
  );
  await wait(1500);
  await go(p, 'quads');
  await wait(1800);
  await go(p, 'lats');
  await wait(1800);
  await p.mouse.down();
  await p.mouse.up();
  await wait(1500);
  const browse = await save(p, 'browse', t1, 9);
  fs.writeFileSync(
    path.join(out, 'browse.json'),
    JSON.stringify(
      await p.evaluate(
        t => studio.sound.log.filter(e => e.t > t && e.n).map(e => [e.n, Math.round(e.t - t)]),
        t1,
      ),
    ),
  );
  const t2 = await p.evaluate('performance.now()');
  await p.evaluate(() => document.querySelector('[data-lift]').click());
  await wait(12800);
  await p.keyboard.press('Escape');
  await wait(2600);
  const lift = await save(p, 'lift', t2, 15.5);
  const L = await p.evaluate(
    t => studio.sound.log.filter(e => e.t > t && e.n).map(e => [e.n, Math.round(e.t - t)]),
    t2,
  );
  fs.writeFileSync(path.join(out, 'lift.json'), JSON.stringify(L));
  console.log('lift:', L.map(e => e.join(' ')).join(', '));
  const t3 = await p.evaluate('performance.now()');
  await press(p, '.back');
  await wait(300);
  await press(p, '.sound');
  await wait(700);
  await go(p, 'chest');
  await wait(900);
  test(
    await p.evaluate(
      t =>
        studio.sound.log.filter(e => e.n && e.t > t + 700).length === 0 &&
        studio.sound.ctx.state === 'suspended',
      t3,
    ),
    'the switch turns everything off',
  );
  await p.keyboard.press('m');
  await wait(500);
  test(await p.evaluate(() => studio.sound.on && studio.sound.ctx.state === 'running'), 'M turns it back on');
  for (const m of [browse, lift]) {
    console.log(JSON.stringify(m));
    test(m.peak <= -1, `${m.file}: peak ${m.peak} dB, room left above it`);
  }
  test(browse.I < -29, `using the page sits at ${browse.I} LUFS, well under the way in`);
  test(lift.I < -26, `a lift sits at ${lift.I} LUFS`);
};
// every sound the page can ask for, asked for through its own methods, measured at the level and pitch it is really played at: it must exist, stay under the head on every speaker, and keep what he asked for on 22 December: deep, but no hum and nothing that rings like metal.
// deep: the least share of energy between 80 and 250 Hz, set just under the lightest his own pick can sound (the concrete block at its highest pitch: 28% for a large plate, 7% for a medium one). rumble: the most there may be under 80 Hz. ring: how far everything over 250 Hz must have fallen 0.3 s after the blow. small: how much quieter it may be on speakers with no bass
const FEEL = {
  foot: [0.3, 0.25, -30, -9],
  lock_l: [0.25, 0.25, -30, -9],
  lock_m: [0.05, 0.2, -30, -9],
  lock_s: [0, 0.1, -30, -8],
  enter: [0.3, 0.25, -30, -9],
  choose: [0.35, 0.15, -30, -9],
  back: [0.35, 0.15, -30, -9],
  down: [0, 0.1, -30, -8],
  tick: [0, 0.05, -40, -6],
};
const S_ = path.join(root, 'prototypes/studio/sound'),
  PICKS = [
    ...Object.entries(JSON.parse(fs.readFileSync(path.join(S_, 'picks.json'), 'utf8'))).flatMap(
      ([d, names]) =>
        fs
          .readdirSync(path.join(S_, 'options', d))
          .filter(f => names.includes(f.replace(/(_\d+)?\.flac$/, '')))
          .map(f => ['options/' + d, f.slice(0, -5)]),
    ),
    ...['head', 'breath', 'wave'].map(n => ['dark', n]),
  ];
const SET = process.env.SOUND_SET ? '&sound=' + process.env.SOUND_SET : ''; // SOUND_SET=dark: the rules must turn down the set he turned down
const cues = async () => {
  const dir = path.join(root, 'body/assets/poly/medium/moves'),
    sports = fs
      .readdirSync(dir)
      .filter(f => /^[a-z-]+\.json$/.test(f))
      .map(f => {
        const d = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
        return [
          f.slice(0, -5),
          d.gym
            ? [...new Set((d.cues ?? []).map(c => (Array.isArray(c[1]) ? c[1][0] : c[1])))]
            : (d.cues ?? []),
          !!d.gym,
        ];
      })
      .filter(s => s[1].length),
    scene = [
      ...new Set(
        [
          ...fs
            .readFileSync(path.join(root, 'prototypes/studio/scenes.js'), 'utf8')
            .matchAll(/say\(t, '(\w+)'|bounce: '(\w+)'/g),
        ].map(m => m[1] ?? m[2]),
      ),
    ];
  const p = await open('?intro=off' + SET);
  await press(p, '.sound');
  await wait(600);
  const R = await p.evaluate(
    async (sports, scene, hits, picks) => {
      const S = studio.sound,
        from = S.log.length,
        twice = f => {
          for (let i = 0; i < 24; i++) {
            S.times = {};
            f(i);
          }
        };
      for (const k of ['feet', 'quads', 'abs', 'chest', 'head'])
        twice(() => {
          S.name(k);
          S.choose(0.5, k);
        });
      twice(() => {
        S.choose(0.75);
        S.back();
        S.move(1, 0.9);
      });
      for (const w of ['arrive', 'grip', 'pull', 'return', 'down', 'leave']) twice(() => S.lift(w, 0, 1));
      for (const [id, own, gym] of sports)
        if (gym) for (const w of own) twice(() => S.work(w, id, 0, 0.5, 1));
        else {
          await S.fetch(id);
          const L = S.score(
            id,
            own,
            [...new Set([...scene, 'bounce'])].map(w => [0, w, 1]),
          );
          twice(() => {
            for (const e of L) S.moment(e, id, 0.5);
          });
        }
      S.begin(true, { hits }, performance.now(), 5.86);
      const asked = S.log.slice(from).filter(e => e.n);
      S.set(false);
      const most = new Map();
      for (const e of asked) {
        const o = most.get(e.n);
        most.set(e.n, {
          n: e.n,
          gain: Math.max(e.gain, o?.gain ?? -99),
          rate: Math.max(e.rate, o?.rate ?? 0),
        });
      }
      /* the loudest and the highest it is ever played: the worst case for both rules */ const out = [],
        rate = 48000;
      for (const [n, e] of most) {
        const b = S.bank[n];
        if (!b) {
          out.push({ n, gone: true });
          continue;
        }
        const s = Math.min(b.duration / e.rate, 4) + 0.05,
          run = async (type, f, twice) => {
            const c = new OfflineAudioContext(1, Math.ceil(s * rate), rate),
              q = c.createBufferSource(),
              g = c.createGain();
            q.buffer = b;
            q.playbackRate.value = e.rate;
            g.gain.value = 10 ** (e.gain / 20);
            let at = q.connect(g);
            for (let i = 0; f && i < twice; i++) {
              const h = c.createBiquadFilter();
              h.type = type;
              h.frequency.value = f;
              h.Q.value = twice === 1 ? -3 : i ? 2.3 : -5.3;
              /* in dB: a plain Butterworth */ at = at.connect(h);
            }
            at.connect(c.destination);
            q.start();
            return (await c.startRendering()).getChannelData(0);
          },
          all = x => x.reduce((a, v) => a + v * v, 0),
          loud = x => {
            const w = 2400;
            let a = 0,
              m = 0;
            for (let i = 0; i < x.length; i++) {
              a += x[i] ** 2 - (i >= w ? x[i - w] ** 2 : 0);
              m = Math.max(m, a);
            }
            return 10 * Math.log10(m / w + 1e-12);
          };
        const flat = await run('highpass', 45, 1),
          whole = await run('', 0),
          up = await run('highpass', 250, 2),
          under80 = all(await run('lowpass', 80, 2)) / all(whole),
          under250 = all(await run('lowpass', 250, 2)) / all(whole),
          top = up.reduce((m, v, i) => (Math.abs(v) > Math.abs(up[m]) ? i : m), 0),
          late = up.slice(top + rate * 0.3, top + rate * 0.4);
        out.push({
          n,
          rumble: under80,
          deep: under250 - under80,
          ring: late.length ? loud(late) - loud(up) : -99,
          on: [loud(flat), loud(await run('highpass', 180, 2)), loud(await run('highpass', 350, 2))],
          body: loud(await run('highpass', 200, 2)) - loud(flat),
        });
      }
      const same = async n => {
          const g = async u =>
              new Uint8Array(await (await fetch('/prototypes/studio/sound/' + u)).arrayBuffer()),
            [a, b] = await Promise.all([g(n[1] + '.flac'), g(n[0] + '/' + n[1] + '.flac')]);
          return a.length === b.length && a.every((v, i) => v === b[i]);
        },
        wrong = [];
      for (const n of picks) if (!(await same(n))) wrong.push(n[1]);
      return {
        out,
        wrong,
        spare: Object.keys(S.bank).filter(k => !most.has(k) && !/[/]place$/.test(k)),
        places: Object.keys(S.bank).filter(k => /[/]place$/.test(k)).length,
      };
    },
    sports,
    scene,
    await (async () => {
      const q = await open(),
        h = await q.evaluate(() => studio.intro().hits);
      await q.close();
      return h;
    })(),
    PICKS,
  );
  const gone = R.out.filter(c => c.gone),
    C = R.out.filter(c => !c.gone),
    head = C.find(c => c.n === 'head');
  test(
    !gone.length && C.length > 60,
    `all ${C.length} sounds the page asks for are there${gone.length ? ', except ' + gone.map(c => c.n) : ''} (in the bank but not asked for here: ${R.spare.join(' ') || 'none'})`,
  );
  ['headphones', 'a laptop', 'a phone'].forEach((n, i) => {
    const top = C.filter(c => c.n !== 'head').sort((a, b) => b.on[i] - a.on[i])[0];
    test(
      head.on[i] > top.on[i] + 1,
      `on ${n} the loudest single sound after the head is ${top.n}, ${(head.on[i] - top.on[i]).toFixed(1)} dB under it`,
    );
  });
  {
    const W = C.filter(c => /^(plates|bar|bell|rig|tread|jump|mat|seat|lever|band|wall|still)_/.test(c.n)),
      low = W.reduce((a, c) => (c.on[2] < a.on[2] ? c : a), W[0]);
    test(
      W.length === 36 && low.on[2] > -40,
      `the ${W.length} sounds of the lifts can all be heard on a phone: the faintest at its strongest is ${low?.n}, ${low?.on[2].toFixed(0)} dB (at least -40)`,
    );
  }
  if (!SET) {
    const idle = R.spare.filter(k => k.includes('/')),
      S13 = sports.filter(s => !s[2]).length;
    test(
      R.places === S13 && !idle.length,
      `each of the ${S13} sports has a place of its own, and every one of its sounds is used${idle.length ? ', except ' + idle.join(' ') : ''}`,
    );
  }
  test(
    !R.wrong.length,
    `the site plays exactly the ${PICKS.length} sounds he picked, and the head he wanted left alone${R.wrong.length ? ', except ' + R.wrong : ''}`,
  );
  for (const k in FEEL) {
    const F = C.filter(c => c.n === k || c.n.startsWith(k + '_')),
      [deep, rumble, ring, small] = FEEL[k],
      d = Math.min(...F.map(c => c.deep)),
      r = Math.max(...F.map(c => c.rumble)),
      g = Math.max(...F.map(c => c.ring)),
      b = Math.min(...F.map(c => c.body));
    test(
      F.length && d >= deep && r <= rumble && g <= ring && b >= small,
      `${k}: deep ${(d * 100).toFixed(0)}% (at least ${deep * 100}), rumble ${(r * 100).toFixed(0)}% (at most ${rumble * 100}), ${g.toFixed(0)} dB of ring left after 0.3 s (at most ${ring}), ${(-b).toFixed(1)} dB lost without bass (at most ${-small})`,
    );
  }
  {
    const [t, c] = ['tick_1', 'choose'].map(n => C.find(c => c.n === n));
    test(
      c.on[0] > t.on[0] + 6 && c.on[2] > t.on[2],
      `a press is ${(c.on[0] - t.on[0]).toFixed(1)} dB stronger than pointing, ${(c.on[2] - t.on[2]).toFixed(1)} dB on a phone`,
    );
  }
  // only the first version of the page can still play the earlier sets
  if (process.env.PAGE) return;
  const o = await open('?intro=off&sound=before');
  test(
    await o.evaluate(() => !!studio.sound.bank.hit_string && !studio.sound.bank.racket_1),
    '?sound=before brings the earlier set back',
  );
  const q = await open('?intro=off&sound=stone');
  test(
    await q.evaluate(
      () =>
        !!studio.sound.bank.racket_1 &&
        !!studio.sound.bank.bat_1 &&
        studio.sound.score('tennis', [[0, 'hit']], [])[0].what === 'hit',
    ),
    '?sound=stone brings back the sports as they were on 22 December',
  );
};
const quiet = async () => {
  const p = await open();
  await press(p, '.hush');
  await wait(1500);
  await press(p, '.skip');
  await wait(3200);
  await go(p, 'chest');
  await wait(700);
  test(
    await p.evaluate(
      () =>
        !studio.sound.ctx &&
        !studio.sound.log.some(e => e.n) &&
        document.querySelector('#live').matches('.ready') &&
        !studio.intro(),
    ),
    'entering without sound stays silent, and Skip still lands on the page',
  );
};
const cut = async () => {
  const p = await open();
  await press(p, '.go');
  await wait(2000);
  const t = await p.evaluate('performance.now()');
  await press(p, '.skip');
  await wait(3000);
  const l = await p.evaluate(
      t =>
        studio.sound.log
          .filter((e, _, L) => e.t > t && !L.some(o => o.stop && o.stop === e.id))
          .map(e => [e.n ?? (e.stop ? 'stop' : 'other'), Math.round(e.t - t)]),
      t,
    ),
    heads = l.filter(e => e[0] === 'head');
  test(
    heads.length === 1 && l.filter(e => e[0] === 'stop').length > 20,
    `Skip silences what was planned and plays one last lock, ${heads[0]?.[1]} ms later`,
  );
};
// the workouts on the page itself, a sixtieth of a second at a time
const lifts = async () => {
  const py = spawnSync(
      path.join(root, 'body/.venv/Scripts/python.exe'),
      ['-W', 'ignore', path.join(S_, 'contacts.py'), 'parts'],
      { encoding: 'utf8' },
    ),
    feet = JSON.parse(py.stdout),
    dir = path.join(root, 'body/assets/poly/medium/moves'),
    all = fs
      .readdirSync(dir)
      .filter(f => /^[a-z-]+\.json$/.test(f))
      .map(f => [f.slice(0, -5), JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))])
      .filter(([, d]) => d.gym || d.cues),
    ask = process.argv.slice(4),
    want = all.filter(([n]) => !ask.length || ask.includes(n)),
    late = +(process.env.LATE ?? 0),
    p = await open('?intro=off');
  let steps = 0,
    worst = 0;
  await p.evaluate(() => {
    const s = studio.sound;
    s.wake = () => new Promise(() => {});
    window.__t = performance.now();
    s.now = () => window.__t;
    studio.film(0);
  });
  for (const [id, d] of want) {
    const R = await p.evaluate(
      async (id, gym, feet) => {
        const s = studio.sound,
          S = studio.S,
          row = [],
          step = () => {
            window.__t += 1000 / 60;
            studio.film(1000 / 60);
            const a = studio.act();
            if (a)
              row.push([
                window.__t,
                a.phase,
                a.t,
                a.r,
                ...feet.map(F => {
                  let y = 1e9;
                  for (const i of F) y = Math.min(y, S.at(i)[1]);
                  return y;
                }),
              ]);
            return a;
          };
        s.on = true;
        s.log.length = 0;
        s.times = {};
        if (gym) {
          const C = await (await fetch('/prototypes/explorer/content.json')).json(),
            m = Object.keys(C.muscles).find(m => C.muscles[m].exercises.includes(id));
          studio.enter({ kind: m, side: 1 }, true);
          studio.uplift(id);
        } else studio.compete(id);
        let a = null;
        for (let i = 0; i < 400 && !a; i++) {
          a = step();
          if (!a && i % 4 === 0) await new Promise(r => setTimeout(r, 15));
        }
        if (!a) return null;
        const L = a.length,
          from = [],
          T0 = window.__t;
        let was = null;
        for (let i = 0; i < 60 * (4 * L + 30); i++) {
          a = step();
          if (!a) break;
          if (a.phase === 'play' && a.t >= 0 && (was === null || was < 0 || a.t < was - 0.5)) {
            from.push(window.__t);
            if (from.length === 4) break;
          }
          was = a.phase === 'play' ? a.t : -1;
        }
        const left = window.__t;
        document.querySelector('.unlift').click();
        for (let i = 0; i < 400 && studio.act(); i++) step();
        const log = s.log.filter(e => e.n).map(e => [e.t, e.n]);
        s.on = false;
        return { row, log, from, left };
      },
      id,
      !!d.gym,
      feet,
    );
    if (!R) {
      test(false, `${id} never began`);
      continue;
    }
    const { row, log, from, left } = R,
      n = (a, b) => log.filter(e => e[0] >= a - 1 && e[0] < b - 1).length,
      why = [];
    if (from.length < 4) why.push(`only ${from.length} rounds`);
    for (let i = 0; i + 1 < from.length; i++)
      if (!n(from[i], from[i + 1])) why.push(`round ${i + 1} is silent`);
    if (d.gym && !n(0, from[0] + 60)) why.push('silent as it is taken up');
    if (d.gym && !n(left, 1e12)) why.push('ends in silence');
    // a footfall: at that moment, or within two frames of it, the lowest point of a foot, of its heel or of its toes has come down and stops falling
    if (d.gym)
      for (const [t0, name] of log) {
        if (!/^(tread|jump)_/.test(name)) continue;
        steps++;
        const t = t0 + late,
          best = Math.min(
            ...feet
              .map((_, c) => c + 4)
              .map(c => {
                let off = 999;
                for (let i = 8; i < row.length - 9; i++) {
                  if (Math.abs(row[i][0] - t) > 150) continue;
                  const rest = Math.min(...row.slice(i, i + 9).map(r => r[c])),
                    top = Math.max(...row.slice(Math.max(0, i - 40), i + 1).map(r => r[c]));
                  const up =
                    id === 'jump-squat' && row[i + 8][c] - row[i][c] > 4 && row[i][c] - row[i - 1][c] < 0.3;
                  /* the push that throws him off the floor is heard as well */ if (
                    up ||
                    (row[i][c] <= rest + 0.8 && row[i - 1][c] > row[i][c] - 0.02 && top - rest > 1)
                  )
                    off = Math.min(off, Math.abs(row[i][0] - t));
                }
                return off;
              }),
          );
        if (best > 52)
          why.push(
            `${name} at ${((t0 - from[0]) / 1000).toFixed(2)} s lands on nothing${best < 999 ? `, ${best.toFixed(0)} ms off` : ''}`,
          );
        else worst = Math.max(worst, best);
      }
    test(!why.length, `${id}: ${why.length ? why.slice(0, 4).join('; ') : `${log.length} sounds`}`);
  }
  console.log(
    `${want.length} workouts on the page, ${steps} footfalls, the worst ${worst.toFixed(0)} ms from the foot`,
  );
};
try {
  if (part === 'lifts') await lifts();
  else if (part === 'cues') await cues();
  else {
    if (part !== 'use') {
      await main();
      await Promise.all([quiet(), cut()]);
    }
    if (part !== 'way') {
      await use();
      await cues();
    }
  }
} finally {
  await b.close();
  server.kill();
}
if (!['cues', 'lifts'].includes(part)) {
  const r = spawnSync(
    path.join(root, 'body/.venv/Scripts/python.exe'),
    [path.join(here, 'heard.py'), out, ...(part ? [part] : [])],
    { encoding: 'utf8' },
  );
  console.log(
    (r.stdout + r.stderr)
      .split('\n')
      .filter(l => !/^all good/.test(l))
      .join('\n')
      .trim(),
  );
  if (r.status) bad++;
}
console.log(bad ? `${bad} BAD` : 'all good');
process.exit(bad ? 1 : 0);
