// Tubes, bars and cables: a cross-section that is pulled along a path.
import * as THREE from 'three';
import { goRound, type Recipe, recipe } from './shapes';
import { v, X, Z } from './placing';

/** A cross-section, against the clock: across, up, and which way its surface looks there. */
export type Section = [across: number, up: number, normalAcross: number, normalUp: number][];

/** A square tube with round corners. */
export function squareTube(width: number, height: number, round: number, steps = 5): Section {
  const radius = Math.min(round, width / 2 - 0.001, height / 2 - 0.001);
  const section: Section = [];
  for (const [side, top, quarter] of [
    [1, 1, 0],
    [-1, 1, 1],
    [-1, -1, 2],
    [1, -1, 3],
  ]) {
    for (let i = 0; i <= steps; i++) {
      const angle = ((quarter + i / steps) * Math.PI) / 2;
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      const across = side * (width / 2 - radius) + radius * cos;
      section.push([across, top * (height / 2 - radius) + radius * sin, cos, sin]);
    }
  }
  return section;
}

export const roundTube = (radius: number, sides = 14): Section =>
  goRound(sides, angle => {
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    return [radius * cos, radius * sin, cos, sin];
  });

/** A path with every inner corner bent to a radius, the way a tube is bent. */
export function bend(points: THREE.Vector3[], radius: number | number[], steps = 14): THREE.Vector3[] {
  const path = [points[0].clone()];
  for (let i = 1; i < points.length - 1; i++) {
    const corner = points[i];
    const back = points[i - 1].clone().sub(corner).normalize();
    const onward = points[i + 1].clone().sub(corner).normalize();
    const half = back.angleTo(onward) / 2;
    const r = Array.isArray(radius) ? radius[i - 1] : radius;
    if (half > Math.PI / 2 - 0.001) {
      continue; // straight on
    }
    const away = r / Math.tan(half);
    const middle = corner.clone().addScaledVector(back.clone().add(onward).normalize(), r / Math.sin(half));
    const start = corner.clone().addScaledVector(back, away).sub(middle);
    const end = corner.clone().addScaledVector(onward, away).sub(middle);
    const angle = start.angleTo(end);
    const axis = start.clone().cross(end).normalize();
    for (let k = 0; k <= steps; k++) {
      path.push(middle.clone().add(start.clone().applyAxisAngle(axis, (angle * k) / steps)));
    }
  }
  path.push(points[points.length - 1].clone());
  return path;
}

interface SweepEnds {
  /** how far the rounded cap at each end stands out */
  cap?: number;
  /** it runs back into its own beginning */
  closed?: boolean;
  /** no caps at all */
  open?: boolean;
}
/** Rings in one rounded cap. */
const CAP_RINGS = 3;

