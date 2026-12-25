// window.studio: a handle on the running page, for the browser console and for the checks. The page never uses it.
// The checks were written before this code was, so it keeps their shorter names ("kind" for a part, "S" for the
// studio).
import type { App } from './app';
import { unpackView } from './camera/slide';
import type { View } from './camera/view';
import { type MuscleId, MUSCLES, NAMED_ONLY, type PartId, PARTS, type Side } from './data/muscles';
import { musclesOf } from './data/sports';
import { lightsAfter, setLights } from './light/house-lights';
import type { Movement } from './movement/movement';
import type { SportCue } from './sound/sport-scores';
import type { Target } from './state';
import type { Landing } from './way-in/pieces';

/** A part as the checks write it. */
interface Kind {
  kind: PartId;
  side?: Side;
}
const toTarget = ({ kind, side = 1 }: Kind): Target => ({ part: kind, side });

export function makeDebugHandle(app: App) {
  const { root, state, content, studio, figure, picker, movements, pulldown, camera, wayIn, loop } = app;
  const openSport = (id: string, fromFront = true): void => {
    if (!state.open) {
      app.musclePage.open({ part: musclesOf(content, id)[0].muscle, side: 1 }, true);
    }
    app.workoutPage.openSport(id, { fromFront });
  };
  return {
    app,
    MUSCLES,
    NAMED: NAMED_ONLY,
    KINDS: PARTS,
    S: studioByOldNames(app),
    sound: soundByOldNames(app),
    hall: app.hall,
    motes: app.motes,
    base: camera.front,
    get moves() {
      return Object.fromEntries([...movements.loaded].map(([id, movement]) => [id, describe(movement)]));
    },

    // ---- pressing things
    begin: (withSound: boolean) => wayIn.enter(withSound),
    skip: () => wayIn.skip(),
    point: (target: Kind | null) => app.pointing.pointAt(target && toTarget(target)),
    enter: (target: Kind, quietly?: boolean) => app.musclePage.open(toTarget(target), quietly === true),
    leave: () => app.musclePage.close(),
    uplift: (id: string) =>
      app.workoutPage.openLift(id, { button: root.querySelector<HTMLElement>(`[data-lift="${id}"]`) }),
    compete: openSport,
    unlift: () => app.workoutPage.leave(),
    fetchMove: (id: string) => movements.fetch(id),

    // ---- asking
    near: (x: number, y: number, radius?: number) =>
      picker.near(x, y, radius).map(({ part, side, distance }) => ({ kind: part, side, distance })),
    find: (kind: PartId, side: Side = 0, least = 0, right = 1e9) => {
      const view = { ...(studio.lastView ?? camera.front), shift: studio.shift };
      return picker.preview(view, 4).middle(kind, side, x => x < right, least);
    },
    /** The view a muscle would be given, if it has one of its own in this sport. */
    sees: (muscle: MuscleId): View | null => {
      const place = movements.get(state.workout?.id ?? '')?.place;
      if (!place?.hasOwnView(muscle) || !state.performance) {
        return null;
      }
      const before = place.muscle;
      place.muscle = muscle;
      const aspect = studio.width / studio.height;
      const picture = { phone: state.phone, aspect, shift: camera.workoutShift() };
      const view = place.view(state.performance.time, picture);
      place.muscle = before;
      return view;
    },
    /** Is anything of his on the punch bag? */
    struck: () => {
      const bag = movements.get(state.workout?.id ?? '')?.place?.punchBag;
      return Object.values(bag?.isTouchedBy ?? {}).some(Boolean);
    },
    act: () => {
      const { performance } = state;
      if (!performance) {
        return null;
      }
      const { movement, phase, progress, time, moment } = performance;
      const { ball, mark } = movement.data;
      return {
        phase,
        r: progress,
        t: time,
        k: moment,
        length: movement.length,
        hit: ball?.at ?? mark ?? 0,
      };
    },
    intro: () =>
      wayIn.isRunning && {
        t: wayIn.time,
        from: wayIn.enteredAt,
        hits: wayIn.landings.map(({ part, side, at, count, height, lands }) => ({
          kind: part,
          side,
          t: at,
          n: count,
          y: height,
          lands,
        })),
        pieces: wayIn.pieceCount,
        cut: wayIn.wasCut,
      },
    state: () => {
      const { pointed, closeUp, open, workout, readiness, pixelRatio } = state;
      const isMoving = camera.slide.isMoving || readiness % 1 > 0 || app.highlight.isChanging;
      return {
        hot: pointed?.part,
        zoom: closeUp?.part,
        open: open?.part,
        side: (open ?? pointed ?? closeUp)?.side,
        dpr: pixelRatio,
        cam: unpackView(camera.slide.now),
        quiet: isMoving || state.age < 3.6 ? 0 : 30,
        lift: workout?.id,
        q: readiness,
        u: pulldown.pull,
        ready: pulldown.isLoaded,
        dot: app.label.dot && studio.toPage(app.label.dot),
      };
    },

    // ---- time, turned by hand
    /** One picture, so many milliseconds after the last one. Whatever the style sheet animates goes along. */
    film: (milliseconds: number) => {
      for (const animation of document.getAnimations()) {
        const end = Number(animation.effect?.getComputedTiming().endTime);
        animation.pause();
        animation.currentTime = Math.min(Number(animation.currentTime ?? 0) + milliseconds, end);
        if (animation.currentTime >= end) {
          animation.finish();
        }
      }
      loop.film(milliseconds);
    },
    /** The lights come up again as they do without the way in. */
    replay: () => {
      state.age = 0;
      loop.forgetTime();
      root.classList.remove('ready');
      void root.offsetWidth;
      setLights(app, lightsAfter(0));
      root.classList.add('ready');
    },
    /** One view with some muscles lit, and nothing moves any more. */
    still: (view: View, lit: Record<string, number>) => {
      loop.stop();
      setLights(app, lightsAfter(9));
      setTimeout(() => {
        studio.show(view);
        figure.choose(lit, 0.85);
        studio.render(1);
        studio.render(1);
      }, 200);
    },
  };
}

