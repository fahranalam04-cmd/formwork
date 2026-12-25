// Where to put the camera so that everything that matters is in the picture, as large as possible, beside the words.
import * as THREE from 'three';
import type { Point } from '../camera/view';
import { radians } from '../maths/numbers';

/** A point that must be seen, or a ball round a point. */
export type MustSee = [x: number, y: number, z: number, radius?: number];

/** A box round somebody who stands at (x, z). */
export const roundHim = (height = 188, x = 0, z = 0, width = 46): MustSee[] => [
  [x - width, 0, z - width],
  [x + width, 0, z - width],
  [x - width, 0, z + width],
  [x + width, 0, z + width],
  [x, height, z],
];

/** The part of the page that is free for the picture: left, right, top, bottom, in parts of the page. */
const FREE = { wide: [0.035, 0.478, 0.075, 0.955], phone: [0.05, 0.95, 0.085, 0.455] };

export interface Picture {
  phone: boolean;
  /** width divided by height */
  aspect: number;
  shift: [x: number, y: number];
  /** the camera's opening, in degrees */
  fov: number;
}

/**
 * How far back to stand follows from what must be seen and from the room there is, on any screen. Think of the four
 * edges of the free part as four planes through the camera: on each side one point is the furthest out, and the camera
 * goes back until all of them are inside.
 */
export function fitView(
  points: MustSee[],
  yaw: number,
  pitch: number,
  { phone, aspect, shift, fov }: Picture,
): { at: Point; h: number } {
  const lens = 2 * Math.tan(radians(fov) / 2);
  const [left, right, top, bottom] = phone ? FREE.phone : FREE.wide;
  const x0 = (left - 0.5 - shift[0]) * aspect * lens;
  const x1 = (right - 0.5 - shift[0]) * aspect * lens;
  const y1 = (0.5 - shift[1] - top) * lens;
  const y0 = (0.5 - shift[1] - bottom) * lens;

  const [a, p] = [radians(yaw), radians(pitch)];
  const forward = new THREE.Vector3(-Math.sin(a) * Math.cos(p), -Math.sin(p), -Math.cos(a) * Math.cos(p));
  const sideways = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
  const upwards = new THREE.Vector3().crossVectors(sideways, forward);

  const seen = points.map(([x, y, z, radius = 0]) => {
    const point = new THREE.Vector3(x, y, z);
    return { x: point.dot(sideways), y: point.dot(upwards), z: point.dot(forward), radius };
  });
  const most = (axis: 'x' | 'y', slope: number): number =>
    Math.max(...seen.map(q => q[axis] + q.radius - slope * q.z));
  const least = (axis: 'x' | 'y', slope: number): number =>
    Math.min(...seen.map(q => q[axis] - q.radius - slope * q.z));
  const [farRight, farLeft] = [most('x', x1), least('x', x0)];
  const [farUp, farDown] = [most('y', y1), least('y', y0)];

  // where the camera stands, in its own directions
  const z = Math.min(-(farRight - farLeft) / (x1 - x0), -(farUp - farDown) / (y1 - y0));
  const x = (farRight + x1 * z + farLeft + x0 * z) / 2;
  const y = (farUp + y1 * z + farDown + y0 * z) / 2;
  // what it looks at: as far away as his middle
  const distance = new THREE.Vector3(0, 95, 0).dot(forward) - z;
  const at = new THREE.Vector3()
    .addScaledVector(sideways, x)
    .addScaledVector(upwards, y)
    .addScaledVector(forward, z + distance);
  return { at: at.toArray(), h: distance * lens };
}
