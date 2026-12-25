// The lat pulldown from the front page. Centimetres, the floor at 0, and he sits looking along +z.
import type * as THREE from 'three';
import { radians } from '../maths/numbers';
import { CableRig } from './cable-rig';
import { cable } from './parts/cables';
import { cushion, roller } from './parts/cushion';
import { machineMaterials } from './parts/finishes';
import { pulldownBar } from './parts/handles';
import { PartsKit } from './parts/kit';
import { alongX, at, standingAt, v, X, Y } from './parts/placing';
import { cutPlate, outline, puck, roundedBox } from './parts/shapes';
import {
  boltAcross,
  crossFoot,
  endCap,
  FRAME,
  hangingCheeks,
  knob,
  pulleyCheeks,
  rubberFoot,
} from './parts/small-parts';
import { bend, rod, squareTube, sweep, weld } from './parts/tubes';
import { makeLabel, weightTower } from './parts/weight-tower';

/** Where his body is: worked out together with his pose. */
const HAND_X = 38;
const HANDS_REST = 171;
const SEAT = { y: 45.5, z: -4 };
const ROLLERS = { y: 66.3, z: 27, radius: 5.5 };
/** The cable hangs straight down here. */
const DROP = 11;

// the frame: two uprights with the weights between them, and a boom over his head
const FRONT = 63;
const WEIGHTS = 84;
const BACK = 105.5;
const BOOM = 222;
const PULLEY = { y: 208.6, radius: 6.4 };
const PULLEYS = [
  { ...PULLEY, z: DROP + PULLEY.radius, turn: -1 as const },
  { ...PULLEY, z: WEIGHTS - PULLEY.radius, turn: -1 as const },
];

export function latPulldown(): CableRig {
  const materials = { ...machineMaterials(), label: makeLabel('LAT PULLDOWN') };
  const still = new PartsKit(materials);
  const lifted = new PartsKit(materials);
  const handle = new PartsKit(materials);
  buildFrame(still);
  buildPulleyBlocks(still);
  buildSeat(still);
  buildRollers(still);
  const { stackTop } = weightTower(still, lifted, { middle: WEIGHTS, front: FRONT, back: BACK });
  const handleTop = pulldownBar(handle, {
    handX: HAND_X,
    flat: 23,
    end: HAND_X + 22,
    slope: radians(16),
    radius: 1.4,
    sleeveFrom: 31,
    sleeveRadius: 1.75,
    bendRadius: 16,
  });
  const overHead = [
    { y: PULLEY.y + PULLEY.radius, z: PULLEYS[0].z },
    PULLEYS[1],
    { y: PULLEY.y - 0.4, z: WEIGHTS },
  ];
  still.add('cable', cable(overHead));
  return new CableRig({
    name: 'latPulldown',
    materials,
    still,
    lifted,
    handle,
    handleTop,
    pulleys: PULLEYS,
    wheelRadius: PULLEY.radius,
    leavesAt: Math.PI / 2,
    drop: { y: PULLEY.y, z: WEIGHTS },
    stackTop,
    rest: { y: HANDS_REST, z: DROP },
  });
}

/** The post under the seat stands here. */
const POST = SEAT.z - 1.5;

