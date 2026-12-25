// Back extension bench and seated calf raise.
import type * as THREE from 'three';
import type { GearData } from '../../data/types';
import { radians } from '../../maths/numbers';
import type { GymPaints } from '../gym-paints';
import { cushion, roller, seat } from '../parts/cushion';
import type { PartsKit } from '../parts/kit';
import { alongX, at, facing, v, X, Y, Z } from '../parts/placing';
import { collar, cutPlate, outline, puck, roundedBox } from '../parts/shapes';
import { bearing, crossFoot, frameTube, grip, knob } from '../parts/small-parts';
import { rod, roundTube, squareTube, sweep, weld } from '../parts/tubes';
import { plate } from '../weights';
import { pipe } from './chair-frame';
import type { LeverGear, SeatedGear } from './leg-machines';

interface BackExtensionGear extends GearData {
  /** the height of his hips, and how far in front they are; how far he leans when he is straight */
  hips: [y: number, z: number];
  lean: number;
  foot: [x: number, y: number, z: number];
  /** how far the plate under his feet is tipped */
  plate: number;
}

/** Everything is measured along his straight body: so far down from his hips, and so far in front of him. */
export function backExtensionFrame(kit: PartsKit, gear: BackExtensionGear): void {
  const [cos, sin] = [Math.cos(radians(gear.lean)), Math.sin(radians(gear.lean))];
  const [y, z] = gear.hips;
  const on = (down: number, forward: number, x = 0): THREE.Vector3 =>
    v(x, y - down * cos - forward * sin, z - down * sin + forward * cos);
  const up = v(0, cos, sin);
  const towardsHim = v(0, sin, -cos);
  const left = v(-1, 0, 0);
  const strut: [number, number, number] = [6.6, 7, 2.6];

  frameTube(kit, [v(0, 6.4, -64), v(0, 6.4, 46)], { radius: 1, tube: [6.6, 8.6, 2.8] });
  crossFoot(kit, -60, 33);
  crossFoot(kit, 44, 33);
  const spine = [on(14, 21), on(74, 21), v(0, 8, on(74, 21).z - 6)];
  frameTube(kit, spine, { radius: 8, tube: [6.6, 8, 2.6] });
  frameTube(kit, [on(30, 22), v(0, 30, 34), v(0, 8, 36)], { radius: 20, tube: strut });
  kit.add('frame', weld(v(0, 10.8, 36), Y, X, strut));
  kit.add('metal', sweep([on(9, 21), on(24, 21)], squareTube(4.6, 6, 1.4), X, { cap: 0.2 }));
  knob(kit, alongX(3.2, on(19, 21).y, on(19, 21).z), 2.3);
  frameTube(kit, [on(17, 18.4, -17), on(17, 18.4, 17)], { radius: 1, tube: [5, 5, 2], side: up });

  const backing = outline(
    [
      [-6, -9],
      [6, -9],
      [6, 9],
      [-6, 9],
    ],
    2,
  );
  for (const side of [-1, 1]) {
    // a pad for each hip, and a handle outside it
    kit.addAt(facing(left, towardsHim, up, on(18, 9.4, side * 10.6)), pad => {
      cushion(pad, { top: 0, z: 0, width: 18, depth: 25, height: 6.6 });
    });
    kit.add('accent', cutPlate(backing, 1.4, 0.3), facing(left, up, towardsHim, on(18, 16.6, side * 10.6)));
    const x = side * 25;
    pipe(kit, [on(17, 18.4, side * 15), on(17, 18.4, x), on(8, 18.4, x), on(8, 7, x)], [4, 4], 1.35);
    grip(kit, on(8, 14.5, x), on(8, 4, x), 1.35, 1.8);
  }
  // rollers behind his ankles
  const ankles = on(70, -11);
  frameTube(kit, [on(70, 19), ankles], { radius: 1, tube: [4.6, 4.6, 1.8] });
  kit.add('chrome', rod(on(70, -11, -21), on(70, -11, 21), 1.2));
  for (const side of [-1, 1]) {
    roller(kit, side, [3, 20], [ankles.y, ankles.z], 5.4);
  }
  addFootPlate(kit, gear);
}

function addFootPlate(kit: PartsKit, { foot: [, y, z], plate: tip }: BackExtensionGear): void {
  const [cos, sin] = [Math.cos(radians(tip)), Math.sin(radians(tip))];
  const under = v(0, y - 9.45 * cos - 5 * sin, z - 9.45 * sin + 5 * cos);
  const tipped = facing(X, v(0, cos, sin), v(0, -sin, cos), under);
  kit.addAt(tipped, board => {
    board.add('accent', roundedBox(42, 1.6, 30, 0.7), at(0, -1.9, 0));
    for (let i = 0; i < 10; i++) {
      for (const side of [-1, 1]) {
        board.add('rubber', roundedBox(18, 1.2, 1.7, 0.35), at(side * 10.4, -0.7, -12.4 + i * 2.75));
      }
    }
  });
  const top = v(0, -2, -4).applyMatrix4(tipped);
  frameTube(kit, [top, v(0, 8, top.z - 1)], { radius: 1, tube: [6, 6, 2.2] });
}

