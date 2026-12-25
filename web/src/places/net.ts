import type { Point } from '../camera/view';
import { clamp } from '../maths/numbers';
import { type CordLook, type CordPlace, Cords } from './cords';

/** Seconds after the last touch until a net is still again, and is not worked out any more. */
const SWING = 6;
const STILL = 9;

/**
 * Moves a point of the net that the ball touches. `at` is where its x stands in `points`; `between` is how far the
 * ball is from its last place to this one. True if it did touch.
 */
export type Push = (points: Float32Array, at: number, between: number) => boolean;

/**
 * A net that gives: points held together by cords. Each point always wants back to where it hangs, and a cord never
 * gets longer than it is.
 */
export class Net {
  readonly mesh: Cords['mesh'];
  /** says how the ball pushes the net on its way from `before` to `now`; set by the place it hangs in */
  pushedBy: ((now: Point, before: Point) => Push) | null = null;
  private stillFor = STILL;
  private readonly home: Float32Array;
  private readonly now: Float32Array;
  private readonly before: Float32Array;
  private readonly lengths: number[];
  private readonly cords: Cords;

  constructor(
    points: number[][],
    private readonly links: [number, number][],
    private readonly isFixed: boolean[],
    radius: number,
    place: CordPlace,
    look: CordLook,
  ) {
    this.home = new Float32Array(points.flat());
    this.now = this.home.slice();
    this.before = this.home.slice();
    this.lengths = links.map(([i, j]) => Math.hypot(...points[i].map((v, axis) => v - points[j][axis])));
    this.cords = new Cords(links.length, radius, place, look);
    this.mesh = this.cords.mesh;
    this.draw();
  }

  get isSwinging(): boolean {
    return this.stillFor < SWING;
  }

  reset(): void {
    if (this.stillFor > STILL - 1) {
      return;
    }
    this.now.set(this.home);
    this.before.set(this.home);
    this.stillFor = STILL;
    this.draw();
  }

  /** Small steps, at most 1/240 second each, so a fast ball cannot jump through it. */
  step(seconds: number, push: Push | null): void {
    const steps = clamp(Math.round(seconds * 240), 1, 8);
    let isTouched = false;
    for (let s = 0; s < steps; s++) {
      this.swing(seconds / steps);
      for (let i = 0; push && i < this.isFixed.length; i++) {
        if (!this.isFixed[i] && push(this.now, i * 3, (s + 1) / steps)) {
          isTouched = true;
        }
      }
      for (let pass = 0; pass < 5; pass++) {
        this.links.forEach((link, i) => this.tighten(link, this.lengths[i]));
      }
    }
    this.stillFor = isTouched ? 0 : this.stillFor + seconds;
    if (this.isSwinging) {
      this.draw();
    }
  }

  /** Every point goes on the way it was going, a little slower, and is drawn back to its place. */
  private swing(seconds: number): void {
    const { now, before, home } = this;
    for (let j = 0; j < now.length; j++) {
      if (this.isFixed[Math.floor(j / 3)]) {
        continue;
      }
      const way = (now[j] - before[j]) * 0.982;
      before[j] = now[j];
      now[j] += way + (home[j] - now[j]) * 26 * seconds * seconds * 9;
    }
  }

  /** A cord pulls, it never pushes. */
  private tighten([i, j]: [number, number], length: number): void {
    const { now, isFixed } = this;
    const [a, b] = [i * 3, j * 3];
    const dx = now[b] - now[a];
    const dy = now[b + 1] - now[a + 1];
    const dz = now[b + 2] - now[a + 2];
    const distance = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    if (distance <= length) {
      return;
    }
    const over = (distance - length) / distance;
    const shareA = isFixed[i] ? 0 : isFixed[j] ? 1 : 0.5;
    const shareB = isFixed[j] ? 0 : isFixed[i] ? 1 : 0.5;
    now[a] += dx * over * shareA;
    now[a + 1] += dy * over * shareA;
    now[a + 2] += dz * over * shareA;
    now[b] -= dx * over * shareB;
    now[b + 1] -= dy * over * shareB;
    now[b + 2] -= dz * over * shareB;
  }

  private draw(): void {
    const { from, to } = this.cords;
    this.links.forEach(([i, j], n) => {
      from.array.set(this.now.subarray(i * 3, i * 3 + 3), n * 3);
      to.array.set(this.now.subarray(j * 3, j * 3 + 3), n * 3);
    });
    this.cords.update();
  }
}
