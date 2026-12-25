// The weights of a machine in their guarded tower, with the wheel and the cable above them.
import type * as THREE from 'three';
import type { GearData, Placed } from '../../data/types';
import { readCurve } from '../../maths/keyframes';
import { radians } from '../../maths/numbers';
import type { Builder } from '../equipment';
import { castShadows } from '../gym-paints';
import { addUnitCable, cable } from '../parts/cables';
import { v, X, Y } from '../parts/placing';
import { crossFoot, frameTube, hangingCheeks, pulleyCheeks, pulleyWheel } from '../parts/small-parts';
import { weld } from '../parts/tubes';
import { weightTower } from '../parts/weight-tower';

interface StackGear extends GearData {
  /** how high the weights are: only the second number counts */
  path: Placed[];
  place: [x: number, z: number];
  /** 0 shows the plates to his left, 180 to his right */
  turn?: number;
  title?: string;
  top?: number;
}

/** Half the distance between the two uprights, and the radius of the wheel. */
const HALF = 21.5;
const WHEEL = 7.4;

export const stack: Builder<StackGear> = ({ path, place, turn = 0, title, top = 146 }, paints) => {
  const still = paints.newKit(title);
  const lifted = paints.newKit(title);
  const wheelKit = paints.newKit();
  const axle = top + 9.4;
  const roof = top + 23;
  const upright: [number, number, number] = [6.6, 8.6, 2.8];
  const arch = [v(0, 6, HALF), v(0, roof, HALF), v(0, roof, -HALF), v(0, 6, -HALF)];
  frameTube(still, arch, { radius: 13, tube: upright });
  frameTube(still, [v(0, 7, -HALF), v(0, 7, HALF)], { radius: 1, tube: [6.6, 8, 2.6] });
  for (const z of [-HALF, HALF]) {
    crossFoot(still, z, 23);
    still.add('frame', weld(v(0, 11.4, z), Y, X, upright));
  }
  const { stackTop } = weightTower(still, lifted, { middle: 0, front: -HALF, back: HALF, top });
  pulleyCheeks(still, hangingCheeks([WHEEL, axle], roof - 2, [8, 3.4, 5, 3.5, 3.8]), axle, WHEEL);
  const overWheel = { y: axle, z: WHEEL, radius: WHEEL, turn: -1 as const };
  still.add('cable', cable([{ y: axle - 0.4, z: 0 }, overWheel, { y: 9, z: 2 * WHEEL }]));
  pulleyWheel(wheelKit, WHEEL);

  const group: THREE.Group = still.build('tower');
  const weights = lifted.build('plates');
  const wheel = wheelKit.build('wheel');
  const pull = addUnitCable(paints.newKit()).build('cable');
  wheel.position.set(0, axle, WHEEL);
  group.add(weights, wheel, pull);
  group.position.set(place[0], 0, place[1]);
  group.rotation.y = radians(turn);
  castShadows(group);
  const follow = (moment: number): void => {
    const height = readCurve(path, moment)[1];
    weights.position.y = height;
    pull.position.y = stackTop + height;
    pull.scale.y = Math.max(0.1, axle - pull.position.y);
    wheel.rotation.x = height / WHEEL;
  };
  return { group, follow };
};
