// The camera goes along with him a little while he moves. When he leaves a lift and the page of a muscle is behind it,
// the camera holds on to that muscle instead, all the way until he stands.
import type { App } from '../app';
import { Spring } from '../camera/spring';
import type { Point } from '../camera/view';
import type { MuscleId } from '../data/muscles';
import { clamp, mix, smoothest } from '../maths/numbers';
import type { Performance } from './performance';

/** How much of his way the camera goes along, to the sides and up. */
const ALONG = 0.12;
const UPWARDS = 0.3;
/** The middle of a muscle is worked out from about this many of its points. */
const SAMPLE = 90;

interface Anchor {
  part: MuscleId;
  points: number[];
  /** where its middle is while he stands */
  standing: Point;
}

export class CameraCarry {
  private anchor: Anchor | null = null;

  constructor(private readonly app: App) {}

  /** Carries the camera with a muscle, wherever it has gone. Gives how far that is from where it is when he stands. */
  holdOn(part: MuscleId): Point {
    const { figure } = this.app;
    const anchor = this.anchorFor(part);
    const middle: Point = [0, 0, 0];
    for (const i of anchor.points) {
      const point = figure.pointNow(i);
      for (let axis = 0; axis < 3; axis++) {
        middle[axis] += point[axis] / anchor.points.length;
      }
    }
    return middle.map((v, axis) => v - anchor.standing[axis]) as Point;
  }

  private anchorFor(part: MuscleId): Anchor {
    if (this.anchor?.part !== part) {
      const { figure } = this.app;
      const all = figure.pointsOf(part);
      const every = Math.max(1, Math.floor(all.length / SAMPLE));
      const points = all.filter((_, i) => i % every === 0);
      const { standing } = figure.files;
      const middle = [0, 1, 2].map(
        axis => points.reduce((sum, i) => sum + standing[i * 3 + axis], 0) / points.length,
      ) as Point;
      this.anchor = { part, points, standing: middle };
    }
    return this.anchor;
  }

  /** A new take: the camera is with him at once. */
  startWithHim(performance: Performance): void {
    const { data } = performance.movement;
    const [x, , z] = data.hips[data.ready];
    performance.carry = new Spring([x * ALONG, 0, z * ALONG]);
  }

  step(performance: Performance, seconds: number): void {
    const { state, player, reducedMotion } = this.app;
    const { movement, moment, carry } = performance;
    const { data, place } = movement;
    const hips = movement.hipsAt(moment);
    const share = smoothest(state.readiness);
    const goal = [
      hips[0] * ALONG * share,
      (hips[1] - data.hips[data.ready][1]) * UPWARDS * share,
      hips[2] * ALONG * share,
    ];
    carry.step(goal, data.follow ? 0.32 : 0.5, seconds);

    const isWalkingOff = !state.workout && !!data.gym && !reducedMotion;
    const muscle = isWalkingOff && state.open ? state.open.part : null;
    if (muscle !== performance.heldMuscle) {
      performance.heldMuscle = muscle;
      performance.carriedFrom = [...state.carried];
      performance.carriedSince = 0;
      performance.carriedFor = muscle ? clamp(player.secondsToStand(), 0.9, 3) : 1.9;
    }
    performance.carriedSince += seconds;
    const goalNow = muscle ? this.holdOn(muscle) : ([...carry.now] as Point);
    const takes = performance.carriedFor ?? 1;
    if (data.gym && place) {
      // the gym breaks away between the camera and the muscle
      place.clear.value = muscle
        ? this.freeWay(muscle, goalNow) * smoothest(performance.carriedSince / (takes * 0.6))
        : 0;
    }
    const over = smoothest(performance.carriedSince / takes);
    state.carried =
      over < 1 ? (goalNow.map((v, axis) => mix(performance.carriedFrom[axis], v, over)) as Point) : goalNow;
  }

  /** Centimetres from the camera to just in front of a muscle. */
  private freeWay(part: MuscleId, carried: Point): number {
    const { position } = this.app.studio.camera;
    const at = this.anchorFor(part).standing.map((v, axis) => v + carried[axis]);
    return Math.max(0, Math.hypot(position.x - at[0], position.y - at[1], position.z - at[2]) - 34);
  }
}
