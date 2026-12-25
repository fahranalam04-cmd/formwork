// node check/workouts.mjs [names ...]   no browser: runs the page's own sound code (sound.js, and the three cue functions cut out of live.js) through every lift and sport with a clock of its own. Steps up, three rounds, leaves. No workout may be silent on the way in, in any round, or at the end; nothing crowds; rounds get quieter.
// WRONG=mute|crowd|loud|stuck|lost breaks it on purpose: each must come out BAD
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.resolve(here, '../../..'),
  WRONG = process.env.WRONG ?? '';
Object.assign(globalThis, {
  location: { search: '' },
  localStorage: { getItem: () => null, setItem() {} },
  addEventListener() {},
  document: { addEventListener() {}, hidden: false },
  OfflineAudioContext: class {
    decodeAudioData() {}
  },
});
globalThis.fetch = () => new Promise(() => {});
globalThis.setTimeout = () => 0;
const { Sound } = await import('../sound.js'),
  live = fs.readFileSync(path.join(here, '../live.js'), 'utf8'),
  code = ['heard', 'voice', 'approach']
    .map(
      n =>
        live.match(new RegExp(`^  function ${n}\\(.*$`, 'm'))?.[0] ??
        (() => {
          throw new Error(n + ' is gone from live.js');
        })(),
    )
    .join('\n'),
  KINDS = live.match(/^  const KINDS = .*$/m)[0],
  STEPIN = +live.match(/STEPIN = ([\d.]+)/)[1],
  REWIND = 2.4;
const dir = path.join(root, 'body/assets/poly/medium/moves'),
  clamp = (v, a, b) => Math.min(b, Math.max(a, v)),
  names = process.argv.slice(2).length
    ? process.argv.slice(2)
    : fs
        .readdirSync(dir)
        .filter(f => /^[a-z-]+\.json$/.test(f))
        .map(f => f.slice(0, -5));
let bad = 0;
const lifts = [],
  sports = [],
  fail = (n, m) => {
    bad++;
    console.log('BAD', n, m);
  };
const run = id => {
  const d = JSON.parse(fs.readFileSync(path.join(dir, id + '.json'), 'utf8'));
  if (!d.gym && !d.cues) return null;
  if (WRONG === 'mute' && d.gym) d.cues = d.cues.filter(c => c[0] < 0 || c[1][2]);
  if (WRONG === 'crowd')
    d.cues = d.cues.flatMap(c =>
      d.gym && c[0] > 0
        ? [0, 1, 2, 3, 4, 5, 6].map(i => [
            c[0] + i * 0.02,
            [['mat', 'seat', 'bar', 'bell', 'rig', 'wall', 'lever'][i], 1],
          ])
        : [c],
    );
  const s = new Sound();
  let clock = 0,
    act = { r: 0, v: 0, phase: 'in' },
    lift = { id, play: true };
  s.on = true;
  s.now = () => clock * 1000;
  s.wake = () => new Promise(() => {});
  if (WRONG === 'lost') s.moment = () => {};
  const L = (d.warp.length - 1) / 60,
    M = { d, name: id, length: L, hips: () => [0, 0, 0] },
    S = { screen: () => [500, 0], w: 1280 },
    stepin = d.stepin ?? STEPIN,
    out = d.gym ? clamp(stepin * 0.6, 1, 2.4) : stepin / 1.25;
  const F = new Function(
      'S',
      'STEPIN',
      'sound',
      'get',
      `const act = get().act, lift = get().lift; ${KINDS}\n${code}\nreturn { KINDS, voice, approach };`,
    )(S, STEPIN, s, () => ({ act, lift })),
    K = d.gym ? F.KINDS(M) : {},
    marks = {},
    dt = 1 / 60;
  if (d.gym && K.big) s.lift('arrive', K.stack ? 0 : 1);
  while (act.r < 1) {
    clock += dt;
    act.v += (1 / stepin - act.v) * (1 - Math.exp(-dt * 9));
    act.r = clamp(act.r + act.v * dt, 0, 1);
    if (d.gym) F.approach(M);
  }
  if (d.gym && (K.stack || K.hand)) s.lift('grip');
  act.t = -0.35;
  act.phase = 'play';
  const round = [];
  for (let n = 0; n < 3; n++) {
    round.push(clock * 1000 + (n ? 0 : 350));
    let end = false;
    while (!end) {
      clock += dt;
      const was = act.t;
      act.t += dt;
      if (d.gym) F.voice(M, was, act.t);
      else
        for (const e of s.score(id, d.cues, null))
          if (was < e.t && act.t >= e.t && !(e.once && n)) s.moment(e, id, 0.5);
      if (act.t >= L) {
        act.t -= L;
        end = true;
        if (WRONG === 'stuck') ((act.heard = undefined), (act.reps = -1));
      }
    }
  }
  round.push(clock * 1000);
  if (d.gym) {
    lift.play = false;
    if (K.big) s.lift('leave');
    act.r = 1;
    act.phase = 'in';
    act.v = 0;
    while (act.r > 0) {
      clock += dt;
      act.v += (-1 / out - act.v) * (1 - Math.exp(-dt * 9));
      act.r = clamp(act.r + act.v * dt, 0, 1);
      F.approach(M);
    }
  }
  const log = s.log.filter(e => e.n);
  if (WRONG === 'loud')
    log.forEach(e => {
      e.gain = 0;
    });
  return { d, log, round, end: clock * 1000 };
};
for (const id of names) {
  const R = run(id);
  if (!R) continue;
  const { d, log, round } = R,
    part = (a, b) => log.filter(e => e.t >= a - 1 && e.t < b - 1);
  (d.gym ? lifts : sports).push(id);
  for (let n = 0; n < 3; n++) if (!part(round[n], round[n + 1]).length) fail(id, `round ${n + 1} is silent`);
  if (d.gym) {
    if (!part(-1, round[0] + 60).length) fail(id, 'nothing is heard as it is taken up');
    if (!part(round[3], 1e9).length) fail(id, 'it ends in silence');
  }
  const T = log.map(e => e.t);
  let most = 0;
  T.forEach((t, i) => {
    most = Math.max(most, T.filter(u => u >= t && u < t + 300).length);
  });
  if (most > 5) fail(id, `${most} sounds within 0.3 s`);
  const own = {};
  for (const e of log) {
    const b = e.n.replace(/_\d+$/, '');
    if (own[b] !== undefined && e.t - own[b] < 66)
      fail(id, `${b} twice within ${Math.round(e.t - own[b])} ms`);
    own[b] = e.t;
  }
  if (d.gym) {
    const mean = n => {
        const p = part(round[n], round[n + 1]).filter(e => !/^grip/.test(e.n));
        return p.reduce((a, e) => a + e.gain, 0) / p.length;
      },
      drop = mean(0) - mean(2);
    if (!(drop > (/-carry$/.test(id) ? -0.8 : 1.5)))
      fail(id, `the third round is not quieter than the first (${drop.toFixed(1)} dB)`);
  }
  if (process.env.SHOW)
    console.log(
      id.padEnd(26),
      log.map(e => `${((e.t - round[0]) / 1000).toFixed(2)} ${e.n} ${e.gain.toFixed(0)}`).join(', '),
    );
}
console.log(
  bad ? 'BAD' : 'ok ',
  `${lifts.length} lifts and ${sports.length} sports played through without a browser: heard on the way in, in each of three rounds and at the end, never more than 5 sounds in 0.3 s, and the lifts quieter by the third round`,
);
console.log(bad ? `${bad} BAD` : 'all good');
process.exit(bad ? 1 : 0);
