// The ball's whole path, worked out once: 240 moments a second, then played back at any time, forwards or backwards.
import type { Point } from '../camera/view';
import { clamp, mix } from '../maths/numbers';

export const GRAVITY = 981;
const STEP = 1 / 240;
/** A ball that comes down slower than this (in centimetres a second) does not bounce any more: it rolls. */
const ROLLS_BELOW = 34;
const HEARD_ABOVE = 60;

/** Something that is heard on the way: when, what, and how loud. */
export type FlightSound = [at: number, what: string, level: number];

export interface Throw {
  from: Point;
  velocity: Point;
  gravity: number;
  drag?: number;
  radius: number;
  /** how much of its speed is left after a bounce: upwards, and along the ground */
  bounce?: number;
  slide?: number;
  /** how fast it stops when it rolls */
  rollingDrag?: number;
  /** seconds that are worked out */
  duration: number;
  /** what it meets on the way (a net, a hoop): may change `at` and `velocity`, and say what is heard */
  meets?: (ball: {
    at: Point;
    velocity: Point;
    time: number;
    step: number;
    hear: (what: string, level?: number) => void;
  }) => void;
}

export class Flight {
  readonly duration: number;
  readonly sounds: FlightSound[] = [];
  /** how many seconds of it are worth watching; set by the place */
  shownFor = 0;
  private readonly places: Float32Array;
  private readonly turns: Float32Array;
  private readonly count: number;

  constructor(given: Throw) {
    const { from, velocity, gravity, drag = 0, radius, duration, meets } = given;
    const { bounce = 0.6, slide = 0.75, rollingDrag = 0.8 } = given;
    this.duration = duration;
    this.count = Math.ceil(duration / STEP) + 1;
    this.places = new Float32Array(this.count * 3);
    this.turns = new Float32Array(this.count);
    const at: Point = [...from];
    const v: Point = [...velocity];
    const slower = Math.exp(-drag * STEP);
    let turned = 0;
    let isRolling = false;
    for (let i = 0; i < this.count; i++) {
      this.places.set(at, i * 3);
      this.turns[i] = turned;
      const time = i * STEP;
      v[0] *= slower;
      v[1] *= slower;
      v[2] *= slower;
      if (!isRolling) {
        v[1] -= gravity * STEP;
      }
      at[0] += v[0] * STEP;
      at[1] += v[1] * STEP;
      at[2] += v[2] * STEP;
      const hear = (what: string, level = 1): void => void this.sounds.push([time, what, level]);
      meets?.({ at, velocity: v, time, step: STEP, hear });
      if (at[1] < radius && !isRolling) {
        at[1] = radius;
        const hit = -v[1];
        if (hit < ROLLS_BELOW) {
          isRolling = true;
          v[1] = 0;
        } else {
          v[1] = hit * bounce;
          v[0] *= slide;
          v[2] *= slide;
        }
        if (hit > HEARD_ABOVE) {
          hear('bounce', clamp(hit / 520, 0.12, 1));
        }
      }
      if (isRolling) {
        const left = Math.exp(-rollingDrag * STEP);
        v[0] *= left;
        v[2] *= left;
      }
      turned += (Math.hypot(v[0], v[2]) / radius) * STEP;
    }
  }

  at(seconds: number): Point {
    const [i, between] = this.find(seconds);
    const { places } = this;
    const axis = (a: number): number => mix(places[i * 3 + a], places[i * 3 + 3 + a], between);
    return [axis(0), axis(1), axis(2)];
  }

  /** How far it has turned by then, in radians. */
  turnAt(seconds: number): number {
    const [i, between] = this.find(seconds);
    return mix(this.turns[i], this.turns[i + 1], between);
  }

  private find(seconds: number): [index: number, between: number] {
    const x = clamp(seconds / STEP, 0, this.count - 1);
    const i = Math.min(this.count - 2, Math.floor(x));
    return [i, x - i];
  }
}

/** The throw that is at `to` after so many seconds. Gravity and drag together, worked out exactly. */
export function throwTo(from: Point, to: Point, seconds: number, gravity: number, drag = 0): Point {
  const way = drag ? (1 - Math.exp(-drag * seconds)) / drag : seconds;
  const fall = drag ? (gravity / drag) * (seconds - way) : 0.5 * gravity * seconds * seconds;
  return [(to[0] - from[0]) / way, (to[1] - from[1] + fall) / way, (to[2] - from[2]) / way];
}
