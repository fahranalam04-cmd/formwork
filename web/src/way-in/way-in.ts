// The way in. His plates hang apart in the dark; on Enter each muscle flies home and locks, from the feet up. It ends
// exactly where the front page begins.
import type { App } from '../app';
import { packView, unpackView } from '../camera/slide';
import type { View } from '../camera/view';
import { lightsAfter, setLights } from '../light/house-lights';
import { clamp01, ease, mix } from '../maths/numbers';
import { smoothPath } from '../maths/smooth-path';
import { find } from '../ui/dom';
import { NameBehind } from './name-behind';
import { type Landing, putTogether, takeApart } from './pieces';
import { HEAD_LANDS, lightOnTheWay, ringsOnTheWay, WAY_IN_ENDS, WORDS_APPEAR } from './timetable';

/** Seconds from Skip until the head lands. */
const CUT = 0.7;

export class WayIn {
  isRunning = false;
  /** the moment Enter was pressed on the page's clock, or null while he waits */
  enteredAt: number | null = null;
  /** seconds since then, along the timetable */
  time = 0;
  landings: Landing[] = [];
  pieceCount = 0;
  /** it was cut short: at which second of it, and when on the page's clock */
  private cut: { from: number; at: number } | null = null;
  private age = 0;
  private brightness = 0;
  private readonly name: NameBehind;
  /** where he is seen from while he waits, and the camera's way from there to the front page */
  private waiting: View = { at: [0, 93, 0], yaw: 38, pitch: 2, h: 246 };
  private path: (time: number) => number[] = () => [];

  constructor(private readonly app: App) {
    this.name = new NameBehind(app.studio);
  }

  get wasCut(): boolean {
    return this.cut !== null;
  }

