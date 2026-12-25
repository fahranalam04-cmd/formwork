// Shoulder press and seated cable row.
import * as THREE from 'three';
import type { GearData, Placed } from '../../data/types';
import { radians } from '../../maths/numbers';
import { putWhereSaved } from '../../places/worn';
import type { Builder } from '../equipment';
import { castShadows } from '../gym-paints';
import { addUnitCable, CABLE } from '../parts/cables';
import { seat } from '../parts/cushion';
import type { PartsKit } from '../parts/kit';
import { alongX, at, facing, pointing, v, X, Y, Z } from '../parts/placing';
import { collar, corners, goRound, lathe, outline, puck, roundedBox } from '../parts/shapes';
import {
  bearing,
  bolt,
  crossFoot,
  endCap,
  frameTube,
  grip,
  gripSleeve,
  groovedRim,
  pulleyCheeks,
  pulleyWheel,
} from '../parts/small-parts';
import { rod, roundTube, squareTube, sweep, weld } from '../parts/tubes';
import { buildChair, pipe } from './chair-frame';
import type { LeverGear, SeatedGear } from './leg-machines';

interface ShoulderPressGear extends SeatedGear {
  back: number;
  /** the middle of the bearing behind each shoulder, and how far it leans out, in degrees */
  axle: [x: number, y: number, z: number];
  lean: number;
}

/** A seat with its back to the weights, and a yoke across them that carries one bearing behind each shoulder. */
export function shoulderPressFrame(kit: PartsKit, gear: ShoulderPressGear): void {
  const [x, y, z] = gear.axle;
  const yoke = z - 9.5;
  buildChair(kit, {
    sitsAt: gear.sits,
    top: gear.seat - 1,
    lean: gear.back,
    from: -56,
    to: -16,
    restLength: 66,
    behind: 11,
    back: z,
    hasBackFoot: false,
    dish: 1.5,
    lip: -3,
  });
  frameTube(kit, [v(-x - 1, y, yoke), v(x + 1, y, yoke)], { radius: 1, tube: [6.6, 7, 2.6], side: Y });
  kit.add('accent', roundedBox(15, 13, 5, 1.4, 3), at(0, y, yoke + 1.4));
  for (const dx of [-5, 5]) {
    for (const dy of [-4.6, 4.6]) {
      bolt(kit, pointing(v(dx, y + dy, yoke + 3.8), Z), 0.7);
    }
  }
  for (const side of [-1, 1]) {
    const angle = radians(side * gear.lean);
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    kit.addAt(facing(v(cos, sin, 0), v(-sin, cos, 0), Z, v(side * x, y, z)), leaning => {
      bearing(leaning, [-side * 5.4, 0, 0], side, 5.2, 7);
      leaning.add('accent', roundedBox(5.4, 7, 9, 1), at(-side * 5.4, 0, -6));
    });
    const down = side * (x - 14.5);
    kit.add('cable', rod(v(down, y - 3, z - 6.7), v(down, 9, z - 6.7), CABLE));
  }
  kit.add('accent', roundedBox(44, 4.4, 7, 1.2), at(0, 8, z - 6.7));
}

interface PressLeverGear extends LeverGear {
  /** from its bearing forward to the grip */
  reach: number;
}

/** Out from its bearing, forward past the outside of his elbow, and a grip that points in at the end. */
export function shoulderPressLever(kit: PartsKit, { reach, side }: PressLeverGear): void {
  const out = side * 21;
  kit.add('metal', rod(v(-side * 18, 0, 0), v(side * 4, 0, 0), 2));
  kit.add('metal', groovedRim(6.8, 2.4, 56), alongX(-side * 15, 0, 0));
  kit.add('accent', puck(4.6, 1.1, 0.2, 40), alongX(-side * 15, 0, 0));
  const arm = [v(side * 2, 0, 0), v(out, 0, reach * 0.16), v(out, 0, reach + 1)];
  frameTube(kit, arm, { radius: 12, tube: [6, 4.4, 1.9], side: Y });
  kit.add('accent', collar(4.6, 4.9), alongX(-side * 0.6, 0, 0, side));
  endCap(kit, v(out, 0, reach + 1), Z, Y, [6, 4.4, 1.9]);
  kit.add('metal', rod(v(side * 19, 0, reach), v(-side * 5.2, 0, reach), 1.3));
  grip(kit, v(side * 8, 0, reach), v(-side * 5.2, 0, reach), 1.3, 1.8);
  kit.add('accent', puck(2.7, 1.2, 0.25), alongX(side * 9.2, 0, reach, side));
}

interface RowGear extends SeatedGear {
  z: number;
  /** the balls of his feet, and how far the plates under them are tipped */
  foot: [x: number, y: number, z: number];
  pitch: number;
  pulley: [y: number, z: number];
}

