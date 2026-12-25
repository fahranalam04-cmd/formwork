// Two things for lifts on the floor: something that holds his ankles, and a wall to lean on.
import * as THREE from 'three';
import type { GearData } from '../data/types';
import { gymPaint } from '../places/paint';
import noise from '../places/shaders/noise.glsl?raw';
import { bar, mesh } from '../places/solids';
import { patchMaterial } from '../scene/shader-patches';
import type { Builder } from './equipment';
import { box, turned } from './gym-paints';
import concrete from './shaders/concrete.frag.glsl?raw';

interface AnkleHoldGear extends GearData {
  /** the floor under his ankles */
  place: [x: number, y: number, z: number];
}

/** Two padded rollers over his ankles, on a frame he cannot tip, and a thick mat under his knees. */
export const ankleHold: Builder<AnkleHoldGear> = ({ place: [x, , z] }, paints) => {
  const group = new THREE.Group();
  const wide = 29;
  const axle = 28.4;
  const front = 5;
  for (const side of [-1, 1]) {
    const post = side * wide;
    group.add(
      box([7, 5, 74], [post, 2.7, front + 4], paints.frame, 1),
      box([6, 44, 6], [post, 27, front], paints.frame, 0.9),
      box([1, 13, 13], [side * (wide - 3.4), 11, front], paints.frame, 0.3),
      box([8, 2.2, 8], [post, 49.6, front], paints.black, 0.8),
      bar([side * (wide + 2.6), axle, front], [side * (wide + 7), axle, front], 1, paints.steel, 14),
      bar([side * (wide + 7), axle, front], [side * (wide + 9), axle, front], 2, paints.black, 18),
    );
    for (const end of [-28, 36]) {
      group.add(box([8, 3, 6], [post, 1.6, front + end], paints.black, 0.7));
    }
    for (const dz of [-4, 4]) {
      const at = front + dz;
      group.add(bar([side * (wide - 4.2), 8, at], [side * (wide - 3.2), 8, at], 0.9, paints.steel, 6));
    }
    for (const y of [18, 38, 44]) {
      group.add(bar([post, y, front + 3.02], [post, y, front + 3.12], 1, paints.hole, 14));
    }
    const foam = [
      [1.4, -11.4],
      [4.1, -11.4],
      [4.7, -10.8],
      [4.7, 10.8],
      [4.1, 11.4],
      [1.4, 11.4],
    ];
    const washer = [
      [1.4, -0.5],
      [3.4, -0.5],
      [3.4, 0.5],
      [1.4, 0.5],
    ];
    const roller = mesh(turned(foam), paints.pad);
    roller.position.set(side * 12.2, axle, front);
    const stop = mesh(turned(washer, 32), paints.steel);
    stop.position.set(side * 24.2, axle, front);
    group.add(roller, stop);
  }
  group.add(
    bar([-wide, axle, front], [wide, axle, front], 1.3, paints.steel, 20),
    box([2 * wide, 5, 6], [0, 2.7, -29], paints.frame, 1),
    box([2 * wide - 8, 24, 1.6], [0, 15, -15.4], paints.rubber, 0.6),
    box([2 * wide, 4, 4], [0, 5.4, -18], paints.frame, 0.8),
    // the mat for his knees, between the two rails
    box([49, 5, 34], [0, 3, 39], paints.pad, 2),
    box([49.3, 0.5, 34.3], [0, 3, 39], paints.black, 0.2),
    box([46, 0.9, 31], [0, 0.55, 39], paints.black, 0.4),
  );
  group.position.set(x, 0, z);
  return { group };
};

interface PillarGear extends GearData {
  /** the middle of its front face */
  place: [x: number, y: number, z: number];
  wide?: number;
  high?: number;
}

/**
 * One of the square concrete pillars that carry the roof: cast in four parts, with the holes of its formwork, a black
 * board round its foot and rubber guards on its corners.
 */
export const pillar: Builder<PillarGear> = ({ place: [x, , z], wide: W = 72, high = 500 }, paints) => {
  const group = new THREE.Group();
  const parts = 4;
  const height = high / parts;
  const skin = gymPaint(paints.place, '#272b31', 0.9, 0.02);
  patchMaterial(skin, 'concrete', { fragment: `//! after <common>\n${noise}\n${concrete}` });
  for (let i = 0; i < parts; i++) {
    const middle = height * (i + 0.5);
    group.add(box([W, height - 0.9, W], [0, middle, -W / 2], skin, 1.6));
    for (const side of [-1, 1]) {
      for (const y of [middle - height * 0.27, middle + height * 0.27]) {
        const [inside, outside] = [side * (W / 2 - 0.5), side * (W / 2 + 0.06)];
        group.add(bar([side * W * 0.29, y, -0.5], [side * W * 0.29, y, 0.06], 1.7, paints.hole, 20));
        for (const back of [-W / 2 + W * 0.29, -W / 2 - W * 0.29]) {
          group.add(bar([inside, y, back], [outside, y, back], 1.7, paints.hole, 20));
        }
      }
    }
  }
  group.add(
    box([W - 2.4, high, W - 2.4], [0, high / 2, -W / 2], paints.black, 0.4),
    box([W + 1.6, 9, W + 1.6], [0, 4.6, -W / 2 - 0.3], paints.black, 0.6),
  );
  for (const side of [-1, 1]) {
    for (const back of [-2.3, -W + 1.9]) {
      group.add(box([5, 112, 5], [side * (W / 2 - 1.9), 66, back], paints.rubber, 1.6));
    }
  }
  group.position.set(x, 0, z);
  return { group };
};
