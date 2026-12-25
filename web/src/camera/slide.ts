import type { Point, View } from './view';

/** A view as eight plain numbers, so the camera can move all of them in the same way. */
export type ViewNumbers = number[];
export const YAW = 3;
const CLOSENESS = 5;

// Closeness is kept as a logarithm: going from 200 cm to 100 cm then looks as fast as from 100 cm to 50 cm.
export const packView = (view: View): ViewNumbers => {
  const [shiftX, shiftY] = view.shift ?? [0, 0];
  return [...view.at, view.yaw, view.pitch ?? 0, Math.log(view.h) * 40, shiftX * 100, shiftY * 100];
};

export const closenessOf = (numbers: ViewNumbers): number => Math.exp(numbers[CLOSENESS] / 40);

export const unpackView = (numbers: ViewNumbers): Required<Omit<View, 'light'>> => ({
  at: numbers.slice(0, 3) as Point,
  yaw: numbers[YAW],
  pitch: numbers[4],
  h: closenessOf(numbers),
  shift: [numbers[6] / 100, numbers[7] / 100],
});

/** For one number: the six factors of start + a·s + b·s² + ... + e·s⁵, with s going from 0 to 1. */
type Curve = [number, number, number, number, number, number];

/**
 * The camera's own moves: from wherever it is, at whatever speed it has, to rest at the next place, with no kink
 * on the way. Every number follows a curve of the fifth degree, because that is the simplest one that can match a
 * position, a speed and an acceleration at both ends.
 */
export class Slide {
  now: ViewNumbers;
  speed: number[];
  private push: number[];
  private to: ViewNumbers = [];
  private curves: Curve[] | null = null;
  private time = 1;
  private duration = 1;
  private easeOut = 0;

  constructor(start: ViewNumbers) {
    this.now = [...start];
    this.speed = start.map(() => 0);
    this.push = start.map(() => 0);
  }

  get isMoving(): boolean {
    return this.curves !== null;
  }

  /** How far along the move is, 0 to 1. */
  get progress(): number {
    return this.time / this.duration;
  }

  /** Starts a move. `easeOut` makes it stand back a little half way, for a long way at close range. */
  go(to: ViewNumbers, seconds: number, easeOut = 0): void {
    this.to = [...to];
    this.duration = seconds;
    this.time = 0;
    this.easeOut = easeOut;
    this.curves = to.map((end, i) => {
      const distance = end - this.now[i];
      const speed = this.speed[i] * seconds;
      const push = this.push[i] * seconds * seconds * 0.5;
      return [
        this.now[i],
        speed,
        push / 2,
        10 * distance - 6 * speed - 1.5 * push,
        -15 * distance + 8 * speed + 1.5 * push,
        6 * distance - 3 * speed - 0.5 * push,
      ];
    });
  }

  /** Moves on, and says how fast the quickest number is going (0: it has arrived). */
  step(seconds: number): number {
    if (!this.curves) {
      return 0;
    }
    this.time += seconds;
    const s = this.time / this.duration;
    if (s >= 1) {
      this.jump(this.to);
      return 0;
    }
    let fastest = 0;
    this.curves.forEach(([start, a, b, c, d, e], i) => {
      this.now[i] = start + s * (a + s * (b + s * (c + s * (d + s * e))));
      this.speed[i] = (a + s * (2 * b + s * (3 * c + s * (4 * d + s * 5 * e)))) / this.duration;
      this.push[i] = (2 * b + s * (6 * c + s * (12 * d + s * 20 * e))) / this.duration ** 2;
      fastest = Math.max(fastest, Math.abs(this.speed[i]));
    });
    this.now[CLOSENESS] += this.easeOut * 16 * s * s * (1 - s) ** 2;
    this.speed[CLOSENESS] += (this.easeOut * 32 * s * (1 - s) * (1 - 2 * s)) / this.duration;
    return Math.max(fastest, 0.7);
  }

  /** Straight there, without a move. */
  jump(to: ViewNumbers): void {
    this.now = [...to];
    this.speed.fill(0);
    this.push.fill(0);
    this.curves = null;
  }
}
