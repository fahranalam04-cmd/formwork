// Brings the page up: loads the figure, draws everything once while it is still black, then shows the way in, the
// front page, or what a link asks for.
import { App } from './app';
import type { Content } from './data/types';
import { Figure, loadFigureFiles } from './figure/figure';
import { GRIP } from './input/pointing';
import { lightsAfter, setLights } from './light/house-lights';
import { fetchGrips } from './movement/pulldown';
import { Studio } from './scene/studio';
import { find, wait } from './ui/dom';
import { fitPage } from './ui/page-size';

/** Milliseconds the black screen waits for the graphics driver before it opens anyway. */
const PATIENCE = 1500;
/** Milliseconds the work waits for the name of the page to be seen. A tab in the background never shows it. */
const NAME_FIRST = 600;

/** Settles once the browser says that the first words are really on the screen. */
const nameIsSeen = (): Promise<unknown> =>
  Promise.race([
    new Promise(seen => new PerformanceObserver(seen).observe({ type: 'paint', buffered: true })),
    wait(NAME_FIRST),
  ]);

/** `showProgress` lights up the name of the page from left to right, 0 to 1. */
export async function start(
  root: HTMLElement,
  content: Content,
  showProgress: (part: number) => void,
): Promise<App> {
  const arriving = Promise.all([loadFigureFiles(), fetchGrips()]);
  arriving.catch(() => null); // it is reported below, unless the graphics have failed before it
  await nameIsSeen(); // because building the studio takes a while
  const studio = new Studio(find<HTMLCanvasElement>(root, 'canvas'));
  const [files, grips] = await arriving;
  const app = new App({ root, content, studio, figure: new Figure(studio, files), grips });
  void app.motes.load();
  showProgress(0.8);

  await getReady(app);
  showProgress(1);
  await rehearse(app);
  await open(app);
  return app;
}

/** Sets the page up for its size and lets the graphics driver begin. */
async function getReady(app: App): Promise<void> {
  const { root, studio, camera, picker, poses } = app;
  new ResizeObserver(() => fitPage(app)).observe(root);
  fitPage(app);
  camera.jumpTo(camera.front);
  camera.startAfresh();
  poses.warmUp();
  await Promise.race([Promise.all([studio.prepareFirstPicture(), picker.prepare()]), wait(PATIENCE)]);
  studio.render(0);
  root.classList.add('dry', 'hot'); // the label is drawn too, too faint to see
  app.label.rehearse(true);
}

async function rehearse(app: App): Promise<void> {
  const { root, figure, rehearsal, label, picker, camera } = app;
  setLights(app, lightsAfter(0));
  rehearsal.whileBlack();
  for (let i = 0; i < 4; i++) {
    await Promise.race([new Promise(requestAnimationFrame), wait(60)]);
  }
  root.classList.remove('dry', 'hot');
  label.rehearse(false);
  figure.uniforms.uSweep.value = 1;
  // the pointer's own copy of the body, ready before the first move
  void picker.nearSoon(0, 0, GRIP);
  void picker.previewSoon(camera.front, 6);
  void picker.previewSoon(camera.front, 9);
}

async function open(app: App): Promise<void> {
  const { root, state, history, loop, wayIn, reducedMotion } = app;
  const { asked } = history;
  const wantsWayIn = new URLSearchParams(location.search).get('intro') !== 'off';
  history.dropUnknownAddress();
  if (wantsWayIn && !asked) {
    await wayIn.start();
    loop.start();
    return;
  }
  if (reducedMotion) {
    state.age = 9;
  }
  setLights(app, lightsAfter(state.age));
  root.classList.add('ready');
  loop.start();
  if (asked) {
    history.startFromFront();
    history.follow(asked);
  }
}
