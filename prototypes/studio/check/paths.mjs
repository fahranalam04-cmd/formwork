// node check/paths.mjs [back links turn keys lost many calm]   what a visitor does besides watching: Back, links and Forward, the keyboard, turning the phone, a lost connection, and opening lift after lift
import { PAGE } from './address.mjs';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..'),
  port = 7500 + Math.floor(Math.random() * 300),
  wait = ms => new Promise(r => setTimeout(r, ms));
const only = process.argv.slice(2),
  part = k => !only.length || only.includes(k);
let n = 0,
  bad = 0;
const say = (ok, ...w) => {
  n++;
  if (!ok) {
    bad++;
    console.log('BAD', ...w);
  }
};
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
  }),
  URL_ = `http://localhost:${port}${PAGE}?intro=off`;
const start = async still => {
  const p = await b.newPage();
  p.on('pageerror', e => say(false, 'page error', e.message));
  if (still) await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await p.setViewport({ width: 1280, height: 720 });
  await p.goto('about:blank');
  await p.goto(URL_);
  await p.waitForFunction('window.ready', { timeout: 25000 });
  await wait(900);
  return p;
};
const where = p =>
    p
      .evaluate(page => {
        const c = document.querySelector('.stage').classList;
        return location.pathname === page
          ? c.contains('lifting')
            ? 'lift'
            : c.contains('open')
              ? 'muscle'
              : 'body'
          : 'gone';
      }, PAGE)
      .catch(() => 'gone'),
  focus = p =>
    p.evaluate(() => {
      const e = document.activeElement;
      return e === document.body
        ? 'nothing'
        : (e.dataset.m ?? e.dataset.lift ?? e.dataset.play ?? e.className);
    }),
  hit = (p, s) => p.evaluate(s => document.querySelector(s).click(), s),
  until = async (p, w, ms = 9000) => {
    try {
      await p.waitForFunction(w, { timeout: ms, polling: 100 });
      return true;
    } catch {
      return false;
    }
  };
