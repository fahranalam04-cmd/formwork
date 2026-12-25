// Bolts, knobs, feet and pulleys: the small parts that every machine has.
import * as THREE from 'three';
import type { PartsKit } from './kit';
import { alongX, at, lyingFlat, pointing, standingAt, v, X, Y, Z } from './placing';
import { collar, corners, cutPlate, lathe, outline, puck, roundHole } from './shapes';
import { bend, squareTube, sweep, weld } from './tubes';

/** The main frame tube: 66 x 100 mm, with big corners. */
export const FRAME: [width: number, height: number, round: number] = [6.6, 10, 2.9];

/** A bolt with a six-sided hole in its head, on its washer. */
export function bolt(kit: PartsKit, place: THREE.Matrix4, radius = 0.85): void {
  const r = radius;
  kit.add('metal', puck(r * 1.55, 0.22, 0.07, 18), place);
  const head = [
    [0, 0.2],
    [r, 0.2],
    [r, 0.8],
    [r * 0.86, 0.95],
    [r * 0.5, 0.95],
    [r * 0.5, 0.35],
  ];
  kit.add('chrome', lathe(head, 18), place);
  kit.add('dark', new THREE.CircleGeometry(r * 0.56, 6), place, at(0, 0.42, 0), lyingFlat());
}

/** A bolt that looks away from the middle of the machine. */
export const boltAcross = (kit: PartsKit, x: number, y: number, z: number, radius: number): void =>
  bolt(kit, alongX(x, y, z, Math.sign(x)), radius);

/** The part of a pulley that turns: a grooved rim and a web with holes. `radius`: where the cable runs. */
export function pulleyWheel(kit: PartsKit, radius: number): void {
  const rim = radius + 0.75;
  const half = 1.25;
  const profile = [
    [rim - 2.1, -half],
    [rim - 0.25, -half],
    [rim, -half + 0.2],
    [rim, -half + 0.42],
    [radius + 0.02, -0.3],
    [radius - 0.2, 0],
    [radius + 0.02, 0.3],
    [rim, half - 0.42],
    [rim, half - 0.2],
    [rim - 0.25, half],
    [rim - 2.1, half],
    [rim - 2.3, half - 0.25],
    [rim - 2.3, -half + 0.25],
    [rim - 2.1, -half],
  ];
  kit.add('nylon', lathe(profile, 56), alongX(0, 0, 0));
  const web = new THREE.Shape();
  web.absarc(0, 0, rim - 2.1, 0, Math.PI * 2, false);
  const away = (rim - 0.6) / 2;
  const size = Math.min((rim - 3.6) / 2 - 0.4, away * 0.4);
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 3;
    web.holes.push(roundHole(away * Math.cos(angle), away * Math.sin(angle), size));
  }
  kit.add('nylon', cutPlate(web, 1, 0.12, 12), standingAt(0));
}

export const hub = (kit: PartsKit, y: number, z: number, width = 2.7): PartsKit =>
  kit.add('metal', puck(1.6, width, 0.14, 26), alongX(-width / 2, y, z));

/** The two plates that hold a pulley, with the bolt through its middle. */
export function pulleyCheeks(
  kit: PartsKit,
  shape: THREE.Shape,
  y: number,
  z: number,
  { gap = 1.75, thickness = 0.7 } = {},
): void {
  hub(kit, y, z, gap * 2 - 0.1);
  for (const side of [-1, 1]) {
    kit.add('accent', cutPlate(shape, thickness, 0.16, 10), standingAt(side * (gap + thickness / 2)));
    boltAcross(kit, side * (gap + thickness), y, z, 0.95);
  }
}

export function rubberFoot(kit: PartsKit, x: number, z: number, radius = 3.4): void {
  const r = radius;
  const profile = [
    [0, 0],
    [r, 0],
    [r + 0.2, 0.25],
    [r - 0.1, 1.5],
    [r - 0.5, 1.9],
    [0, 1.9],
  ];
  kit.add('rubber', lathe(profile, 28), at(x, 0, z));
}

