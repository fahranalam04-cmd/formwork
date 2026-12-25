import * as THREE from 'three';
import { clamp } from '../../maths/numbers';
import type { PartsKit } from './kit';
import { at, v, X } from './placing';
import type { Recipe } from './shapes';
import { roundTube, sweep } from './tubes';

/** 6.4 mm thick over its nylon coat, and how many sides it is drawn with. */
export const CABLE = 0.32;
export const CABLE_SIDES = 10;

/** Somewhere a cable goes: round a pulley (radius, and which way round), or to an end when there is no radius. */
export interface CableStop {
  y: number;
  z: number;
  radius?: number;
  turn?: 1 | -1;
}

/** The path of a cable round its pulleys, all in the plane x = 0. */
export function routeCable(stops: CableStop[]): THREE.Vector3[] {
  // the straight lines first: each touches the pulley before it and the one after it
  const lines = stops.slice(0, -1).map((from, i) => {
    const to = stops[i + 1];
    const dz = to.z - from.z;
    const dy = to.y - from.y;
    const r0 = (from.turn ?? 0) * (from.radius ?? 0);
    const r1 = (to.turn ?? 0) * (to.radius ?? 0);
    const angle = Math.atan2(dy, dz) - Math.asin(clamp((r1 - r0) / Math.hypot(dz, dy), -1, 1));
    const [nz, ny] = [-Math.sin(angle), Math.cos(angle)];
    return {
      start: { z: from.z - r0 * nz, y: from.y - r0 * ny },
      end: { z: to.z - r1 * nz, y: to.y - r1 * ny },
    };
  });
  const path: THREE.Vector3[] = [];
  stops.forEach(({ y, z, radius, turn = 1 }, i) => {
    if (!radius) {
      path.push(v(0, y, z));
      return;
    }
    const arrives = lines[i - 1].end;
    const leaves = lines[i].start;
    const first = Math.atan2(arrives.y - y, arrives.z - z);
    let angle = Math.atan2(leaves.y - y, leaves.z - z) - first;
    while (angle * turn < -1e-6) {
      angle += turn * Math.PI * 2;
    }
    const steps = Math.max(3, Math.ceil(Math.abs(angle) / 0.11));
    for (let j = 0; j <= steps; j++) {
      const a = first + (angle * j) / steps;
      path.push(v(0, y + radius * Math.sin(a), z + radius * Math.cos(a)));
    }
  });
  return path;
}

export const cable = (stops: CableStop[]): Recipe =>
  sweep(routeCable(stops), roundTube(CABLE, CABLE_SIDES), X, { cap: 0.05 });

/** One centimetre of cable, standing on the floor: stretched to any length by its scale. */
export const addUnitCable = (kit: PartsKit): PartsKit =>
  kit.add('cable', new THREE.CylinderGeometry(CABLE, CABLE, 1, CABLE_SIDES, 1, true), at(0, 0.5, 0));