export function rowFrame(kit: PartsKit, gear: RowGear): void {
  const [pulleyY, pulleyZ] = gear.pulley;
  const middle = gear.z + 2;
  const top = gear.seat - 1;
  const post: [number, number, number] = [6.6, 6.6, 2.4];
  frameTube(kit, [v(0, 7, middle - 24), v(0, 7, pulleyZ + 4)], { radius: 1, tube: [6.6, 8.6, 2.8] });
  crossFoot(kit, middle - 20, 27);
  for (const z of [middle - 12, middle + 12]) {
    frameTube(kit, [v(0, 9, z), v(0, top - 8.6, z)], { radius: 1, tube: post });
    kit.add('frame', weld(v(0, 11.4, z), Y, X, post));
  }
  kit.add('accent', roundedBox(9, 3, 34, 1), at(0, top - 9.8, middle));
  kit.add('accent', roundedBox(17, 1.6, 33, 0.7), at(0, top - 7.8, middle));
  seat(kit, { top, z: middle, width: 34, depth: 41, height: 7, dish: 2.5, lip: 1.5, brim: 1 });
  addFootPlates(kit, gear);

  const radius = 4.6;
  const axle = pulleyY - radius;
  const cheek = [
    [pulleyZ + 5.6, axle - 8],
    [pulleyZ + 5.6, axle + 8],
    [pulleyZ, axle + 3.4, 3.4],
    [pulleyZ - 3.4, axle, 3.4],
    [pulleyZ, axle - 3.4, 3.4],
  ];
  kit.addAt(at(0, axle, pulleyZ), wheel => pulleyWheel(wheel, radius));
  pulleyCheeks(kit, outline(cheek, 1.6), axle, pulleyZ);
  kit.add('accent', roundedBox(9, 19, 2, 0.7), at(0, axle, pulleyZ + 5.4));
}

/** Two plates to push his feet against, on a post of their own. */
function addFootPlates(kit: PartsKit, { foot: [x, y, z], pitch }: RowGear): void {
  const [cos, sin] = [Math.cos(radians(pitch)), Math.sin(radians(pitch))];
  const under = v(0, y - 9.45 * cos - 4.4 * sin, z - 9.45 * sin + 4.4 * cos);
  const tipped = facing(X, v(0, cos, sin), v(0, -sin, cos), under);
  const top = v(0, -6, -2).applyMatrix4(tipped);
  const post: [number, number, number] = [6, 6, 2.2];
  frameTube(kit, [v(0, 9, top.z + 9), v(0, top.y - 5, top.z + 9), top], { radius: 6, tube: post });
  kit.add('frame', weld(v(0, 11.4, top.z + 9), Y, X, post));
  kit.addAt(tipped, plates => {
    plates.add('frame', sweep([v(-21, -5.4, 0), v(21, -5.4, 0)], squareTube(5, 5, 2), Z, { cap: 0.4 }));
    for (const side of [-1, 1]) {
      plates.add('rubber', roundedBox(15, 1.4, 30, 0.6), at(side * x, -1.9, 1));
      for (let i = 0; i < 10; i++) {
        plates.add('rubber', roundedBox(13.4, 1.2, 1.7, 0.35), at(side * x, -0.7, -11.4 + i * 2.75));
      }
      plates.add('accent', roundedBox(13, 4.6, 1.4, 0.5), at(side * x, 0.6, -13.8));
    }
  });
}

interface RowHandleGear extends GearData {
  path: Placed[];
  pulley: [y: number, z: number];
}

/** Two handles side by side in one bent steel frame, and the cable from there to the low pulley. */
export const rowHandle: Builder<RowHandleGear> = ({ path, pulley }, paints) => {
  const kit = paints.newKit();
  const [wide, half] = [5.6, 6.6];
  for (const side of [-1, 1]) {
    const x = side * wide;
    const loop = [v(0, 0, 18.4), v(x, half, 6), v(x, half, 0), v(x, -half, 0), v(x, -half, 6), v(0, 0, 18.4)];
    pipe(kit, loop, [3, 2.4, 2.4, 3], 0.62, 'chrome');
    gripSleeve(kit, pointing(v(x, -5.4, 0), Y), 0.7, 1.65, 10.8, false);
    for (const end of [-1, 1]) {
      kit.add('metal', puck(1.95, 0.7, 0.18, 26), pointing(v(x, end * 5.4, 0), v(0, end, 0)));
    }
  }
  kit.add('metal', puck(1.7, 3, 0.3), pointing(v(0, 0, 17), Z));
  const eye = goRound(24, angle => v(0, 1.5 * Math.cos(angle), 22.4 + 2.9 * Math.sin(angle)));
  kit.add('chrome', sweep(eye, roundTube(0.4, 8), X, { closed: true }));
  const stop = lathe(corners('0,0 1.5,0 1.6,.3 1.5,2.6 .7,4.6 0,4.6'), 24);
  kit.add('rubber', stop, pointing(v(0, 0, 24.6), Z));

  const handle = kit.build('handle');
  const cable = addUnitCable(paints.newKit()).build('cable');
  const group = new THREE.Group();
  group.add(handle, cable);
  castShadows(group);
  const end = v(0, ...pulley);
  const follow = (moment: number): void => {
    putWhereSaved(handle, path, moment);
    cable.position.set(0, 0, 27).applyQuaternion(handle.quaternion).add(handle.position);
    const way = end.clone().sub(cable.position);
    cable.scale.y = way.length();
    cable.quaternion.setFromUnitVectors(Y, way.normalize());
  };
  return { group, follow };
};
