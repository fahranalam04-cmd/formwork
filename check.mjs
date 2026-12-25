// node check.mjs          every past mistake, checked by a machine (about 5 minutes, two at a time so the PC stays usable; ONE=1 for one at a time)
// node check.mjs body     only the body    |    node check.mjs page     only the page    |    node check.mjs self     are the checks themselves still honest?
import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
const tmp = path.join(os.tmpdir(), 'formwork-sound');
const LIFTS = [...fs.readFileSync('prototypes/studio/lifts.js', 'utf8').matchAll(/"([a-z-]+)"/g)].map(
    m => m[1],
  ),
  groups = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n)); // small groups, so each answer comes within a minute or two
const py = 'body/.venv/Scripts/python.exe',
  S = 'prototypes/studio',
  J = [
    ['self', 'Body rules catch bad bodies and accept good ones', py, ['body/check/body.py', 'selftest'], '.'],
    ['self', 'Page rules notice a page broken on purpose', 'node', ['check/rules.mjs', 'selftest'], S],
    ['old', 'The old sculpted body (kept for comparison; known to fail)', py, ['body/check/body.py'], '.'],
    [
      'body',
      'The faceted man never balloons or jumps, and keeps his V-taper',
      py,
      ['body/check/plates.py', 'selftest'],
      '.',
    ],
    ...[
      ['golf', 'selftest', 'badminton', 'tennis', 'running'],
      ['basketball', 'football', 'baseball', 'volleyball'],
      ['boxing', 'martial-arts', 'swimming', 'gridiron'],
      ['climbing'],
    ].map(k => [
      'body',
      `Nothing balloons, jumps, sinks or passes through him: ${k.filter(n => n !== 'selftest').join(', ')}`,
      py,
      ['-W', 'ignore', 'body/check/sports.py', ...k],
      '.',
    ]),
    ...groups(LIFTS, 6).map(k => [
      'body',
      `Lifts, body and equipment: ${k.join(', ')}`,
      py,
      ['-W', 'ignore', 'body/check/sports.py', ...k],
      '.',
    ]),
    ...groups(LIFTS, 16).map(k => [
      'page',
      `The way out of each lift: ${k[0]} to ${k.at(-1)}`,
      'node',
      ['check/out.mjs', '-', ...k],
      S,
    ]),
    ...groups([...LIFTS, 'lat-pulldown'], 6).map(k => [
      'page',
      `Lifts on the page: ${k.join(', ')}`,
      'node',
      ['check/lifts.mjs', ...k],
      S,
    ]),
    ...[
      ['badminton', 'golf', 'tennis'],
      ['basketball', 'football', 'running'],
      ['baseball', 'volleyball', 'swimming'],
      ['boxing', 'martial-arts'],
      ['gridiron', 'climbing'],
    ].map(k => [
      'page',
      `Sports left at awkward moments: ${k.join(', ')}`,
      'node',
      ['check/sports.mjs', ...k],
      S,
    ]),
    ...['wide', 'phone'].map(k => [
      'page',
      `Old words leave before new ones arrive: ${k}`,
      'node',
      ['check/swap.mjs', k],
      S,
    ]),
    ...[['back', 'turn', 'keys'], ['lost', 'many', 'calm'], ['links']].map(k => [
      'page',
      `Back, keyboard, links, turning the phone, lost connection, many lifts: ${k.join(', ')}`,
      'node',
      ['check/paths.mjs', ...k],
      S,
    ]),
    [
      'body',
      'No sound in a file rumbles, hums, rings or goes missing on a phone, lifts and sports',
      py,
      ['-W', 'ignore', 'prototypes/studio/check/heard.py', '-', 'files'],
      '.',
    ],
    [
      'page',
      'Every workout played without a browser: never silent, never crowded',
      'node',
      ['check/workouts.mjs'],
      S,
    ],
    [
      'body',
      'American football: nobody passes through anybody after the hit',
      py,
      ['-W', 'ignore', 'body/check/clear.py'],
      '.',
    ],
    [
      'page',
      'Boxing and martial arts: every blow that is heard is on the bag',
      'node',
      ['check/struck.mjs'],
      S,
    ],
    ...[
      ['badminton', 'tennis', 'golf', 'baseball', 'volleyball', 'basketball', 'football'],
      ['gridiron', 'boxing', 'martial-arts', 'swimming', 'climbing', 'running'],
    ].map(k => [
      'page',
      `Which part is working is easy to see: ${k.join(', ')}`,
      'node',
      ['check/lit.mjs', ...k],
      S,
    ]),
    ...groups(
      [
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
        ...LIFTS,
        'lat-pulldown',
      ],
      6,
    ).map(k => [
      'page',
      `Leaving in the middle of it is clean: ${k.join(', ')}`,
      'node',
      ['check/away.mjs', ...k],
      S,
    ]),
    ...[
      ['back-squat', 'lat-pulldown'],
      ['golf', 'running', 'volleyball'],
    ].map(k => [
      'page',
      `Pause, half speed and pulling him to any moment: ${k.join(', ')}`,
      'node',
      ['check/seek.mjs', ...k],
      S,
    ]),
    [
      'page',
      'It opens small and without errors, names its sources, and is words where there is no 3D',
      'node',
      ['check/open.mjs'],
      S,
    ],
    [
      'body',
      'Machines built in small turns are the same machines, and nothing stands still',
      'node',
      ['check/turns.mjs'],
      S,
    ],
    ['body', 'No muscle folds in on itself', py, ['-W', 'ignore', 'body/check/folds.py'], '.'],
    [
      'self',
      'The folding rule still catches the first chest fly',
      py,
      ['-W', 'ignore', 'body/check/folds.py', 'selftest'],
      '.',
    ],
    ['page', 'Colours, backdrop, overlaps, claims, camera, leftovers', 'node', ['check/rules.mjs'], S],
    ...[
      ['run', 'every plate gets home, no jumps'],
      ['skip', 'Skip works at any moment'],
    ].map(([k, n]) => ['page', `The way in: ${n}`, 'node', ['check/enter.mjs', k], S]),
    ...[
      ['way', 'the way in'],
      ['use', 'pointing and lifting'],
    ].map(([k, n]) => ['page', `Sound: ${n}`, 'node', ['check/sound.mjs', tmp, k], S]),
    [
      'body',
      'Every sound of every workout belongs to a contact, within 40 ms',
      py,
      ['-W', 'ignore', 'prototypes/studio/sound/contacts.py', 'check'],
      '.',
    ],
    ...groups(
      [
        ...LIFTS,
        'lat-pulldown',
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
      ],
      10,
    ).map(k => [
      'page',
      `Heard on the page, every round and at the right moment: ${k[0]} to ${k.at(-1)}`,
      'node',
      ['check/sound.mjs', tmp, 'lifts', ...k],
      S,
    ]),
    ['page', 'Impatient clicking', 'node', ['check/mash.mjs'], S],
    ...['front', 'back', 'zoom'].flatMap(k =>
      [1, 2].map(h => [
        'page',
        `Every muscle is named: ${k}, half ${h}`,
        'node',
        ['check/hover.mjs', k, '1440', '810', h],
        S,
      ]),
    ),
    ['page', 'Every muscle page fits every window', 'node', ['check/hover.mjs', 'sizes'], S],
  ];