/** A fluted knob to turn by hand, on its collar. */
export function knob(kit: PartsKit, place: THREE.Matrix4, radius = 2.3): void {
  const grip = new THREE.Shape();
  const steps = 72;
  for (let i = 0; i < steps; i++) {
    const angle = (i / steps) * Math.PI * 2;
    const r = radius * (1 + 0.05 * Math.cos(angle * 9));
    if (i) {
      grip.lineTo(r * Math.cos(angle), r * Math.sin(angle));
    } else {
      grip.moveTo(r, 0);
    }
  }
  grip.closePath();
  kit.add('metal', lathe(corners('0,0 1.35,0 1.5,.15 1.5,1 .95,1.2 .95,2.4 0,2.4'), 24), place);
  kit.add('touch', cutPlate(grip, 1.9, 0.35, 4), place, at(0, 3, 0), lyingFlat());
  kit.add('metal', puck(radius * 0.5, 0.25, 0.08), place, at(0, 3.9, 0));
}

/** The moulded cap that closes the end of a tube. */
export function endCap(
  kit: PartsKit,
  end: THREE.Vector3,
  direction: THREE.Vector3,
  side: THREE.Vector3,
  [width, height, round]: [number, number, number],
): void {
  const path = [0.1, 1.5].map(out => end.clone().addScaledVector(direction, out));
  const section = squareTube(width + 0.35, height + 0.35, round + 0.15);
  kit.add('accent', sweep(path, section, side, { cap: 0.55 }));
}

/** A tube across the floor on rubber feet, with two struts up to the upright behind it if that is wanted. */
export function crossFoot(kit: PartsKit, z: number, half: number, hasStruts = false): void {
  const tube: [number, number, number] = [9, 6, 2.6];
  kit.add('frame', sweep([v(-half, 5, z), v(half, 5, z)], squareTube(...tube), Z, { cap: 0.2 }));
  for (const side of [-1, 1]) {
    rubberFoot(kit, side * (half - 3.5), z);
    endCap(kit, v(side * half, 5, z), v(side, 0, 0), Z, tube);
    kit.add('frame', weld(v((side * FRAME[0]) / 2, 5, z), X, Z, tube));
    if (hasStruts) {
      const strut = bend([v(side * 2.4, 48, z), v(side * 9.5, 40, z), v(side * (half - 6), 6.6, z)], 14, 9);
      kit.add('frame', sweep(strut, squareTube(5, 4.4, 1.9), Z, { cap: 0.2 }));
    }
  }
}

/** A tube bent out of the frame's steel. */
export function frameTube(
  kit: PartsKit,
  points: THREE.Vector3[],
  { radius = 10 as number | number[], tube = FRAME, side = X, finish = 'frame' as 'frame' | 'metal' } = {},
): void {
  kit.add(finish, sweep(bend(points, radius, 14), squareTube(...tube), side, { cap: 0.4 }));
}

/** The floor tube that joins a machine to its weights. */
export const floorTube = (kit: PartsKit, x: number, z: number, from = z): PartsKit =>
  kit.add('frame', sweep([v(0, 7, from), v(x, 7, z)], squareTube(6.6, 7, 2.6), Y, { cap: 0.3 }));

/** A flanged housing round a shaft that lies along x, with its bolts and the end of the shaft on one side. */
export function bearing(
  kit: PartsKit,
  [x, y, z]: [number, number, number],
  side: number,
  radius = 5.4,
  width = 6.4,
): void {
  const [r, w] = [radius, width];
  const housing = [
    [0, 0],
    [r, 0],
    [r, 0.8],
    [r - 0.9, 1.3],
    [r - 0.9, w - 1.3],
    [r, w - 0.8],
    [r, w],
    [0, w],
  ];
  const lid = [
    [0, 0],
    [r - 1.9, 0],
    [r - 2.1, 0.5],
    [0, 0.5],
  ];
  kit.add('accent', lathe(housing, 40), alongX(x - (side * w) / 2, y, z, side));
  kit.add('metal', lathe(lid, 36), alongX(x + (side * w) / 2, y, z, side));
  kit.add('chrome', puck(1.5, 1, 0.2), alongX(x + side * (w / 2 + 0.3), y, z, side));
  for (let i = 0; i < 4; i++) {
    const angle = ((i + 0.5) * Math.PI) / 2;
    const [up, along] = [Math.cos(angle) * (r - 1), Math.sin(angle) * (r - 1)];
    bolt(kit, alongX(x + (side * w) / 2, y + up, z + along, side), 0.42);
  }
}

