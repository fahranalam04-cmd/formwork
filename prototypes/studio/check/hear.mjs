// node check/hear.mjs <folder> <sport> ...   what is heard in each sport on the real page, from pressing its name to its second round, as <folder>/<sport>.wav, without filming. SOUND_SET=stone (or dark, before, metal) for an older set. Also prints each sound and the second it is heard at with LIST=1
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.resolve(here, '../../..'),
  port = 6400 + Math.floor(Math.random() * 200),
  wait = ms => new Promise(r => setTimeout(r, ms)),
  [dir, ...names] = process.argv.slice(2);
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
  p.on('console', m => /no sound/.test(m.text()) && console.log(m.text()));
  await p.setViewport({ width: 320, height: 200 });
  await p.goto(
    `http://localhost:${port}/prototypes/studio/?intro=off${process.env.SOUND_SET ? '&sound=' + process.env.SOUND_SET : ''}`,
  );
  await p.waitForFunction('window.ready', { timeout: 60000 });
  await p.evaluate('studio.sound.ready');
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
    studio.sound.log.push({ t, mute: false }, { t, bed: 10 ** (-30 / 20), over: 0.01 });
    go(30, 1000 / 60);
  });
  for (const id of names) {
    await p.evaluate(async id => {
      studio.fetchMove(id);
      await studio.sound.fetch?.(id);
    }, id);
    for (let i = 0; i < 300; i++) {
      if (await p.evaluate(id => !!studio.moves[id]?.able, id)) break;
      await wait(50);
    }
    await wait(300);
    const R = await p.evaluate(async id => {
      const s = studio.sound,
        from = s.now(),
        ms = 1000 / 60;
      document.querySelector(`.plays [data-play="${id}"]`).click();
      await 0;
      let seen = 0,
        was = -9,
        n = 0;
      for (; n < 60 * 26; n++) {
        go(1, ms);
        if (n % 20 === 0) await new Promise(r => setTimeout(r, 4));
        const a = studio.act();
        if (!a) {
          if (n > 900) break;
          continue;
        }
        if ((a.phase === 'play' && was !== 'play') || (a.phase === 'play' && a.t < seen - 0.5))
          window.rounds = (window.rounds ?? 0) + 1;
        was = a.phase;
        seen = a.t;
        if (window.rounds >= 3 || n > 60 * 15) break;
      }
      window.rounds = 0;
      const sec = (s.now() - from) / 1000;
      document.querySelector('.unlift').click();
      for (let i = 0; i < 400 && (studio.act() || i < 120); i++) go(1, ms);
      return {
        from,
        sec,
        list: s.log
          .filter(e => e.t >= from && (e.n || e.place))
          .map(e => [
            +((e.t - from) / 1000).toFixed(2),
            e.n ?? 'place ' + e.place + ' ' + (+e.to).toFixed(2),
            Math.round(e.gain ?? 0),
          ]),
      };
    }, id);
    const raw = path.join(dir, id + '.raw');
    fs.writeFileSync(
      raw,
      Buffer.from(await p.evaluate((f, s) => studio.sound.render(f, s), R.from, R.sec), 'base64'),
    );
    const r = spawnSync(
      'ffmpeg',
      [
        '-y',
        '-v',
        'error',
        '-f',
        's16le',
        '-ar',
        '48000',
        '-ac',
        '2',
        '-i',
        raw,
        path.join(dir, id + '.wav'),
      ],
      { encoding: 'utf8' },
    );
    if (r.status) console.log(r.stderr);
    fs.rmSync(raw);
    console.log(
      id,
      R.sec.toFixed(1) + ' s,',
      R.list.length,
      'sounds',
      process.env.LIST ? R.list.map(l => l.join(' ')).join(' | ') : '',
    );
  }
} finally {
  await b.close();
  server.kill();
}
