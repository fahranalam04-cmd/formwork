// Plays the lat pulldown: he sits down while the machine arrives as light, pulls the bar down and lets it up again,
// and stands back up.
import * as THREE from 'three';
import type { App } from '../app';
import { Spring } from '../camera/spring';
import type { Point } from '../camera/view';
import { downloadJson } from '../data/download';
import type { PoseDelivery } from '../figure/pose-store';
import type { CableRig } from '../gym/cable-rig';
import { latPulldown } from '../gym/lat-pulldown';
import { Gather } from '../light/gather';
import { approach, clamp01, mix, smoothest } from '../maths/numbers';
import { inTurns } from '../places/in-turns';
import { LOOK } from '../scene/look';
import type { Workout } from '../state';
import {
  GRIP_NAMES,
  INTO_PULLDOWN,
  OUT_OF_PULLDOWN,
  PULL_ROUND,
  pullAt,
  type PullPhase,
  PULLDOWN,
  PULLDOWN_POSES,
  PULLING,
  PULLING_SHADES,
  SEAT,
  SITTING,
  SITTING_SHADES,
  timeOnStrip,
} from './pulldown-times';

/** Seconds he sits before the first pull. */
const SETTLE = 0.25;
/** The pull that shows the muscle best, for somebody who wants nothing to move. */
const STILL_PULL = 0.55;
/** Milliseconds */
const PAUSE_AFTER_FAILURE = 8000;
/** Pixels to centimetres for the points of light: twice the slope of the camera's lens. */
const LENS = 0.3527;

/** The middle between his two hands: height, and how far forward. */
export type Grip = [y: number, z: number];
type SavedGrips = Record<string, Record<'L' | 'R', number[]>>;

export async function fetchGrips(): Promise<Grip[]> {
  const saved = await downloadJson<SavedGrips>('data/figure/poses.json');
  return GRIP_NAMES.map(name => {
    const { L, R } = saved[name];
    return [(L[1] + R[1]) / 2, (L[2] + R[2]) / 2];
  });
}

export class Pulldown {
  /** how far down the bar is, 0 to 1 */
  pull = 0;
  /** above 0: the light is going down on him */
  fall = 0;
  /** the machine has been built, and the graphics chip has it */
  isPrepared = false;
  /** null until it has been built: the front page does not wait for it */
  machine: Gather | null = null;

  private rig: CableRig | null = null;
  private building: Promise<void> | null = null;
  private delivery: PoseDelivery | null = null;
  private failedAt = -Infinity;
  /** seconds since he sat down */
  private clock = 0;
  /** how fast he sits down (above 0) or stands up */
  private pace = 0;
  private pullSpeed = 0;
  /** he lets go half way: the bar goes back up by itself */
  private lettingGo: Spring | null = null;
  private isCarrying = false;

  // ---- of this visit to the machine
  private hasGrip = false;
  private phase: PullPhase | null = null;
  private reps = -1;

  constructor(
    private readonly app: App,
    private readonly grips: Grip[],
  ) {}

  // ---- loading

  /** Builds the machine a little at a time, so the picture never stops for it. */
  private async build(): Promise<void> {
    const { studio, hall, loop } = this.app;
    const rig = (this.rig = await inTurns(latPulldown));
    finishMachine(rig.group);
    this.moveHand(0);
    const machine = (this.machine = await inTurns(() => new Gather(rig.group)));
    rig.group.position.z = machine.light.position.z = SEAT;
    studio.scene.add(rig.group, machine.light);
    await Promise.all([hall.build(), studio.prepare(rig.group, machine.light)]);
    this.isPrepared = true;
    loop.wake();
  }

  /** The same before anybody has asked for it, so a lost connection is given a few seconds. */
  fetchAhead(): void {
    if (performance.now() - this.failedAt > PAUSE_AFTER_FAILURE) {
      this.fetch();
    }
  }

  fetch(): void {
    this.building ??= this.build();
    if (this.delivery) {
      return;
    }
    this.delivery = this.app.poses.fetch(PULLDOWN_POSES);
    this.delivery.wait.catch((error: Error) => {
      this.delivery = null;
      this.failedAt = performance.now();
      this.app.workoutPage.didNotLoad(PULLDOWN, error);
    });
  }

  get hasBegunLoading(): boolean {
    return this.delivery !== null;
  }
  get isLoaded(): boolean {
    return this.isPrepared && !!this.delivery?.done();
  }
  /** Hands one more pose to the graphics chip. True if there was one. */
  loadOne(): boolean {
    return this.delivery?.handOverOne() ?? false;
  }

  // ---- playing

  restart(): void {
    this.clock = 0;
    this.hasGrip = false;
    this.phase = null;
    this.reps = -1;
  }

  /** Moves him on. True while something moves. */
  step(seconds: number): boolean {
    const { state, reducedMotion } = this.app;
    const workout = state.workout?.isPulldown ? state.workout : null;
    if (workout ? !this.isLoaded : !state.readiness) {
      return false;
    }
    const before = this.pull;
    let goal = -1 / OUT_OF_PULLDOWN;
    if (workout) {
      goal = 1 / INTO_PULLDOWN;
    } else if (this.pull > 0.004) {
      goal = 0; // first the bar goes back up
    }
    // turning back half way slows him down first, then takes him the other way
    this.pace = mix(this.pace, goal, approach(seconds, 9));
    if (workout) {
      this.train(workout, seconds);
    } else if (this.pull > 0.004) {
      this.letGo(seconds);
    } else {
      this.pull = 0;
      state.readiness = reducedMotion ? 0 : clamp01(state.readiness + seconds * this.pace);
    }
    this.pull = clamp01(this.pull);
    state.effort = mix(state.effort, this.pull, approach(seconds, 7));
    if (workout) {
      const change = this.pull - before;
      this.pullSpeed = seconds ? change / seconds : 0;
      workout.flowRate = flowRate(state.readiness, change);
    }
    this.show();
    return true;
  }

