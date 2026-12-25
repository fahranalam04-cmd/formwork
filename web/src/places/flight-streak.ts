import type { Point } from '../camera/view';
import { clamp01, ease, mix } from '../maths/numbers';
import { type CordPlace, Cords } from './cords';
import type { Flight } from './flight';

const distance = (a: Point, b: Point): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/**
 * How bright a long trail is: nothing where the ball was struck, so it never looks like a pole standing at his feet,
 * then a clear line further out; and always a short streak right behind the ball.
 */
function longTrail(fromStart: number, along: number): number {
  const out = ease(fromStart);
  return (0.2 + 0.5 * along) * out + (1 - out) * 0.5 * along ** 5;
}

/** The line of light the ball draws behind it. */
export class FlightStreak {
  readonly mesh: Cords['mesh'];
  private readonly cords: Cords;

  constructor(
    private readonly flight: Flight,
    /** in seconds */
    private readonly length: number,
    ballRadius: number,
    place: CordPlace,
  ) {
    const pieces = length > 1 ? 120 : 30;
    this.cords = new Cords(pieces, ballRadius * 0.55, place, {
      tint: [0.78, 0.88, 1],
      glow: 1.3,
      isLight: true,
    });
    this.mesh = this.cords.mesh;
    this.mesh.visible = false;
    this.mesh.renderOrder = 9;
  }

  draw(sinceHit: number): void {
    const { cords, flight, length } = this;
    this.mesh.visible = sinceHit > 0 && sinceHit < flight.duration;
    if (!this.mesh.visible) {
      return;
    }
    const start = Math.max(0, sinceHit - length);
    const pieceSeconds = Math.max(1e-4, (sinceHit - start) / cords.count);
    const origin = flight.at(0);
    let before = flight.at(start);
    for (let i = 0; i < cords.count; i++) {
      const along = (i + 1) / cords.count;
      const now = flight.at(mix(start, sinceHit, along));
      const speed = distance(now, before) / pieceSeconds;
      const strength =
        length > 1
          ? longTrail(distance(now, origin) / 2600, along)
          : 0.55 * along * along * clamp01((speed - 180) / 900);
      cords.set(i, before, now, strength);
      before = now;
    }
    cords.update();
  }
}
