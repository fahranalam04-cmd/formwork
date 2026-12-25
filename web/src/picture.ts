// Everything that happens between two pictures, in order: he moves, the camera follows, the light changes, and it is
// drawn. If you want to know when something happens, start here.
import type { App } from './app';
import { unpackView } from './camera/slide';
import type { Point, View } from './camera/view';
import { isMuscle } from './data/muscles';
import { LIGHTS_UP, lightsAfter, setLights } from './light/house-lights';
import { darkComingBack, darkGoingDown, RISES } from './movement/darkness';

/** Seconds after the page came up: from now on it may prepare what will probably be opened. */
const WORK_AHEAD = 3.6;
/** The camera counts as moving, and the sway as well, when a number of theirs changes faster than this. */
const MOVING = 0.6;
const SWAYING = 0.4;

/** Moves everything on by so many seconds and draws it. True if something is still moving. */
export function drawPicture(app: App, seconds: number, now: number): boolean {
  const { state, wayIn, player, camera, label, highlight, studio, pointing, reducedMotion } = app;
  if (wayIn.isRunning) {
    wayIn.step(seconds, now);
    return true;
  }
  state.age += seconds;
  const isActing = player.step(seconds);
  camera.steer();
  const cameraSpeed = camera.slide.step(seconds);
  const { view, swaySpeed } = viewNow(app, seconds);
  studio.show(view);
  stepHall(app, seconds);
  workAhead(app);
  pointing.cameraMoves(cameraSpeed > MOVING);
  pointing.look();
  highlight.step(seconds);
  const isFlowing = stepMotes(app, seconds, view);
  if (state.age < LIGHTS_UP) {
    setLights(app, lightsAfter(state.age));
  }
  label.draw(seconds, highlight.chosen !== null);
  stepDusk(app, seconds);
  studio.render(reducedMotion ? 1 : now / 1000);
  return (
    highlight.isChanging ||
    isFlowing ||
    isActing ||
    state.dusk > 0 ||
    cameraSpeed > MOVING ||
    swaySpeed > SWAYING ||
    state.dragging ||
    state.age < WORK_AHEAD
  );
}

/** Where the camera is right now: its own move, a small sway with the mouse, and carried along with him. */
function viewNow(app: App, seconds: number): { view: View; swaySpeed: number } {
  const { state, camera, pulldown, reducedMotion } = app;
  const isClose = !!state.closeUp || !!state.open;
  const share = reducedMotion || state.dragging ? 0 : isClose ? 0.3 : 1;
  const [mouseX, mouseY] = state.mouse;
  const goal = [(mouseX - 0.4) * 7 * share, (mouseY - 0.5) * 4 * share];
  const swaySpeed = camera.sway.step(goal, reducedMotion ? 0.001 : 0.6, seconds);
  const view = unpackView(camera.slide.now);
  view.yaw += camera.sway.now[0];
  view.pitch += camera.sway.now[1];
  view.at = view.at.map((v, axis) => v + state.carried[axis]) as Point;
  pulldown.leanIn(view);
  return { view, swaySpeed };
}

/** The training hall stands round every lift. */
function stepHall({ state, hall, camera, studio, reducedMotion }: App, seconds: number): void {
  const { workout, performance } = state;
  if (!workout && !hall.shown) {
    return;
  }
  const isHis = !workout || workout.isPulldown || performance?.movement.id === workout.id;
  const movement = isHis ? (performance?.movement ?? null) : null;
  const hasBegun = workout?.isPulldown ? state.readiness > 0 : !!movement;
  hall.step(seconds, {
    isOn: !!workout && !workout.isSport && hasBegun,
    lift: workout && !workout.isPulldown ? (movement?.data ?? null) : null,
    yaw: workout && hall.shown < 0.03 ? camera.goal().yaw : 0,
    isStill: reducedMotion,
    z: studio.floor.position.z,
    walked: movement?.place?.middle.value.y ?? 0,
  });
}

/** While nobody needs the time: gets ready what will probably be opened next, a little in every picture. */
function workAhead(app: App): void {
  const { state, pulldown, movements, rehearsal, camera } = app;
  const { workout, pointed, closeUp, open, readiness, age } = state;
  if (pulldown.isPrepared && !readiness && !workout && !pointed && !closeUp && !open) {
    rehearsal.step();
  } else {
    rehearsal.breakOff();
  }
  if (age > WORK_AHEAD) {
    pulldown.fetchAhead();
  }
  const isCalm = age > LIGHTS_UP && !camera.slide.isMoving && !pointed;
  if (isCalm && pulldown.loadOne()) {
    return;
  }
  if (workout?.isPulldown && !pulldown.isLoaded) {
    pulldown.loadOne();
  } else if (!workout) {
    movements.workAhead();
  }
}

/** The motes that run along the lit muscle. True while there are any. */
function stepMotes(app: App, seconds: number, view: View): boolean {
  const { root, state, motes, highlight, figure, camera, reducedMotion } = app;
  const { workout, halves, readiness, effort, pointed } = state;
  const { slide } = camera;
  // chosen from the list: the name waits until the camera is nearly there
  root.classList.toggle('late', !!pointed?.fromList && slide.isMoving && slide.progress < 0.6);
  if (reducedMotion) {
    return false;
  }
  const { chosen, side } = highlight;
  const litSide = halves[1] < 0.5 ? 1 : halves[0] < 0.5 ? -1 : 0;
  motes.follow(chosen && isMuscle(chosen) ? chosen : null, side || litSide);
  return motes.step(seconds, {
    rate: workout?.flowRate ?? 1,
    power: workout && readiness === 1 ? 0.55 + 0.45 * effort : 1,
    room: state.roomLight,
    side: state.phone ? 0 : 1,
    few: figure.uniforms.uCalm.value,
    view,
  });
}

function stepDusk({ state, player, studio }: App, seconds: number): void {
  const { isDarkening } = player;
  if (state.dusk && !isDarkening) {
    state.dusk = Math.max(0, state.dusk - seconds / RISES);
  }
  const dark = isDarkening ? darkGoingDown(state.dusk) : darkComingBack(state.dusk);
  studio.setDusk(dark, state.phone ? 0 : state.focus[0]);
}
