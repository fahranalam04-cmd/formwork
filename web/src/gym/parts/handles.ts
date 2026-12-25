// What hangs at the end of a cable. All of them are built round the line through his hands, and give back how far
// above it the cable begins.
import type { PartsKit } from './kit';
import { alongX, at, pointing, v, X, Z } from './placing';
import { corners, cutPlate, goRound, lathe, outline, puck, roundHole } from './shapes';
import { gripSleeve } from './small-parts';
import { bend, rod, roundTube, sweep } from './tubes';

/** A snap hook, a turning eye and the crimped stop of the cable, from y0 upwards. */
function hook(kit: PartsKit, y0: number): number {
  const middle = y0 + 7.6;
  const ring = goRound(36, angle => {
    const t = Math.sin(angle);
    const narrow = 1 + 0.12 * Math.cos(2 * angle);
    return v(0, middle + 4.3 * t, (1.35 + 0.45 * t) * Math.cos(angle) * narrow);
  });
  const eye = goRound(20, angle => v(1.05 * Math.cos(angle), y0 + 12.4 + 1.15 * Math.sin(angle), 0));
  kit.add('chrome', sweep(ring, roundTube(0.42, 10), X, { closed: true }));
  kit.add('metal', puck(0.66, 2.9, 0.15, 16), at(0, middle - 1.2, 1.42));
  kit.add('metal', sweep(eye, roundTube(0.34, 8), Z, { closed: true }));
  kit.add('metal', puck(0.95, 1.5, 0.2), at(0, y0 + 13.3, 0));
  const stop = lathe(corners('0,0 1.25,0 1.6,.3 1.6,1.2 1.05,3.4 .55,4.6 0,4.6'), 26);
  kit.add('rubber', stop, at(0, y0 + 14.7, 0));
  return y0 + 18;
}

export interface BarShape {
  /** each hand's distance from the middle */
  handX: number;
  /** the straight middle part, and where the bar ends */
  flat: number;
  end: number;
  /** how steeply it slopes down outside, in radians */
  slope: number;
  radius: number;
  /** the rubber starts here and is this thick */
  sleeveFrom: number;
  sleeveRadius: number;
  bendRadius: number;
}

/** A pulldown bar: its middle rises above the hands and its ends slope down. */
export function pulldownBar(kit: PartsKit, shape: BarShape): number {
  const { handX, flat, end, slope, radius: r, sleeveFrom, sleeveRadius: R, bendRadius } = shape;
  const steep = Math.tan(slope);
  const rise = (handX - flat) * steep;
  const low = (handX - end) * steep;
  const path = bend([v(-end, low, 0), v(-flat, rise, 0), v(flat, rise, 0), v(end, low, 0)], bendRadius, 10);
  kit.add('chrome', sweep(path, roundTube(r, 22), Z, { cap: 0.3 }));
  for (const side of [-1, 1]) {
    const place = pointing(v(side * sleeveFrom, (handX - sleeveFrom) * steep, 0), v(side, -steep, 0));
    const length = (end - 0.8 - sleeveFrom) / Math.cos(slope);
    gripSleeve(kit, place, r, R, length);
    const cap = [
      [0, length],
      [R + 0.25, length],
      [R + 0.25, length + 0.8],
      [R + 0.15, length + 1.2],
      [R - 0.2, length + 1.5],
      [0, length + 1.5],
    ];
    kit.add('metal', lathe(cap, 26), place);
  }
  addKnurling(kit, r, rise, Math.min(flat - 6, 10));
  const middle = [
    [r, -2.7],
    [r + 0.45, -2.7],
    [r + 0.6, -2.5],
    [r + 0.6, 2.5],
    [r + 0.45, 2.7],
    [r, 2.7],
  ];
  kit.add('metal', lathe(middle, 26), alongX(0, rise, 0));
  const eye = outline(corners('-2.6,0 2.6,0 1.5,4.1,1.4 -1.5,4.1,1.4'), 0.4);
  eye.holes.push(roundHole(0, 2.8, 0.72));
  kit.add('metal', cutPlate(eye, 0.8, 0.14, 8), at(0, rise + r * 0.8, 0));
  return hook(kit, rise + r * 0.8);
}

/** The rough steel on both sides of the middle. */
function addKnurling(kit: PartsKit, radius: number, y: number, length: number): void {
  if (length <= 3) {
    return;
  }
  const profile = [[radius, 0]];
  for (let i = 0; i < length / 0.3; i++) {
    profile.push([radius + 0.07, i * 0.3 + 0.1], [radius + 0.02, i * 0.3 + 0.24]);
  }
  profile.push([radius, length]);
  for (const x of [-4.4 - length, 4.4]) {
    kit.add('metal', lathe(profile, 18, 0.3), alongX(x, y, 0));
  }
}

/** A single handle: a rubber grip that turns in a bent steel D. */
export function stirrup(kit: PartsKit): number {
  const loop = [
    [-6.7, 0],
    [-6.7, 5.5],
    [-1.3, 15.4],
    [1.3, 15.4],
    [6.7, 5.5],
    [6.7, 0],
  ].map(([x, y]) => v(x, y));
  kit.add('chrome', sweep(bend(loop, [4, 1.3, 1.3, 4], 7), roundTube(0.55, 14), Z, { cap: 0.2 }));
  kit.add('chrome', rod(v(-7.6, 0, 0), v(7.6, 0, 0), 0.7));
  gripSleeve(kit, alongX(-5.6, 0, 0), 0.7, 1.65, 11.2, false);
  for (const side of [-1, 1]) {
    kit.add('metal', puck(2.05, 0.7, 0.18, 28), alongX(side * 5.5, 0, 0, side));
    kit.add('metal', puck(1.15, 1.5, 0.2), alongX(side * 6, 0, 0, side));
    kit.add('chrome', puck(0.95, 0.5, 0.15), alongX(side * 7.4, 0, 0, side));
  }
  return hook(kit, 11.6);
}
