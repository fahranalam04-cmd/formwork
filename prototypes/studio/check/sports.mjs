// node check/sports.mjs [sports ...]   every sport: opened from the front page and from a muscle, left at awkward moments. Afterwards he must be standing again with nothing in his hands
import { PAGE } from './address.mjs';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)),
  root = path.resolve(here, '../../..'),
  port = 5500 + Math.floor(Math.random() * 200),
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
  p.on('pageerror', e => {
    bad++;
    console.log('BAD page error', e.message);
  });
  p.on('console', m => {
    if (/no movement|no sound|shader error/i.test(m.text())) {
      bad++;
      console.log('BAD', m.text().slice(0, 300));
    }
  });
  await p.setViewport({ width: 1280, height: 720 });
  await p.goto(`http://localhost:${port}${PAGE}?intro=off`);
  await p.waitForFunction('window.ready', { timeout: 25000 });
  await wait(500);
  const st = () =>
    p.evaluate(() => {
      const s = studio.state(),
        a = studio.act();
      return {
        open: s.open ?? null,
        lift: s.lift ?? null,
        q: s.q,
        act: a && { phase: a.phase, r: +a.r.toFixed(2), t: +a.t.toFixed(2) },
        playing: document.querySelector('.playing') !== null,
        shown: Object.values(studio.moves).filter(m => m.group?.visible).length,
        title: document.querySelector('.lift .name').textContent,
        pace: document.querySelector('.pace').textContent,
      };
    });
  const run = (want, max = 900) =>
      p.evaluate(
        (w, max) => {
          const ok = new Function('a', 's', 'return ' + w);
          for (let i = 0; i < max; i++) {
            studio.film(1000 / 60);
            if (ok(studio.act(), studio.state())) return i;
          }
          return -1;
        },
        want,
        max,
      ),
    click = s =>
      p.evaluate(s => {
        const e = document.querySelector(s);
        if (!e) return false;
        e.click();
        return true;
      }, s);
  const begun = async (w = 'a') => {
    for (let i = 0; i < 160; i++) {
      if ((await run(w, 4)) >= 0) return;
      await wait(60);
    }
    say(false, 'never began');
  }; // the page's own clock stops while we step it by hand
  const all = await p.evaluate(() =>
      [...document.querySelectorAll('.plays [data-play]')].map(b => b.dataset.play),
    ),
    want = process.argv.slice(2).length ? process.argv.slice(2) : all;
  say(all.length >= 6, 'only', all.length, 'sports are listed');
  await click('[data-tab=sports]');
  say(
    await p.evaluate(
      () =>
        getComputedStyle(document.querySelector('.plays')).display === 'grid' &&
        getComputedStyle(document.querySelector('.index')).display === 'none',
    ),
    'the Sports tab does not show the sports',
  );
  for (const id of want) {
    say(await click(`.plays [data-play=${id}]`), id, 'has no button');
    await begun();
    let s = await st();
    say(s.lift === id && s.playing, id, 'did not start', JSON.stringify(s));
    {
      const q = await p.evaluate(i => (studio.moves[i].d.cues ?? []).map(c => c[1]), id),
        hits = await p.evaluate(i => !!studio.moves[i].d.ball, id);
      say(
        q.length && (!hits || q.includes('hit') || q.includes('release')),
        id,
        'makes no sound',
        JSON.stringify(q),
      );
    }
    const h = await p.evaluate(
      i => ({
        hit: studio.moves[i].d.ball?.at ?? 0.5,
        len: studio.act().length,
        loop: !!studio.moves[i].d.loop,
        beats: studio.moves[i].d.beats.map(b => b[1]),
      }),
      id,
    );
    say(
      h.beats.every(x => s.pace.includes(x)),
      id,
      'phases are not named',
      s.pace,
    );
    const back = `a&&(a.phase=="back"&&a.r>.4||a.phase=="play"&&a.t>${h.hit}&&studio.S.film.uniforms.uDusk.value.z>.5)`; // he steps back to his place, or, when that is far, the light falls and he is there when it returns
    for (const [name, when] of [
      ['while stepping up', 'a&&a.phase=="in"&&a.r>.5'],
      ['just before the hit', `a&&a.phase=="play"&&a.t>${h.hit - 0.2}`],
      ['just after the hit', `a&&a.phase=="play"&&a.t>${h.hit + 0.08}`],
      ...(h.loop ? [] : [['on the way back', back]]),
    ]) {
      s = await st();
      if (!s.lift) {
        await click(`.plays [data-play=${id}]`);
        await begun();
      }
      say((await run(when)) >= 0, id, 'never got to', name);
      await click('.unlift');
      const f = await run('!a&&!s.q', 700);
      s = await st();
      say(f >= 0, id, name, 'never stood still again', JSON.stringify(s));
      say(!s.lift && !s.playing && !s.shown && !s.open, id, name, 'left something behind', JSON.stringify(s));
      if (f > 330) say(false, id, name, 'took', (f / 60).toFixed(1), 's to stand still');
    }
    await click(`.plays [data-play=${id}]`);
    await begun();
    await run('a&&a.phase=="play"&&a.t>.4');
    const L = await p.evaluate(() =>
      [...document.querySelectorAll('.lift [data-light]')].map(b => b.dataset.light),
    );
    await p.evaluate(m => document.querySelector(`.lift [data-light="${m}"]`).click(), L.at(-1));
    say(
      await p.evaluate(m => document.querySelector('.lift li.on [data-light]').dataset.light === m, L.at(-1)),
      id,
      'muscle buttons do not light up',
    );
    if (!h.loop) {
      say(
        (await run(back)) >= 0 &&
          (await run('a&&(a.phase!="play"||a.t<.1)')) >= 0 &&
          (await run('a&&a.phase=="play"&&a.t>.2')) >= 0,
        id,
        'does not go round again',
      );
    } else say((await run('a&&a.t>.6')) >= 0 && (await run('a&&a.t<.2')) >= 0, id, 'does not go round again');
    await p.keyboard.press('Escape');
    await run('!a&&!s.q', 700);
    s = await st();
    say(!s.lift && !s.open, id, 'Escape left something behind', JSON.stringify(s));
    console.log(id, 'ok so far, muscles', L.join(' '));
  }
  // from a muscle page, and straight from a sport into a lift
  await p.evaluate(() => studio.enter({ kind: 'chest', side: 1 }));
  await run('1', 60);
  if (await click('.more [data-play=tennis]')) {
    await begun();
    await run('a&&a.phase=="play"&&a.t>.3');
    await click('.unlift');
    await run('!a&&!s.q', 700);
    const s = await st();
    say(s.open === 'chest' && !s.lift, 'should be back on the chest', JSON.stringify(s));
  } else say(false, 'the chest page has no button for tennis');
  await p.keyboard.press('Escape');
  await run('1', 60);
  await p.evaluate(() => studio.enter({ kind: 'forearms', side: 1 }));
  await run('1', 60);
  say(
    !(await p.evaluate(() => !!document.querySelector('.more [data-play=tennis]'))),
    'forearms were only measured in volleys, so they must not lead to the serve',
  );
  await p.keyboard.press('Escape');
  await run('1', 60);
  await p.evaluate(() => studio.enter({ kind: 'lats', side: 1 }));
  await run('1', 30);
  await click('[data-lift]');
  await begun('s.q>.05');
  await run('s.q>=1', 500);
  await click('.unlift');
  await run('!s.q', 700);
  const s = await st();
  say(
    s.open === 'lats' && s.pace.length > 5 && !/Turn|Toss/.test(s.pace),
    'the lift lost its own words after a sport',
    JSON.stringify(s),
  );
  console.log('sports', n, 'checks', bad, 'bad');
} finally {
  await b.close();
  server.kill();
}
process.exit(bad ? 1 : 0);
