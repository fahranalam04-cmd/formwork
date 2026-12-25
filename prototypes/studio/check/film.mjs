// node check/film.mjs <folder> <sport or lift[@muscle]> ...   films each one on the real page into <folder>/<name>.mp4 with its sound. The page is stepped one picture at a time, so the film is smooth however busy the computer is. SIZE=1920x1080
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.resolve(here, '../../..'),
  port = 6100 + Math.floor(Math.random() * 200),
  wait = ms => new Promise(r => setTimeout(r, ms)),
  [dir, ...names] = process.argv.slice(2),
  [W, H] = (process.env.SIZE ?? '1920x1080').split('x').map(Number),
  FPS = 30;
fs.mkdirSync(dir, { recursive: true });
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
  protocolTimeout: 90000,
  args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist'],
});
try {
  const p = await b.newPage();
  p.on('pageerror', e => console.log('page error', e.message));
  await p.setViewport({ width: W, height: H });
  await p.goto(`http://localhost:${port}/prototypes/studio/?intro=off`);
  await p.waitForFunction('window.ready', { timeout: 30000 });
  await p.evaluate('studio.sound.ready');
  await wait(500);
  const C = await p.evaluate(async () => (await fetch('/prototypes/explorer/content.json')).json()),
    gym = await p.evaluate(async () => [...(await import('/prototypes/studio/lifts.js')).GYM]);
  // the page's clock and the clock of its sounds are the same, and only move when a picture is taken
  await p.evaluate(() => {
    let t = performance.now();
    studio.sound.now = () => t;
    window.go = (n, ms) => {
      for (let i = 0; i < n; i++) {
        t += ms;
        studio.film(ms);
      }
    };
    studio.sound.on = true;
    studio.sound.show();
    document.head.append(
      Object.assign(document.createElement('style'), {
        textContent: ':focus-visible { outline: none !important }',
      }),
    );
    /* pressed by a script, so the browser thinks of a keyboard */ studio.sound.log.push(
      { t, mute: false },
      { t, bed: 10 ** (-30 / 20), over: 0.01 },
    );
    go(60, 1000 / 60);
  });
  for (const name of names) {
    const [id, asked] = name.split('@'),
      T0 = Date.now(),
      lift = gym.includes(id),
      muscle =
        asked ??
        (lift ? Object.keys(C.muscles).find(m => C.muscles[m].exercises.slice(0, 6).includes(id)) : null),
      raw = path.join(dir, `${id}.raw`),
      tmp = path.join(dir, `${id}.silent.mp4`);
    if (lift)
      await p.evaluate(m => {
        studio.enter({ kind: m, side: 1 }, true);
        go(110, 1000 / 60);
      }, muscle);
    else
      await p.evaluate(() => {
        document.querySelector('[data-tab=sports]').click();
        go(50, 1000 / 60);
      });
    await p.evaluate(async id => {
      studio.fetchMove(id);
      await studio.sound.fetch(id);
    }, id);
    for (let i = 0; i < 200; i++) {
      if (await p.evaluate(id => !!studio.moves[id]?.group, id)) break;
      await wait(50);
    }
    await wait(300);
    const from = await p.evaluate(() => studio.sound.now()),
      ff = spawn(
        'ffmpeg',
        [
          '-y',
          '-v',
          'error',
          '-f',
          'image2pipe',
          '-c:v',
          'mjpeg',
          '-framerate',
          FPS,
          '-i',
          '-',
          '-c:v',
          'libx264',
          '-crf',
          '18',
          '-preset',
          'veryfast',
          '-threads',
          '3',
          '-pix_fmt',
          'yuv420p',
          tmp,
        ],
        { stdio: ['pipe', 'inherit', 'inherit'] },
      );
    let n = 0;
    const shot = async () => {
        await p.evaluate(() => go(2, 1000 / 60));
        if (!ff.stdin.write(await p.screenshot({ type: 'jpeg', quality: 93, optimizeForSpeed: true })))
          await once(ff.stdin, 'drain');
        n++;
      },
      act = () => p.evaluate(() => ({ a: studio.act(), q: studio.state().q })),
      stop = () => p.evaluate(() => document.querySelector('.unlift').click());
    for (let i = 0; i < 9; i++) await shot();
    await p.evaluate(
      (id, lift) =>
        document.querySelector(lift ? `[data-lift="${id}"]` : `.plays [data-play="${id}"]`).click(),
      id,
      lift,
    );
    const { loop, len, end } = await p.evaluate(i => {
      const m = studio.moves[i];
      return { loop: !!m.d.loop, len: m.length, end: Math.max(m.length, m.set?.end ?? 0) };
    }, id);
    // round and round: long enough to see it all. Once: until the page itself says it is over, so the ball is seen to land
    const enough = lift
      ? s => s.a.t >= Math.min(len - 0.05, 6) || s.turns > 0
      : loop
        ? s => s.played > (id === 'climbing' ? 9.5 : id === 'swimming' ? 4.6 : 3.6)
        : s => s.a.t > end + 0.4 || s.a.phase === 'back';
    let played = 0,
      last = -1,
      turns = 0;
    for (let i = 0; i < 900; i++) {
      await shot();
      const s = await act();
      if (!s.a) {
        if (i > 90) break;
        continue;
      }
      if (s.a.phase === 'play') played += 1 / FPS;
      if (s.a.t < last - 0.5 && s.a.phase === 'play') turns++;
      last = s.a.t;
      if (s.a.phase !== 'in' && enough({ ...s, played, turns })) break;
    }
    await stop();
    for (let i = 0; i < 160; i++) {
      await shot();
      const s = await act();
      if (!s.a && !s.q) break;
    }
    for (let i = 0; i < 48; i++) await shot();
    /* until the light is back on him */ ff.stdin.end();
    await once(ff, 'close');
    const sec = n / FPS;
    fs.writeFileSync(
      raw,
      Buffer.from(await p.evaluate((f, s) => studio.sound.render(f, s), from, sec), 'base64'),
    );
    const r = spawnSync(
      'ffmpeg',
      [
        '-y',
        '-v',
        'error',
        '-i',
        tmp,
        '-f',
        's16le',
        '-ar',
        '48000',
        '-ac',
        '2',
        '-i',
        raw,
        '-map',
        '0:v',
        '-map',
        '1:a',
        '-c:v',
        'copy',
        '-af',
        `afade=t=in:d=0.12,afade=t=out:st=${(sec - 0.15).toFixed(2)}:d=0.15`,
        '-c:a',
        'aac',
        '-b:a',
        '224k',
        '-shortest',
        '-movflags',
        '+faststart',
        path.join(dir, `${id}.mp4`),
      ],
      { encoding: 'utf8' },
    );
    if (r.status) console.log('BAD', id, r.stderr.slice(-600));
    else {
      fs.rmSync(raw);
      fs.rmSync(tmp);
    }
    console.log(id, sec.toFixed(1), 's of film in', Math.round((Date.now() - T0) / 1000), 's');
    if (lift)
      await p.evaluate(() => {
        studio.leave(true);
        go(60, 1000 / 60);
      });
  }
} finally {
  await b.close();
  server.kill();
}