  private train(workout: Workout, seconds: number): void {
    const { state, sound, workoutPage, reducedMotion } = this.app;
    this.lettingGo = null;
    if (!workout.hasBegun) {
      workout.hasBegun = true;
      workoutPage.say('');
      if (state.readiness < 0.3 && !reducedMotion) {
        sound.liftSound('arrive');
      }
    }
    state.readiness = reducedMotion ? 1 : clamp01(state.readiness + seconds * this.pace);
    if (state.readiness > 0.93 && !this.hasGrip) {
      this.hasGrip = true;
      sound.liftSound('grip');
    }
    if (state.readiness < 1) {
      return;
    }
    this.clock += seconds * workout.speed;
    if (workout.seek !== null) {
      const goal = SETTLE + timeOnStrip(workout.seek, this.clock - SETTLE);
      this.clock = mix(this.clock, goal, approach(seconds, 18));
    }
    if (reducedMotion) {
      this.pull = STILL_PULL;
      workoutPage.markStep(1);
    } else if (this.clock > SETTLE) {
      this.pullBar(workout);
    }
  }

  private pullBar(workout: Workout): void {
    const { sound, strip, workoutPage } = this.app;
    const { phase, pull, along } = pullAt((this.clock - SETTLE) % PULL_ROUND);
    if (phase !== this.phase) {
      this.phase = phase;
      if (phase === 'pull') {
        this.reps++;
      }
      if (phase !== 'hold' && workout.seek === null) {
        sound.liftSound(phase, this.reps);
      }
    }
    this.pull = pull;
    const isGoingUp = phase === 'return' || phase === 'down';
    workoutPage.markStep(isGoingUp ? 2 : 1);
    strip.movePulldownTo(along, isGoingUp ? 2 : phase === 'hold' ? 1 : 0);
  }

  private letGo(seconds: number): void {
    if (!this.lettingGo) {
      this.lettingGo = new Spring([this.pull]);
      this.lettingGo.speed[0] = this.pullSpeed;
    }
    this.lettingGo.step([0], 0.34, seconds);
    this.pull = Math.max(0, this.lettingGo.now[0]);
  }

  // ---- everything goes where it belongs

  private show(): void {
    const { state, figure, poses, carry, studio } = this.app;
    const { readiness } = state;
    const seated = smoothest((readiness - 0.03) / 0.77);
    if (readiness === 0) {
      figure.stand();
      this.isCarrying = false;
      state.carried = [0, 0, 0];
    } else {
      if (seated < 1) {
        figure.pose(poses.saved, SITTING, SITTING_SHADES, seated, SEAT);
      } else {
        figure.pose(poses.saved, PULLING, PULLING_SHADES, this.pull, SEAT);
      }
      if (seated < 1 || !this.isCarrying) {
        this.isCarrying = true;
        state.carried = carry.holdOn('lats');
      }
    }
    this.machine?.set(
      clamp01((readiness - 0.16) / 0.7),
      smoothest((readiness - 0.36) / 0.64),
      this.pixelsPerCentimetre,
    );
    this.moveHand(this.pull);
    studio.lights.rig.position.z = studio.floor.position.z = SEAT * seated;
    figure.uniforms.uGlow.value = LOOK.glow + 0.07 * seated;
  }

  private get pixelsPerCentimetre(): number {
    const { height, renderer } = this.app.studio;
    return (height * renderer.getPixelRatio()) / LENS;
  }

  private moveHand(pull: number): void {
    const at = pull * 10;
    const i = Math.min(9, Math.floor(at));
    const [y, z] = ([0, 1] as const).map(axis => mix(this.grips[i][axis], this.grips[i + 1][axis], at - i));
    this.rig?.setHand({ x: 0, y, z });
  }

  /** The camera leans in a little on the muscle as it works. */
  leanIn(view: { at: Point; h: number }): void {
    const { effort } = this.app.state;
    if (effort > 0.001) {
      const chest = [0, 98, SEAT - 14];
      view.h *= 1 - 0.055 * effort;
      view.at = view.at.map((v, axis) => mix(v, chest[axis], effort * 0.1)) as Point;
    }
  }

  /** In the dark: the machine is gone and he stands. */
  clear(): void {
    const { state, figure, studio } = this.app;
    this.pull = this.pace = this.fall = 0;
    this.lettingGo = null;
    this.isCarrying = false;
    this.machine?.set(0, 0, this.pixelsPerCentimetre);
    studio.lights.rig.position.z = studio.floor.position.z = 0;
    figure.stand();
    state.effort = 0;
    state.carried = [0, 0, 0];
    state.readiness = 0;
  }
}

/** Light runs along the muscle with the pull, and slowly backwards while the bar goes up. */
function flowRate(readiness: number, change: number): number {
  if (readiness < 1) {
    return 0.9;
  }
  if (Math.abs(change) < 1e-5) {
    return 0.35;
  }
  return change > 0 ? 2.1 : -0.55;
}

/** Every part throws a shadow, and polished steel is dulled: nothing on the machine may outshine him. */
function finishMachine(machine: THREE.Group): void {
  machine.traverse(part => {
    if (!(part instanceof THREE.Mesh)) {
      return;
    }
    part.castShadow = part.receiveShadow = true;
    part.frustumCulled = false;
    const { material } = part;
    if (material instanceof THREE.MeshStandardMaterial) {
      const isPolished = material.metalness > 0.8 && material.roughness < 0.45;
      material.envMapIntensity = isPolished ? 0.6 : 1.15;
      if (isPolished) {
        material.roughness = 0.46;
      }
    }
  });
}
