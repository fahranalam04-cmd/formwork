// What bars and people rest on: the rig, the squat stand, benches and steps.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { GearData } from '../data/types';
import { radians } from '../maths/numbers';
import { bar, mesh } from '../places/solids';
import type { Builder } from './equipment';
import { box, drillHoles } from './gym-paints';

interface RigGear extends GearData {
  /** the height of the bar he hangs from, and how far in front of him it is */
  bar: [y: number, z: number];
  wide?: number;
  deep?: number;
}

/** A rig bolted to the floor: two posts with a bar between them, and two more in front of him to hold it still. */
export const rig: Builder<RigGear> = ({ bar: [y, z], wide = 62, deep = 104 }, paints) => {
  const group = new THREE.Group();
  const height = y + 9;
  for (const side of [-1, 1]) {
    const x = side * wide;
    for (const post of [z, z + deep]) {
      group.add(
        box([7.4, height, 7.4], [x, height / 2, post], paints.frame, 1),
        box([17, 1, 17], [x, 0.5, post], paints.frame, 0.3),
        drillHoles(x, post, 34, height - 16, paints),
      );
      for (const dx of [-6, 6]) {
        for (const dz of [-6, 6]) {
          group.add(bar([x + dx, 0.8, post + dz], [x + dx, 1.8, post + dz], 0.9, paints.steel, 6));
        }
      }
    }
    const gusset = mesh(new RoundedBoxGeometry(1.2, 15, 12, 2, 0.4), paints.black);
    gusset.position.set(side * (wide - 4.3), y - 1, z);
    group.add(
      box([6.4, 7.4, deep - 7.4], [x, height - 5, z + deep / 2], paints.frame, 1),
      box([6.4, 7.4, deep - 7.4], [x, 34, z + deep / 2], paints.frame, 1),
      gusset,
    );
  }
  group.add(
    bar([-wide + 3, y, z], [wide - 3, y, z], 1.6, paints.knurl, 24),
    box([2 * wide - 7.4, 7.4, 6.4], [0, height - 5, z + deep], paints.frame, 1),
  );
  return { group };
};

interface SquatStandGear extends GearData {
  z: number;
  high?: number;
  /** the height he takes the bar from */
  hook: number;
}

export const squatStand: Builder<SquatStandGear> = ({ z, high = 182, hook }, paints) => {
  const group = new THREE.Group();
  const wide = 55;
  for (const side of [-1, 1]) {
    const x = side * wide;
    group.add(
      box([7.4, high, 7.4], [x, high / 2, z], paints.frame, 1),
      box([7.4, 7, 118], [x, 3.5, z + 22], paints.frame, 1),
      drillHoles(x, z, 40, high - 14, paints),
      bar([x, 60, z + 3], [x, 7, z + 58], 2.3, paints.frame, 16),
      box([9.4, 12, 1.2], [x, hook, z - 4.4], paints.black, 0.4),
      box([6.4, 1.8, 9], [x, hook - 5, z - 8.6], paints.black, 0.5),
      box([6.4, 6, 1.6], [x, hook - 2.4, z - 12.6], paints.black, 0.5),
    );
  }
  group.add(
    box([2 * wide - 7.4, 7.4, 6.4], [0, high - 5, z], paints.frame, 1),
    box([2 * wide - 7.4, 7, 7], [0, 3.5, z + 77], paints.frame, 1),
  );
  return { group };
};

interface BenchGear extends GearData {
  /** where the seat and the back rest meet */
  seat: [x: number, y: number, z: number];
  /** how far the back rest is up, in degrees */
  tilt?: number;
  /** the length of the back rest and of the seat */
  back?: number;
  sit?: number;
}

export const bench: Builder<BenchGear> = ({ seat, tilt = 0, back = 84, sit = 34 }, paints) => {
  const group = new THREE.Group();
  const [x, y, z] = seat;
  const angle = radians(tilt);
  const isTilted = tilt !== 0;
  const pad = (length: number, at: number[]): THREE.Mesh => box([28, 6.4, length], at, paints.pad, 2.2);
  const backRest = new THREE.Group();
  backRest.position.set(x, y, z);
  backRest.rotation.x = angle;
  backRest.add(
    pad(back, [0, -3.2, -back / 2 - 0.6]),
    box([9, 4, back * 0.8], [0, -8.2, -back / 2], paints.frame, 1),
  );
  group.add(backRest, pad(sit, [x, y - 3.2, z + sit / 2 + 0.6]));

  const behind = z - Math.cos(angle) * back * 0.82;
  const front = z + sit * 0.72;
  const low = y - 12;
  const spine = [x, isTilted ? 13 : low, (front + behind) / 2];
  group.add(box([9, 6, front - behind], spine, paints.frame, 1));
  for (const [foot, wide, top] of [
    [front, 24, y - 7],
    [behind, 44, isTilted ? 15 : low],
  ]) {
    group.add(
      box([7, top - 4, 7], [x, 4 + (top - 4) / 2, foot], paints.frame, 1),
      box([wide, 5.4, 7], [x, 3.4, foot], paints.frame, 1),
      box([4.4, 3.6, 7.6], [x - wide / 2, 1.9, foot], paints.black, 0.6),
      box([4.4, 3.6, 7.6], [x + wide / 2, 1.9, foot], paints.black, 0.6),
    );
  }
  if (isTilted) {
    // the strut that holds the back rest up
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
    const top = [x, y + sin * back * 0.55 - 7, z - cos * back * 0.55 + 5 * sin];
    group.add(
      bar([x, 13, behind + 14], top, 2.6, paints.steel, 18),
      box([8, y - 16, 8], [x, (y - 10) / 2 + 4, z + 2], paints.frame, 1),
    );
  }
  return { group };
};

