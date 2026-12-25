// A cable station: one pulley on a column that can be set to any height, and the weights behind it.
import * as THREE from 'three';
import { radians } from '../maths/numbers';
import { CableRig, type Pulley } from './cable-rig';
import { cable } from './parts/cables';
import { machineMaterials } from './parts/finishes';
import { pulldownBar, stirrup } from './parts/handles';
import { PartsKit } from './parts/kit';
import { alongX, at, facing, standingAt, v, X, Y, Z } from './parts/placing';
import { corners, cutPlate, outline, puck, roundedBox } from './parts/shapes';
import {
  boltAcross,
  crossFoot,
  endCap,
  FRAME,
  hangingCheeks,
  hub,
  knob,
  pulleyCheeks,
  rubberFoot,
} from './parts/small-parts';
import { bend, rod, squareTube, sweep, weld } from './parts/tubes';
import { makeLabel, weightTower } from './parts/weight-tower';

const COLUMN = 55;
const FRONT = 67;
const WEIGHTS = 87;
const BACK = 111;
const TOP = 224;
const COLUMN_WIDTH = 5.6;
/** The cable drops down the middle of the turning arm here. */
export const SWIVEL = 46.4;

const SMALL = 5;
const LARGE = 8;
/** The three pulleys that never move: at the foot of the column, under the weights, and above them. */
const FOOT_PULLEY: Pulley = { y: 10.8, z: SWIVEL + SMALL, radius: SMALL, turn: 1 };
const BACK_PULLEY: Pulley = { y: 10.8, z: WEIGHTS + 2 * LARGE - SMALL, radius: SMALL, turn: 1 };
const TOP_PULLEY: Pulley = { y: 207, z: WEIGHTS + LARGE, radius: LARGE, turn: 1 };

export interface CableStationPlan {
  /** a single handle in one hand, or a short bar in both */
  attachment: 'single' | 'bar';
  /** the height of the pulley on its column */
  pulleyY: number;
  /** each hand's distance from the middle, for a bar */
  handX: number;
  /** where the hand is when the weights touch down */
  rest?: { y: number; z: number };
}

export function cableStation({ attachment, pulleyY, handX, rest }: CableStationPlan): CableRig {
  const materials = { ...machineMaterials(), label: makeLabel('CABLE STATION') };
  const still = new PartsKit(materials);
  const lifted = new PartsKit(materials);
  const handle = new PartsKit(materials);
  const carriage = new PartsKit(materials);
  const arm = new PartsKit(materials);
  buildFrame(still);
  buildBase(still);
  buildColumn(still);
  buildCarriage(carriage, pulleyY);
  buildArm(arm, pulleyY);
  const top = hangingCheeks([TOP_PULLEY.z, TOP_PULLEY.y], TOP - 2, [7.5, 3, 4.8, 3.5, 3.6]);
  pulleyCheeks(still, top, TOP_PULLEY.y, TOP_PULLEY.z);
  hub(still, BACK_PULLEY.y, BACK_PULLEY.z, 3);
  const place = { middle: WEIGHTS, front: FRONT + 0.5, back: BACK, top: 196 };
  const { stackTop } = weightTower(still, lifted, place);

  const first: Pulley = { y: pulleyY, z: SWIVEL - SMALL, radius: SMALL, turn: -1 };
  const fixed = [FOOT_PULLEY, BACK_PULLEY, TOP_PULLEY];
  const toWeights = { y: TOP_PULLEY.y - 0.4, z: WEIGHTS };
  carriage.add('cable', cable([{ y: pulleyY, z: SWIVEL }, ...fixed, toWeights]));
  const isSingle = attachment === 'single';
  const rig = new CableRig({
    name: 'cableStation',
    materials,
    still,
    lifted,
    handle,
    handleTop: isSingle ? stirrup(handle) : shortBar(handle, handX),
    pulleys: [first, ...fixed],
    wheelRadius: SMALL,
    leavesAt: 0,
    arm: { parts: arm, z: SWIVEL },
    drop: { y: TOP_PULLEY.y, z: WEIGHTS },
    stackTop,
    rest: rest ?? (isSingle ? { y: 140, z: 32 } : { y: 146, z: 34 }),
  });
  rig.group.add(carriage.build('carriage'));
  return rig;
}

const shortBar = (kit: PartsKit, handX: number): number =>
  pulldownBar(kit, {
    handX,
    flat: 6.5,
    end: Math.max(25, handX + 10),
    slope: radians(13),
    radius: 1.3,
    sleeveFrom: 8.8,
    sleeveRadius: 1.65,
    bendRadius: 8,
  });

function buildFrame(kit: PartsKit): void {
  const [width, height] = FRAME;
  const arch = bend([v(0, 6, BACK), v(0, TOP, BACK), v(0, TOP, 47)], 27, 22);
  kit.add('frame', sweep(arch, squareTube(...FRAME), X, { cap: 0.3 }));
  endCap(kit, v(0, TOP, 47), v(0, 0, -1), X, FRAME);
  const upright = [v(0, 12, FRONT), v(0, TOP - 4, FRONT)];
  kit.add('frame', sweep(upright, squareTube(width, 7.4, 2.7), X, { cap: 0.4 }));
  kit.add('frame', weld(v(0, TOP - height / 2 - 0.1, FRONT), Y, X, [width, 7.4, 2.7]));
  kit.add('frame', weld(v(0, 9, BACK), Y, X, FRAME));
}