const describe = ({ data, end, length, group, isPrepared, delivery, place }: Movement) => ({
  d: data,
  done: end,
  length,
  group,
  able: isPrepared,
  feed: delivery,
  set: place && { group: place.group, k: place.shown, end: place.endsAt(length) },
});

function studioByOldNames({ studio, figure, poses }: App) {
  const { lights } = studio;
  const { uChosen, uLit, uGlow, uTime, uBody, uBuild, uFade } = figure.uniforms;
  return {
    r: studio.renderer,
    cam: studio.camera,
    scene: studio.scene,
    n: figure.count,
    g: figure.geometry,
    u: { uSel: uChosen, uLit, uGlow, uTime, uBody, uBuild, uFade },
    key: lights.key,
    base: lights.full,
    back: studio.backdrop,
    floor: studio.floor,
    film: { uniforms: { uDusk: studio.film.dusk } },
    get kept() {
      return Object.fromEntries(poses.saved);
    },
    get w() {
      return studio.width;
    },
    get h() {
      return studio.height;
    },
    get last() {
      return studio.lastView;
    },
    get shift() {
      return studio.shift;
    },
    at: (point: number) => figure.pointNow(point),
    points: (kind: PartId, side?: Side) => figure.pointsOf(kind, side),
    centre: (kind: PartId, side?: Side) => figure.centreOf(kind, side),
    screen: (point: ArrayLike<number>) => studio.toPage(point),
    view: (view: View) => studio.show(view),
    aim: (view: View) => studio.aim(view),
    render: (seconds?: number) => studio.render(seconds),
    dim: (key: number, left: number, right?: number) => lights.dim(key, left, right),
    select: (lit: Record<string, number>, fade?: number) => figure.choose(lit, fade),
  };
}

interface OldLanding {
  kind: PartId;
  side: Side;
  t: number;
  n: number;
  y: number;
  lands: number[];
}

/** The sound itself, but it also answers to the old names, and what is put in its place is really used. */
function soundByOldNames({ sound }: App) {
  const names: Record<string, string> = {
    on: 'isOn',
    ctx: 'context',
    times: 'lastHeard',
    set: 'turn',
    show: 'showSwitch',
    name: 'nameAppears',
    move: 'cameraMoves',
    lift: 'liftSound',
    fetch: 'fetchSport',
    render: 'record',
  };
  const others: Record<string, unknown> = {
    work: (what: string, lift: string, reps = 0, x = 0.3, level = 1, isLeaving = false) =>
      sound.liftCue({ what, lift, reps, x, level, isLeaving }),
    score: (id: string, own?: SportCue[], ball?: SportCue[]) => sound.roundOf(id, own, ball),
    moment: (note: Parameters<typeof sound.playScored>[0], id: string, x?: number, round?: number) =>
      sound.playScored(note, id, x, round),
    begin: (isLoud: boolean, { hits }: { hits: OldLanding[] }, from: number, headAt: number) => {
      if (isLoud) {
        const landings = hits.map(({ kind, side, t, n, y, lands }): Landing => ({
          part: kind,
          side,
          at: t,
          count: n,
          height: y,
          lands,
        }));
        sound.startWayIn(landings, from, headAt);
      }
    },
  };
  return new Proxy(sound, {
    get(target, name: string) {
      if (name === 'ready') {
        return target.load(); // a check that waits for the sounds also has to ask for them
      }
      const value = others[name] ?? Reflect.get(target, names[name] ?? name, target);
      return typeof value === 'function' ? (value as () => unknown).bind(target) : value;
    },
    set: (target, name: string, value) => Reflect.set(target, names[name] ?? name, value, target),
  });
}

declare global {
  interface Window {
    studio?: ReturnType<typeof makeDebugHandle>;
    /** the page is up, or has said why it is not */
    ready?: boolean;
    failed?: string;
  }
}