/** Pulls a cross-section along a path. `side`: which way its width points. */
export const sweep = recipe(
  'sweep',
  (path: THREE.Vector3[], section: Section, side: THREE.Vector3 = X, ends: SweepEnds = {}) => {
    const { cap = 0.5, closed = false, open = false } = ends;
    const count = path.length;
    const last = count - 1;
    const position: number[] = [];
    const normal: number[] = [];
    const index: number[] = [];
    const rings: number[] = [];
    const along = v();
    const across = v();
    const up = v();

    const lookAlong = (i: number): void => {
      const before = path[closed ? (i + count - 1) % count : Math.max(0, i - 1)];
      const after = path[closed ? (i + 1) % count : Math.min(last, i + 1)];
      along.copy(after).sub(before).normalize();
      across.copy(side).addScaledVector(along, -side.dot(along)).normalize();
      up.copy(along).cross(across);
    };
    const place = v();
    const pushPoint = (i: number, a: number, b: number, forward: number): void => {
      place.copy(path[i]).addScaledVector(across, a).addScaledVector(up, b).addScaledVector(along, forward);
      position.push(place.x, place.y, place.z);
    };
    /** One ring of points. In a cap it is a little smaller, further out, and looks partly along the path. */
    const addRing = (i: number, inset = 0, forward = 0, tilt = 0): void => {
      lookAlong(i);
      rings.push(position.length / 3);
      const cos = Math.cos(tilt);
      const sin = Math.sin(tilt) * Math.sign(forward || 1);
      for (const [a, b, na, nb] of section) {
        pushPoint(i, a - na * inset, b - nb * inset, forward);
        place
          .set(0, 0, 0)
          .addScaledVector(across, na * cos)
          .addScaledVector(up, nb * cos)
          .addScaledVector(along, sin);
        normal.push(place.x, place.y, place.z);
      }
    };
    /** The flat lid on the end of a cap. */
    const addLid = (i: number, inset: number, forward: number): void => {
      lookAlong(i);
      const middle = position.length / 3;
      const sign = Math.sign(forward);
      pushPoint(i, 0, 0, forward);
      for (const [a, b, na, nb] of section) {
        pushPoint(i, a - na * inset, b - nb * inset, forward);
      }
      for (let j = 0; j <= section.length; j++) {
        normal.push(along.x * sign, along.y * sign, along.z * sign);
      }
      for (let j = 0; j < section.length; j++) {
        const a = middle + 1 + j;
        const b = middle + 1 + ((j + 1) % section.length);
        index.push(middle, ...(sign > 0 ? [a, b] : [b, a]));
      }
    };
    const addCapRing = (i: number, step: number, sign: number): void => {
      const angle = ((step / CAP_RINGS) * Math.PI) / 2;
      addRing(i, cap * (1 - Math.cos(angle)), sign * cap * Math.sin(angle), angle);
    };

    const hasCaps = !closed && !open;
    if (hasCaps) {
      addLid(0, cap, -cap);
      for (let step = CAP_RINGS; step > 0; step--) {
        addCapRing(0, step, -1);
      }
    }
    path.forEach((_, i) => addRing(i));
    if (hasCaps) {
      for (let step = 1; step <= CAP_RINGS; step++) {
        addCapRing(last, step, 1);
      }
      addLid(last, cap, cap);
    }
    for (let ring = 0; ring < rings.length - (closed ? 0 : 1); ring++) {
      const next = rings[(ring + 1) % rings.length];
      for (let j = 0; j < section.length; j++) {
        const k = (j + 1) % section.length;
        const [a, b, c, d] = [rings[ring] + j, rings[ring] + k, next + j, next + k];
        index.push(a, b, d, a, d, c);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    geometry.setIndex(index);
    return geometry;
  },
);

/** The width of a round bar may not point along the bar itself. */
export const sideOf = (from: THREE.Vector3, to: THREE.Vector3): THREE.Vector3 =>
  Math.abs(to.x - from.x) > from.distanceTo(to) * 0.7 ? Z : X;

/** A straight round bar. */
export const rod = (from: THREE.Vector3, to: THREE.Vector3, radius: number, sides = 18): Recipe =>
  sweep([from, to], roundTube(radius, sides), sideOf(from, to), { cap: Math.min(0.15, radius / 3) });

/** The bead of a weld where a tube meets a face: a slightly uneven ring round the tube. */
export function weld(
  where: THREE.Vector3,
  direction: THREE.Vector3,
  side: THREE.Vector3,
  [width, height, round]: [number, number, number],
): Recipe {
  const along = direction.clone().normalize();
  const across = side.clone().addScaledVector(along, -side.dot(along)).normalize();
  const up = along.clone().cross(across);
  const section = squareTube(width, height, round, 5);
  const path: THREE.Vector3[] = [];
  section.forEach(([a0, b0], i) => {
    const [a1, b1] = section[(i + 1) % section.length];
    const steps = Math.max(1, Math.round(Math.hypot(a1 - a0, b1 - b0) / 0.7));
    for (let j = 0; j < steps; j++) {
      const t = j / steps;
      const point = where.clone().addScaledVector(across, a0 + (a1 - a0) * t);
      path.push(point.addScaledVector(up, b0 + (b1 - b0) * t));
    }
  });
  path.forEach((point, i) => point.addScaledVector(along, 0.08 * Math.sin(i * 2.1)));
  return sweep(path, roundTube(0.4, 5), along, { closed: true });
}