/** The wheel a weight cable winds on: a grooved rim and a plate with holes, bolted to the shaft. */
export function cableWheel(kit: PartsKit, x: number, radius: number, hubRadius: number): void {
  const plate = new THREE.Shape();
  plate.absarc(0, 0, radius - 2, 0, 7, false);
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2 + 0.3;
    const away = radius * 0.58;
    plate.holes.push(roundHole(away * Math.cos(angle), away * Math.sin(angle), radius * 0.2));
  }
  kit.add('metal', groovedRim(radius, 2.2, 64), alongX(x, 0, 0));
  kit.add('accent', cutPlate(plate, 1.1, 0.18, 12), standingAt(x));
  kit.add('metal', puck(hubRadius, 3, 0.3, 30), alongX(x - 1.5, 0, 0));
}

export function groovedRim(radius: number, depth: number, sides: number) {
  const r = radius;
  const profile = [
    [r - depth, -1.1],
    [r, -1.1],
    [r, -0.7],
    [r - 0.6, -0.2],
    [r - 0.6, 0.2],
    [r, 0.7],
    [r, 1.1],
    [r - depth, 1.1],
    [r - depth, -1.1],
  ];
  return lathe(profile, sides);
}

/** A rubber sleeve with ribs, for the fingers. It starts at `place` and runs along its y. */
export function gripSleeve(
  kit: PartsKit,
  place: THREE.Matrix4,
  inner: number,
  outer: number,
  length: number,
  hasCollar = true,
): void {
  const [r, R] = [inner, outer];
  const profile = [
    [r, 0],
    [R - 0.12, 0],
    [R, 0.15],
  ];
  const ribs = Math.floor((length - 2) / 0.95);
  for (let i = 0; i < ribs; i++) {
    const y = 1 + i * 0.95;
    profile.push([R, y + 0.6], [R - 0.13, y + 0.7], [R - 0.13, y + 0.85], [R, y + 0.95]);
  }
  profile.push([R, length - 0.2], [R - 0.12, length], [r, length]);
  kit.add('rubber', lathe(profile, 20, 0.7), place);
  if (hasCollar) {
    const ring = [
      [r, -1.1],
      [R + 0.1, -1.1],
      [R + 0.25, -0.95],
      [R + 0.25, -0.1],
      [R + 0.1, 0.05],
      [r, 0.05],
    ];
    kit.add('metal', lathe(ring, 26), place);
  }
}

/** A gripSleeve from one point to another, with a steel cap on its end. */
export function grip(kit: PartsKit, from: THREE.Vector3, to: THREE.Vector3, r = 1.3, R = 1.75): void {
  const direction = to.clone().sub(from);
  gripSleeve(kit, pointing(from, direction), r, R, direction.length());
  const cap = [
    [0, 0],
    [R + 0.25, 0],
    [R + 0.25, 0.8],
    [R - 0.1, 1.4],
    [0, 1.4],
  ];
  kit.add('metal', lathe(cap, 26), pointing(to, direction));
}

/** A round collar on a shaft, with a bolt in its end. */
export function shaftCollar(kit: PartsKit, x: number, side: number, radius: number, height: number): void {
  kit.add('accent', collar(radius, height), alongX(x, 0, 0, side));
}

/** The outline of the plates that hang a pulley under a tube: from `top` down round the wheel at (z, y). */
export const hangingCheeks = (
  [z, y]: [number, number],
  top: number,
  [half, waist, below, round, lowest]: [number, number, number, number, number],
): THREE.Shape =>
  outline(
    [
      [z - half, top],
      [z - waist, y - 1.5, round],
      [z, y - below, lowest],
      [z + waist, y - 1.5, round],
      [z + half, top],
    ],
    2,
  );