  /** Takes him apart and waits for Enter. */
  async start(): Promise<void> {
    const { root, figure, camera, loop } = this.app;
    const { landings, pieceCount } = takeApart(figure);
    this.landings = landings;
    this.pieceCount = pieceCount;
    const style = getComputedStyle(root);
    const read = (name: string): string => style.getPropertyValue(name).trim();
    await this.name.write(['Form', 'work'], {
      font: read('--display').replace(/["']/g, ''),
      weight: read('--name-weight'),
      stretch: read('--name-stretch'),
      tracking: parseFloat(read('--name-track')),
    });
    this.isRunning = true;
    this.planCamera();
    camera.jumpTo(this.waiting);
    setLights(this.app, lightsAfter(0));
    root.classList.add('waiting');
    find(root, '.go').focus({ preventScroll: true, focusVisible: false } as FocusOptions);
    loop.wake();
  }

  /** Far off while he waits, down to the feet, up with the plates, then to the front. It only ever turns one way. */
  planCamera(): void {
    const { state, camera } = this.app;
    const { phone } = state;
    this.waiting = {
      at: [0, phone ? 92 : 93, 0],
      yaw: 38,
      pitch: 2,
      h: 246 * (phone ? 1.72 : 1),
      shift: phone ? [0, 0.09] : [0, 0.078],
    };
    const from = (y: number, yaw: number, pitch: number, h: number): number[] =>
      packView({ at: [0, y, 0], yaw, pitch, h: h * (phone ? 1.62 : 1), shift: [0, phone ? 0.05 : 0] });
    this.path = smoothPath([
      [0, packView(this.waiting)],
      [1.7, from(42, 58, 9, 128)],
      [3.1, from(82, 34, 5, 118)],
      [4.35, from(124, 10, 2, 112)],
      [HEAD_LANDS - 0.12, from(146, -8, 0, 98)],
      [WAY_IN_ENDS, packView(camera.front)],
    ]);
  }

  enter(withSound: boolean): void {
    const { root, sound, loop } = this.app;
    if (!this.isRunning || this.enteredAt !== null) {
      return;
    }
    this.enteredAt = loop.now();
    if (withSound) {
      sound.startWayIn(this.landings, this.enteredAt, HEAD_LANDS);
    }
    root.classList.remove('waiting');
    root.classList.add('building');
    find(root, '.skip').focus({ preventScroll: true, focusVisible: false } as FocusOptions);
    loop.wake();
  }

  /** The rest of the plates land at once, and the camera goes straight to the front. */
  skip(): void {
    const { sound, camera, loop } = this.app;
    if (!this.isRunning || this.enteredAt === null || this.cut || this.time > HEAD_LANDS - 0.8) {
      return;
    }
    this.cut = { from: this.time, at: loop.now() };
    sound.skipWayIn(CUT);
    camera.slide.go(packView(camera.front), 1.5);
  }

  step(seconds: number, now: number): void {
    const { state, studio, figure, motes, root, reducedMotion } = this.app;
    this.time = this.timeAt(now);
    this.age += seconds;
    const { time, age } = this;
    const view = this.moveCamera(seconds);
    figure.uniforms.uBuild.value = time;
    studio.show(view);
    studio.redrawShadows();
    this.light();
    this.name.brightness = ease((age - 0.5) / 1.6);
    this.name.place(this.enteredAt === null ? 0 : clamp01(time / 0.9), state.phone);
    if (!reducedMotion) {
      motes.step(seconds, { rate: 0.6, room: state.roomLight, side: state.phone ? 0 : 1, view });
    }
    if (time >= WORDS_APPEAR && !root.classList.contains('ready')) {
      this.showWords();
    }
    studio.render(reducedMotion ? 1 : now / 1000);
    if (time >= WAY_IN_ENDS || (reducedMotion && this.enteredAt !== null)) {
      this.finish();
    }
  }

  private timeAt(now: number): number {
    if (this.enteredAt === null) {
      return 0;
    }
    if (!this.cut) {
      return (now - this.enteredAt) / 1000;
    }
    const since = (now - this.cut.at) / 1000;
    return since < CUT ? mix(this.cut.from, HEAD_LANDS, ease(since / CUT)) : HEAD_LANDS + since - CUT;
  }

  private moveCamera(seconds: number): View {
    const { state, camera, reducedMotion } = this.app;
    const { slide, sway } = camera;
    if (this.cut) {
      slide.step(seconds);
    } else {
      const next = this.path(this.time);
      slide.speed = next.map((v, i) => (seconds ? (v - slide.now[i]) / seconds : 0));
      slide.now = next;
    }
    const view = unpackView(slide.now);
    const idle = reducedMotion ? 0 : 1 - ease(this.time / 1.2);
    const [mouseX, mouseY] = state.mouse;
    sway.step([(mouseX - 0.4) * 7, (mouseY - 0.5) * 4], reducedMotion ? 0.001 : 0.6, seconds);
    view.yaw += Math.sin(this.age * 0.22) * 5 * idle + sway.now[0];
    view.pitch += Math.sin(this.age * 0.17 + 1) * 1.1 * idle + sway.now[1];
    return view;
  }

  private light(): void {
    const come = this.enteredAt === null ? ease(this.age / 1.6) : 1;
    this.brightness = Math.max(this.brightness, come);
    const all = this.brightness;
    const levels = lightOnTheWay(this.time);
    setLights(this.app, {
      key: levels.key * all,
      rimLeft: levels.rimLeft * all,
      rimRight: levels.rimRight * all,
      environment: levels.environment * all,
      fill: levels.fill * all,
      backdrop: levels.backdrop * all,
      floor: all,
      dust: levels.backdrop * 0.9,
    });
    this.setRings(ringsOnTheWay(this.time));
  }

  private setRings({ reach, wave, surge }: { reach: number; wave: number; surge: number }): void {
    const { uniforms } = this.app.studio.floor.material;
    uniforms.reach.value = reach;
    uniforms.wave.value = wave;
    uniforms.surge.value = surge;
  }

  private showWords(): void {
    const { classList } = this.app.root;
    classList.add('landed', 'ready');
    classList.remove('waiting', 'building');
  }

  private finish(): void {
    const { root, state, figure, studio, camera, pointing, stillMouse, label } = this.app;
    putTogether(figure);
    this.name.remove();
    studio.redrawShadows();
    this.setRings({ reach: 999, wave: -99, surge: 0 });
    this.isRunning = false;
    state.age = 9;
    setLights(this.app, lightsAfter(state.age));
    camera.startAfresh();
    camera.steer();
    this.showWords();
    pointing.readAgain();
    state.pointer = null;
    stillMouse.ignoreUntilMoved();
    if (state.pointed || state.closeUp) {
      pointing.cancelTimer();
      state.pointed = state.closeUp = null;
      label.hide();
    }
    const active = document.activeElement;
    if (!active || active === document.body || active === find(root, '.skip')) {
      find(root, '.hello h1').focus({ preventScroll: true, focusVisible: false } as FocusOptions);
    }
  }
}
