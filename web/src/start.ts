// Brings the page up: loads the figure, draws everything once while it is still black, then shows the way in, the
// front page, or what a link asks for.
import { App } from './app';
import type { Content } from './data/types';
import { Figure, loadFigureFiles } from './figure/figure';
import { GRIP } from './input/pointing';
import { lightsAfter, setLights } from './light/house-lights';
import { fetchGrips } from './movement/pulldown';
import { Studio } from './scene/studio';
import { find } from './ui/dom';
import { fitPage } from './ui/page-size';

/** Milliseconds the black screen waits for the graphics driver before it opens anyway. */
const PATIENCE = 1500;

/** `showProgress` lights up the name of the page from left to right, 0 to 1. */
export async function start(
  root: HTMLElement,
  content: Content,
  showProgress: (part: number) => void,
): Promise<App> {
  const studio = new Studio(find<HTMLCanvasElement>(root, 'canvas'));
  const [files, grips] = await Promise.all([loadFigureFiles(), fetchGrips()]);
  const app = new App({ root, content, studio, figure: new Figure(studio, files), grips });
  void app.motes.load();
  showProgress(0.8);

  await getReady(app);
  showProgress(1);
  await rehearse(app);
  app.sound.load(); // the figure first, then what he sounds like
  await open(app);
  return app;
}

/** Sets the page up for its size and lets the graphics driver begin. */
async function getReady(app: App): Promise<void> {
  const { root, studio, camera, picker, pulldown, motes, hall, poses } = app;
  new ResizeObserver(() => fitPage(app)).observe(root);
  fitPage(app);
  camera.jumpTo(camera.front);
  camera.startAfresh();
  poses.warmUp();
  studio.render(0);
  const { machine } = pulldown;
  const prepared = studio
    .prepare(machine.machine, machine.light, motes.group, hall.group)
    .then(() => (pulldown.isPrepared = true));
  // the pointer's own copy of the body, ready before the first move
  void picker.nearSoon(0, 0, GRIP);
  void picker.previewSoon(camera.front, 6);
  void picker.previewSoon(camera.front, 9);

  root.classList.add('dry', 'hot'); // the label is drawn too, too faint to see
  app.label.rehearse(true);
  await Promise.race([prepared, wait(PATIENCE)]);
}

async function rehearse(app: App): Promise<void> {
  const { root, figure, pulldown, rehearsal, label } = app;
  if (pulldown.isPrepared) {
    setLights(app, lightsAfter(0));
    rehearsal.allAtOnce();
  }
  for (let i = 0; i < 4; i++) {
    await Promise.race([new Promise(requestAnimationFrame), wait(60)]);
  }
  root.classList.remove('dry', 'hot');
  label.rehearse(false);
  figure.uniforms.uSweep.value = 1;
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

const wait = (milliseconds: number): Promise<void> =>
  new Promise(resolve => setTimeout(resolve, milliseconds));