function buildFrame(kit: PartsKit): void {
  const [width, height] = FRAME;
  // the rear upright and the boom are one bent tube, the base and the seat post another
  const arch = bend([v(0, 6, BACK), v(0, BOOM, BACK), v(0, BOOM, DROP - 3)], 27, 22);
  kit.add('frame', sweep(arch, squareTube(...FRAME), X, { cap: 0.3 }));
  endCap(kit, v(0, BOOM, DROP - 3), v(0, 0, -1), X, FRAME);
  const base = bend([v(0, 7, BACK - 2), v(0, 7, POST + 8), v(0, SEAT.y - 17.5, POST)], 17, 18);
  kit.add('frame', sweep(base, squareTube(width, 8.6, 2.8), X, { cap: 0.7 }));
  const upright = [v(0, 8, FRONT), v(0, 203, FRONT)];
  kit.add('frame', sweep(upright, squareTube(width, 8, 2.8), X, { cap: 1.4 }));
  kit.add('frame', weld(v(0, 11.4, FRONT), Y, X, [width, 8, 2.8]));
  kit.add('frame', weld(v(0, 11.4, BACK), Y, X, FRAME));
  crossFoot(kit, POST + 11, 27);
  crossFoot(kit, BACK, 37, true);
  rubberFoot(kit, 0, FRONT, 3);
  // plates that join the front upright to the boom: the gap between them lets the cable through
  const joint = outline(
    [
      [FRONT - 4.3, 189],
      [FRONT + 4.3, 189],
      [FRONT + 4.3, 209, 7],
      [FRONT + 11, BOOM - 2.6],
      [FRONT + 11, BOOM + 2.8],
      [FRONT - 11, BOOM + 2.8],
      [FRONT - 11, BOOM - 2.6],
      [FRONT - 4.3, 209, 7],
    ],
    2.4,
  );
  for (const side of [-1, 1]) {
    kit.add('accent', cutPlate(joint, 0.9, 0.2), standingAt(side * (width / 2 + 0.45)));
    for (const [y, z] of [
      [193.5, FRONT],
      [201, FRONT],
      [BOOM, FRONT - 7.6],
      [BOOM, FRONT + 7.6],
    ]) {
      boltAcross(kit, side * (width / 2 + 0.9), y, z, 0.95);
    }
    for (const { z } of PULLEYS) {
      kit.add('accent', roundedBox(1.9, 1.4, 12, 0.4), at(side * 2.4, BOOM - height / 2 - 0.1, z));
    }
  }
  const corner = [
    [FRONT - 4.6, 10],
    [FRONT - 4.6, 30, 2],
    [FRONT - 7, 26, 5],
    [FRONT - 20, 11.6, 2],
    [FRONT - 20, 10, 0.5],
  ];
  kit.add('frame', cutPlate(outline(corner, 1), 1, 0.25), standingAt(0));
}

function buildPulleyBlocks(kit: PartsKit): void {
  for (const { y, z } of PULLEYS) {
    pulleyCheeks(kit, hangingCheeks([z, y], BOOM - 2, [6.5, 2.9, 4.6, 3.5, 3.6]), y, z);
  }
}

/** The seat stands on a post that can be pulled out, with a knob to hold it. */
function buildSeat(kit: PartsKit): void {
  const top = v(0, SEAT.y - 17.5, POST);
  const direction = v(0, SEAT.y - 24.5, -8).normalize();
  const along = (distance: number): THREE.Vector3 => top.clone().addScaledVector(direction, distance);
  kit.add('metal', sweep([along(-4), along(10)], squareTube(4.6, 6, 1.4), X, { cap: 0.2 }));
  const sleeve = squareTube(FRAME[0] - 0.3, 8.3, 2.7);
  kit.add('nylon', sweep([along(0.3), along(1.6)], sleeve, X, { cap: 0.3 }));
  const pin = along(-5.6);
  knob(kit, alongX(FRAME[0] / 2 - 0.1, pin.y, pin.z), 2.4);
  kit.add('accent', roundedBox(12, 1.6, 22, 0.7), at(0, SEAT.y - 8.6, SEAT.z));
  cushion(kit, { top: SEAT.y, z: SEAT.z, width: 34, depth: 37, height: 7 });
}

/** The rollers over his thighs, on a curved arm from the front upright. */
function buildRollers(kit: PartsKit): void {
  const { y, z, radius } = ROLLERS;
  const pivot = v(0, y + 16, FRONT - 7.4);
  const arm = bend([pivot, v(0, pivot.y - 1.5, FRONT - 19), v(0, y + 1, z + 1)], 16, 14);
  kit.add('frame', sweep(arm, squareTube(4.6, 6, 2), X, { cap: 0.8 }));
  const lug = outline(
    [
      [FRONT - 4.4, pivot.y - 9],
      [FRONT - 4.4, pivot.y + 9],
      [FRONT - 8, pivot.y + 6, 4],
      [FRONT - 11.8, pivot.y, 4],
      [FRONT - 8, pivot.y - 6, 4],
    ],
    1,
  );
  for (const side of [-1, 1]) {
    kit.add('accent', cutPlate(lug, 0.8, 0.18), standingAt(side * 2.9));
    boltAcross(kit, side * 3.3, pivot.y, pivot.z, 1.05);
    roller(kit, side, [4.4, 26], [y, z], radius);
  }
  kit.add('accent', roundedBox(7, 20, 1.2, 0.5), at(0, pivot.y, FRONT - 4.4));
  knob(kit, alongX(3.2, pivot.y - 5.4, FRONT - 7.4), 1.8);
  kit.add('metal', puck(2.9, 7.2, 0.3, 32), alongX(-3.6, y, z));
  kit.add('chrome', rod(v(-25, y, z), v(25, y, z), 1.2));
}