interface CalfRaiseGear extends SeatedGear {
  z: number;
  /** the edge he stands on, and the pivot of the lever in front of him */
  step: [y: number, z: number];
  pivot: [y: number, z: number];
}

export function calfRaiseFrame(kit: PartsKit, gear: CalfRaiseGear): void {
  const [stepY, stepZ] = gear.step;
  const [y, z] = gear.pivot;
  const middle = gear.z + 1;
  const top = gear.seat - 1;
  const post: [number, number, number] = [6.6, 8, 2.6];
  frameTube(kit, [v(0, 7, middle - 20), v(0, 7, z + 2)], { radius: 1, tube: [6.6, 8.6, 2.8] });
  crossFoot(kit, middle - 16, 27);
  crossFoot(kit, z - 2, 27);
  frameTube(kit, [v(0, 9, middle - 2), v(0, top - 8.6, middle - 2)], { radius: 1, tube: post });
  kit.add('frame', weld(v(0, 11.4, middle - 2), Y, X, post));
  kit.add('accent', roundedBox(15, 1.6, 26, 0.7), at(0, top - 7.8, middle));
  seat(kit, { top, z: middle, width: 34, depth: 33, height: 7, dish: 2, lip: 1.5, brim: 1 });
  knob(kit, alongX(3.2, top - 16, middle - 2), 2.2);
  frameTube(kit, [v(0, 8, z), v(0, y, z)], { radius: 1, tube: post });
  kit.add('frame', weld(v(0, 11.4, z), Y, X, post));
  kit.add('accent', roundedBox(7, 9, 9, 1.4), at(0, y, z));
  for (const side of [-1, 1]) {
    bearing(kit, [side * 6.6, y, z], side, 5.2, 5);
    const arm = [v(side * 3, 8, stepZ + 7), v(side * 19, stepY - 3.4, stepZ + 7)];
    kit.add('frame', sweep(arm, squareTube(4, 4, 1.6), Z, { cap: 0.3 }));
  }
  // the step, with a round edge for the balls of his feet
  kit.add('accent', roundedBox(46, 2.4, 18, 1), at(0, stepY - 2.4, stepZ + 5));
  const edge = [v(-22, stepY - 2.3, stepZ - 3.4), v(22, stepY - 2.3, stepZ - 3.4)];
  kit.add('metal', sweep(edge, roundTube(1.9, 20), Z, { cap: 0.5 }));
  for (let i = 0; i < 6; i++) {
    kit.add('rubber', roundedBox(44, 1.3, 1.9, 0.4), at(0, stepY - 0.7, stepZ - 1.6 + i * 2.7));
  }
}

interface CalfLeverGear extends LeverGear {
  /** from its pivot back to the pad on his thighs */
  reach: number;
  hold: [x: number, y: number, z: number];
}

/** The arm runs back from its pivot in front of him to a pad on his thighs, with a green 10 kg plate on each side. */
export function calfRaiseLever(
  kit: PartsKit,
  gear: CalfLeverGear,
  paints: GymPaints,
  loose: THREE.Object3D[],
): void {
  const { reach, hold } = gear;
  const [holdX, holdY, holdZ] = hold;
  frameTube(kit, [v(0, 0, 0), v(0, 11, -14), v(0, 11, -reach - 4)], { radius: 14, tube: [6, 7, 2.4] });
  kit.add('metal', rod(v(-9.6, 0, 0), v(9.6, 0, 0), 1.8));
  kit.addAt(facing(X, v(0, -1, 0), v(0, 0, -1), v(0, 0, -reach)), pad => {
    cushion(pad, { top: 0, z: 0, width: 42, depth: 15, height: 6 });
  });
  kit.add('accent', roundedBox(34, 1.5, 10, 0.6), at(0, 6.9, -reach));
  const z = 33 - reach;
  kit.add('metal', rod(v(-30, 10, z), v(30, 10, z), 2.45));
  for (const side of [-1, 1]) {
    kit.add('accent', puck(4.6, 1.6, 0.3, 36), alongX(side * 18.4, 10, z, side));
    kit.add('accent', collar(3.8, 2.2, 32, 2.4), alongX(side * 24.1, 10, z, side));
    const x = side * holdX;
    pipe(kit, [v(0, 11, holdZ), v(x, 11, holdZ), v(x, holdY + 4.6, holdZ)], 2.4, 1.3);
    grip(kit, v(x, holdY - 7.6, holdZ), v(x, holdY + 4.4, holdZ), 1.3, 1.75);
    const weight = plate(10, paints);
    weight.forEach(part => part.position.set(side * 22, 10, z));
    loose.push(...weight);
  }
}
