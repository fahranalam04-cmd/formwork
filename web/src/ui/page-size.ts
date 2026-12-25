import type { App } from '../app';
import { find } from './dom';

// The styles ask the same two questions, in the same words.
/** Too narrow for words beside him, so they go under him. A phone on its side is wide enough again. */
const PHONE = matchMedia('(max-width: 559px), (max-width: 759px) and (min-height: 500px)');
/** Too little room for both lists: one shows at a time and scrolls, and the names are a sheet from below. */
export const SMALL = matchMedia('(max-width: 759px), (max-height: 499px)');
const SMALL_SCREEN = 1100;
/** More pixels than this for one on the page cost much and are hardly seen. */
const SHARPEST = 1.5;

/** Fits the page to its window, at the start and whenever its size changes. */
export function fitPage(app: App): void {
  const { root, state, studio, camera, sheet, wayIn, label, framing } = app;
  const width = root.clientWidth;
  const height = root.clientHeight;
  const phone = PHONE.matches;
  state.phone = phone;
  if (!SMALL.matches) {
    sheet.show(false, true);
  }
  state.focus = phone ? [0, 0.17] : [width < SMALL_SCREEN ? -0.2 : -0.17, 0];
  camera.front.shift = phone ? [0, 0.155] : [state.focus[0] - 0.025, 0];
  camera.front.h = phone ? 325 : 200;
  state.pixelRatio = Math.min(devicePixelRatio || 1, SHARPEST);
  studio.resize(width, height, state.pixelRatio);
  find(root, '.lead').setAttribute('viewBox', `0 0 ${width} ${height}`);
  if (wayIn.isRunning) {
    wayIn.planCamera();
  }
  const { pointed, open } = state;
  if (pointed) {
    state.pointer = null;
    void framing.moveIn(pointed).then(view => (pointed.view = view));
    label.forget();
    label.show(pointed);
  }
  if (open) {
    label.forget();
    label.show(open);
    root.classList.remove('hot');
  }
}