// ROOM=3 waits before each browser until that many GB of memory are free, and stops one that is running (to do it again later) when less than half of that is left. SINCE=<log> leaves out what already passed in that log: only when nothing has changed since
const ROOM = Number(process.env.ROOM ?? 0),
  free = () => os.freemem() / 2 ** 30,
  passed = process.env.SINCE ? fs.readFileSync(process.env.SINCE, 'utf8') : '';
const want = process.argv[2],
  todo = J.filter(j => (want ? j[0] === want : j[0] !== 'old')).filter(
    j => !passed.includes(`pass  ${j[1]}  (`),
  ),
  out = [];
const room = async () => {
  let said = false;
  while (free() < ROOM) {
    if (!said) console.log(`wait  ${free().toFixed(1)} GB free, needs ${ROOM}`);
    said = true;
    await new Promise(r => setTimeout(r, 5000));
  }
};
const run = job =>
  new Promise(done => {
    const [, name, cmd, args, cwd] = job;
    let gaveWay = false;
    const t = Date.now(),
      c = spawn(cmd === 'node' ? process.execPath : cmd, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    let log = '';
    c.stdout.on('data', d => (log += d));
    c.stderr.on('data', d => (log += d));
    const k = setTimeout(() => c.kill(), 170000),
      low =
        ROOM &&
        cmd === 'node' &&
        setInterval(() => {
          if (free() < ROOM / 2 && !gaveWay) {
            gaveWay = true;
            spawn('taskkill', ['/T', '/F', '/PID', String(c.pid)], { stdio: 'ignore' });
          }
        }, 1000);
    c.on('close', code => {
      clearTimeout(k);
      clearInterval(low);
      if (gaveWay) {
        console.log(`wait  gave way, memory low: ${name}`);
        todo.unshift(job);
        return done();
      }
      const faults = log
          .split('\n')
          .filter(l => /^(FAIL|BAD|page error)/.test(l.trim()) && !/^FAIL \d+$/.test(l.trim())),
        ok = code === 0 && !faults.length;
      out.push(ok);
      console.log(`${ok ? 'pass' : 'FAIL'}  ${name}  (${Math.round((Date.now() - t) / 1000)} s)`);
      for (const f of faults.slice(0, 6)) console.log('        ' + f.trim().slice(0, 170));
      if (!ok && !faults.length)
        console.log('        stopped without an answer: ' + log.trim().split('\n').at(-1)?.slice(0, 150));
      done();
    });
  });
await Promise.all(
  (process.env.ONE ? [0] : [0, 1]).map(async () => {
    while (todo.length) {
      if (ROOM && todo[0][2] === 'node') await room();
      await run(todo.shift());
    }
  }),
);
const bad = out.filter(o => !o).length;
console.log(bad ? `\n${bad} of ${out.length} FAILED` : `\nAll ${out.length} passed`);
process.exit(bad ? 1 : 0);