try {
  if (part('back')) {
    const p = await start(); // Back goes one step out
    const press = async s => {
      const h = await p.$(s);
      await h.click();
      await wait(450);
    };
    await press('.index [data-m="chest"]');
    await press('[data-lift="cable-fly"]');
    say((await where(p)) === 'lift', 'the lift did not open', await where(p));
    await p.goBack({ timeout: 1500 }).catch(() => {});
    await wait(500);
    say((await where(p)) === 'muscle', 'Back from a lift leads to', await where(p));
    if ((await where(p)) !== 'gone') {
      await p.goBack({ timeout: 1500 }).catch(() => {});
      await wait(500);
    }
    say((await where(p)) === 'body', 'Back from a muscle leads to', await where(p));
    if ((await where(p)) === 'gone') {
      await p.goto(URL_);
      await p.waitForFunction('window.ready');
      await wait(900);
    }
    await press('.index [data-m="chest"]');
    await press('[data-lift="cable-fly"]');
    await press('.unlift');
    await press('.next');
    await press('.back');
    await wait(300);
    say(
      await p.evaluate(() => (history.state?.depth ?? 0) === 0),
      'the page still owes the browser a step after closing by hand',
    );
    await p.evaluate(() => {
      document.querySelector('.index [data-m="abs"]').click();
      document.querySelector('.back').click();
      document.querySelector('.index [data-m="lats"]').click();
    });
    await wait(600);
    say(
      (await where(p)) === 'muscle' && (await p.evaluate(() => history.state?.depth === 1)),
      'closing and opening at once loses its place',
      await where(p),
    );
    await p.close();
  }
  if (part('links')) {
    const p = await b.newPage();
    p.on('pageerror', e => say(false, 'page error', e.message));
    await p.setViewport({ width: 1280, height: 720 });
    const at = () =>
        p.evaluate(() =>
          [
            location.hash,
            document.title.split(' · ')[0],
            studio.state().open ?? '-',
            studio.state().lift ?? '-',
          ].join(' | '),
        ),
      go = async h => {
        await p.goto('about:blank');
        await p.goto(URL_ + h);
        await p.waitForFunction('window.ready', { timeout: 25000 });
        await wait(500);
      }; // every address opens what it names, and Back and Forward walk through them
    for (const [h, want] of [
      ['#/muscle/calves', '#/muscle/calves | Calves | calves | -'],
      ['#/lift/lat-pulldown', '#/lift/lat-pulldown | Lat pulldown | lats | lat-pulldown'],
      ['#/lift/back-squat', '#/lift/back-squat | Back squat | quads | back-squat'],
      ['#/sport/climbing', null],
      ['#/lift/nonsense', ' | Formwork | - | -'],
    ]) {
      await go(h);
      const now = await at();
      say(
        want ? now === want : now.startsWith('#/sport/climbing | Climbing') && now.endsWith('climbing'),
        h,
        'opens',
        now,
      );
    }
    await go('#/lift/back-squat');
    await p.goBack().catch(() => {});
    await wait(700);
    say((await at()).startsWith('#/muscle/quads'), 'Back from a linked lift leads to', await at());
    await p.goBack().catch(() => {});
    await wait(700);
    say((await at()) === ' | Formwork | - | -', 'and then to', await at());
    await p.goForward().catch(() => {});
    await wait(700);
    say((await at()).startsWith('#/muscle/quads'), 'Forward leads to', await at());
    await p.goForward().catch(() => {});
    await wait(700);
    say((await at()).startsWith('#/lift/back-squat'), 'Forward again leads to', await at());
    await p.close();
  }
  if (part('turn')) {
    const p = await start(); // turning the phone
    await hit(p, '.index [data-m="chest"]');
    await wait(300);
    await p.setViewport({ width: 1000, height: 700 });
    await wait(500);
    say(
      !(await p.evaluate(() => document.querySelector('.stage').classList.contains('hot'))),
      'a pointer line stays on the muscle page after a resize',
    );
    await hit(p, '[data-lift="cable-fly"]');
    await wait(300);
    await p.setViewport({ width: 1280, height: 720 });
    await wait(500);
    say(
      !(await p.evaluate(() => document.querySelector('.stage').classList.contains('hot'))),
      'a pointer line stays on a lift after a resize',
    );
    await p.close();
  }
  if (part('keys')) {
    const p = await start(); // keyboard only
    await p.focus('.index [data-m="chest"]');
    await p.keyboard.press('Enter');
    await wait(600);
    say(
      !['nothing', 'chest'].includes(await focus(p)),
      'after opening a muscle by keyboard the focus is on',
      await focus(p),
    );
    await p.focus('[data-lift="cable-fly"]');
    await p.keyboard.press('ArrowRight');
    await wait(400);
    say((await focus(p)) !== 'nothing', 'the arrow keys lose the focus');
    await p.keyboard.press('ArrowLeft');
    await wait(300);
    await p.focus('[data-lift="cable-fly"]');
    await p.keyboard.press('Enter');
    await wait(500);
    await p.keyboard.press('Escape');
    await wait(500);
    say((await focus(p)) === 'cable-fly', 'after a lift the focus is on', await focus(p));
    await p.keyboard.press('Escape');
    await wait(700);
    say((await focus(p)) === 'chest', 'after a muscle the focus is on', await focus(p));
    say(
      (await where(p)) === 'body' &&
        !(await p.evaluate(() => document.querySelector('.stage').classList.contains('hot'))),
      'Escape does not lead back to the whole body',
    );
    const s = await p.evaluate(() => {
      document.querySelector('.index [data-m="lats"]').click();
      const q = document.querySelector('.sports [data-play]');
      return q.dataset.play;
    });
    await wait(300);
    await p.focus(`.sports [data-play="${s}"]`);
    await p.keyboard.press('Enter');
    await wait(500);
    await p.keyboard.press('Escape');
    await wait(500);
    say(
      await p.evaluate(
        s => document.activeElement === document.querySelector(`.sports [data-play="${s}"]`),
        s,
      ),
      'after a sport on a muscle page the focus is on',
      await focus(p),
    );
    await p.keyboard.press('Escape');
    await wait(500);
    await p.evaluate(() => document.querySelector('[data-tab="sports"]').click());
    await wait(400);
    await p.focus('.plays [data-play="golf"]');
    await p.keyboard.press('Enter');
    await wait(500);
    await p.keyboard.press('Escape');
    await wait(700);
    say(
      await p.evaluate(() => document.activeElement === document.querySelector('.plays [data-play="golf"]')),
      'after a sport from the front page the focus is on',
      await focus(p),
    );
    await p.close();
  }
  if (part('lost')) {
    const p = await start(); // a lost connection
    let cut = true;
    await p.setRequestInterception(true);
    p.on('request', r => (cut && /moves\/cable-fly\.bin/.test(r.url()) ? r.abort() : r.continue()));
    const W = await p.evaluate(() => {
      const o = Worker.prototype.postMessage;
      Worker.prototype.postMessage = function (m, ...a) {
        if (window.__cut && m?.name?.startsWith('cable-fly')) {
          setTimeout(
            () =>
              this.dispatchEvent(new MessageEvent('message', { data: { name: m.name, error: 'offline' } })),
            20,
          );
          return;
        }
        return o.call(this, m, ...a);
      };
      window.__cut = true;
      return 1;
    });
    await hit(p, '.index [data-m="chest"]');
    await wait(300);
    await hit(p, '[data-lift="cable-fly"]');
    await wait(2500);
    say(
      W && /did not load/i.test(await p.evaluate(() => document.querySelector('.lift').innerText)),
      'a lift that could not load says nothing',
    );
    cut = false;
    await p.evaluate(() => {
      window.__cut = false;
    });
    await hit(p, '.unlift');
    await wait(700);
    await hit(p, '[data-lift="cable-fly"]');
    say(await until(p, 'studio.act()?.phase === "play"'), 'a lift that failed once never plays again');
    say(
      !/did not load/i.test(await p.evaluate(() => document.querySelector('.lift').innerText)),
      'the message stays after it has loaded',
    );
    await p.close();
  }
  if (part('many')) {
    const p = await start(); // lift after lift
    const list = [
        'cable-fly',
        'front-raise',
        'hammer-curl',
        'shrug',
        'dead-hang',
        'barbell-row',
        'face-pull',
        'pallof-press',
      ],
      M = await p.evaluate(
        async () => (await (await fetch('/prototypes/explorer/content.json')).json()).muscles,
      );
    let most = 0;
    for (const id of list) {
      const m = Object.keys(M).find(m => M[m].exercises.includes(id));
      await p.evaluate(
        (m, id) => {
          studio.enter({ kind: m, side: 1 }, true);
          studio.uplift(id);
        },
        m,
        id,
      );
      say(await until(p, `studio.act()?.phase === "play"`, 15000), id, 'never began in a row of lifts');
      await hit(p, '.unlift');
      await until(p, '!studio.act()');
      most = Math.max(
        most,
        await p.evaluate(() => Object.keys(studio.S.kept).filter(k => k.includes('#')).length),
      );
    }
    const feeds = await p.evaluate(
      () => Object.keys(studio.moves).filter(k => k[0] !== '~' && studio.moves[k].feed).length,
    );
    say(feeds <= 5, feeds, 'movements are still held after', list.length, 'lifts');
    say(most <= 190, most, 'moments were held at once');
    console.log('held at once:', most, 'moments; movements held at the end:', feeds);
    await p.close();
  }
  if (part('calm')) {
    const p = await start(true);
    await hit(p, '.index [data-m="lats"]');
    await wait(300);
    await hit(p, '[data-lift="lat-pulldown"]');
    await wait(2500);
    const i = await p.evaluate(() =>
      [...document.querySelectorAll('.lift li')].findIndex(l => l.classList.contains('on')),
    );
    say(i === 1, 'with motion reduced, the pulldown lights step', i + 1);
    await p.close();
  }
  console.log('paths', only.join(' '), n, 'checks', bad, 'bad');
} finally {
  await b.close();
  server.kill();
}
process.exit(bad ? 1 : 0);