/** Two long rails that open out round his feet, and the plates that carry the column and the lower pulley. */
function buildBase(kit: PartsKit): void {
  const rail: [number, number, number] = [7.2, 5.6, 2.4];
  const boot = outline(
    [
      [SWIVEL - 1.6, 5],
      [SWIVEL - 1.6, 16, 3],
      [COLUMN - 4.4, 30, 3],
      [FRONT + 3, 30, 2],
      [FRONT + 5.4, 5, 1],
    ],
    2,
  );
  crossFoot(kit, BACK, 35, true);
  for (const side of [-1, 1]) {
    const path = bend([v(side * 7.6, 5.4, BACK + 3), v(side * 7.6, 5.4, 62), v(side * 35, 5.4, 25)], 24, 16);
    kit.add('frame', sweep(path, squareTube(...rail), Y, { cap: 0.3 }));
    endCap(kit, v(side * 35, 5.4, 25), v(side * 27.4, 0, -37).normalize(), Y, rail);
    rubberFoot(kit, side * 32.8, 28, 2.6);
    rubberFoot(kit, side * 7.6, 64, 2.6);
    kit.add('metal', rod(v(side * 1.2, 10.8, BACK_PULLEY.z), v(side * 9, 10.8, BACK_PULLEY.z), 0.8));
    kit.add('accent', roundedBox(1.6, 8, 5, 0.5), at(side * 7.6, 10.4, BACK_PULLEY.z));
    kit.add('accent', cutPlate(boot, 1, 0.22), standingAt(side * 3.85));
    boltAcross(kit, side * 4.35, FOOT_PULLEY.y, FOOT_PULLEY.z, 1);
    for (const [y, z] of [
      [25.5, COLUMN],
      [25.5, FRONT],
      [18.5, FRONT],
    ]) {
      boltAcross(kit, side * 4.35, y, z, 0.9);
    }
    kit.add('frame', roundedBox(3.4, 4, 9, 0.8), at(side * 5.4, 7.4, FRONT - 2));
  }
  hub(kit, FOOT_PULLEY.y, FOOT_PULLEY.z, 6.6);
}

/** A square column with holes to set the height. */
function buildColumn(kit: PartsKit): void {
  const top = TOP - FRAME[1] / 2;
  const side = COLUMN_WIDTH / 2;
  const tube = squareTube(COLUMN_WIDTH, COLUMN_WIDTH, 1.1, 4);
  kit.add('metal', sweep([v(0, 18, COLUMN), v(0, top, COLUMN)], tube, X, { cap: 0.1 }));
  kit.add('accent', roundedBox(9, 3, 9, 0.8), at(0, top - 1.4, COLUMN));
  for (let y = 38; y < 212; y += 7) {
    const hole = facing(v(0, 0, -1), Y, X, v(side + 0.03, y, COLUMN));
    kit.add('dark', new THREE.CircleGeometry(0.85, 16), hole);
    const ring = new THREE.TorusGeometry(0.95, 0.13, 6, 18);
    kit.add('chrome', ring, standingAt(0), at(COLUMN, y, -side - 0.02));
  }
  for (const y of [80, 132, 178]) {
    kit.add('accent', roundedBox(4.4, 3.2, FRONT - COLUMN - 5, 0.6), at(0, y, (FRONT + COLUMN) / 2 - 0.4));
  }
}

/** What slides on the column, held by a spring pin. */
function buildCarriage(kit: PartsKit, y: number): void {
  const eye = outline(corners('-3.4,4.6 3.4,4.6 2.6,-2,2.6 0,-2.7,2.4 -2.6,-2,2.6'), 0.4);
  kit.add('accent', roundedBox(9.4, 18, 9.4, 1.8, 4), at(0, y, COLUMN));
  for (const side of [-1, 1]) {
    kit.add('nylon', roundedBox(8.4, 1, 8.4, 0.4), at(0, y + side * 9.2, COLUMN));
    kit.add('accent', cutPlate(eye, 1.5, 0.25), at(0, y + side * 6.4, SWIVEL), facing(X, Z, v(0, -1, 0)));
    boltAcross(kit, 4.7, y + side * 6.3, COLUMN + 2.4, 0.6);
    boltAcross(kit, 4.7, y + side * 6.3, COLUMN - 2.4, 0.6);
  }
  knob(kit, alongX(4.6, y, COLUMN), 2.3);
}

/** The arm of the first pulley. It turns round the cable itself, so it always looks to his hand. */
function buildArm(kit: PartsKit, y: number): void {
  const z = -SMALL;
  const cheek = [
    [1.5, y - 4.6],
    [1.5, y + 4.6],
    [z, y + 2.9, 3],
    [z - 3.2, y, 3],
    [z, y - 2.9, 3],
  ];
  kit.add('metal', puck(1.75, 10.6, 0.25, 28), at(0, y - 5.3, 0));
  pulleyCheeks(kit, outline(cheek, 1), y, z, { gap: 1.7, thickness: 0.8 });
}