interface StepGear extends GearData {
  size: [width: number, height: number, depth: number];
  place: [x: number, y: number, z: number];
}

export const step: Builder<StepGear> = ({ size: [w, h, d], place: [x, , z] }, paints) => {
  const group = new THREE.Group();
  group.add(
    box([w, h - 1.2, d], [x, (h - 1.2) / 2, z], paints.frame, 1.4),
    box([w - 1, 1.6, d - 1], [x, h - 0.8, z], paints.rubber, 0.5),
  );
  return { group };
};

/** A low block to stand on: steel ends, a grooved rubber top, and a rounded edge for the balls of his feet. */
export const calfBlock: Builder<StepGear> = ({ size: [w, h, d], place: [x, , z] }, paints) => {
  const group = new THREE.Group();
  group.add(
    box([w - 3, h - 4.4, d - 5], [0, (h - 1.6) / 2 + 0.4, 0], paints.black, 0.8),
    box([w, 3.2, d], [0, h - 1.75, 0], paints.rubber, 1.3),
  );
  for (let i = 0; i < 6; i++) {
    group.add(box([w - 5, 0.24, 1.1], [0, h - 0.1, -d / 2 + 3 + i * 2.6], paints.rubber, 0.1));
  }
  for (const side of [-1, 1]) {
    group.add(
      box([1.4, h - 3.4, d - 1.5], [side * (w / 2 - 1), (h - 3.4) / 2 + 0.5, 0], paints.frame, 0.4),
      box([0.5, 3, 12], [side * (w / 2 - 0.1), h * 0.5, 0], paints.hole, 0.2),
    );
    for (const end of [-1, 1]) {
      const bolt = end * (d / 2 - 4);
      group.add(
        bar([side * (w / 2 - 0.4), 3.4, bolt], [side * (w / 2 + 0.3), 3.4, bolt], 0.9, paints.steel, 6),
        box([7, 1.6, 7], [side * (w / 2 - 5), 0.8, end * (d / 2 - 5)], paints.black, 0.5),
      );
    }
  }
  group.position.set(x, 0, z);
  return { group };
};

interface FlatBenchGear extends GearData {
  /** the middle of its top */
  place: [x: number, y: number, z: number];
  long?: number;
  wide?: number;
  /** how far in from the ends its feet stand */
  inset?: number;
  /** x lies across him, z points the way he faces */
  along?: 'x' | 'z';
}

export const flatBench: Builder<FlatBenchGear> = (gear, paints) => {
  const { place, long = 112, wide = 28, inset = 15, along } = gear;
  const group = new THREE.Group();
  const [x, y, z] = place;
  const foot = long / 2 - inset;
  const low = y - 7;
  group.add(
    box([long, 6.4, wide], [0, y - 3.2, 0], paints.pad, 2.2),
    box([long - 5, 1.2, wide - 5], [0, y - 6.8, 0], paints.black, 0.4),
    box([2 * foot + 16, 6, 7], [0, low - 3.6, 0], paints.frame, 1),
  );
  for (const side of [-1, 1]) {
    const at = side * foot;
    group.add(
      box([7, low - 11, 7], [at, 5 + (low - 11) / 2, 0], paints.frame, 1),
      box([7.4, 5.4, wide + 20], [at, 3.4, 0], paints.frame, 1),
      box([11, 0.8, 15], [at, low + 0.1, 0], paints.frame, 0.3),
      bar([side * (foot - 2), 7, 0], [side * (foot - 17), low - 5, 0], 1.7, paints.steel, 14),
    );
    for (const end of [-1, 1]) {
      const bolt = mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.8, 6), paints.steel);
      bolt.position.set(at, 6.4, end * 7);
      group.add(box([8, 3.6, 4.4], [at, 1.9, end * (wide / 2 + 8)], paints.black, 0.7), bolt);
    }
  }
  group.position.set(x, 0, z);
  if (along === 'z') {
    group.rotation.y = Math.PI / 2;
  }
  return { group };
};
