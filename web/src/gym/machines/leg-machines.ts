// Leg extension, leg curl and the thigh machine. Each has a frame that stands still and a lever. A lever is built round
// its own pivot, with the leg hanging straight down, so that its path is only a turn.
import type { GearData } from '../../data/types';
import { CABLE } from '../parts/cables';
import { cushion, roller } from '../parts/cushion';
import type { PartsKit } from '../parts/kit';
import { alongX, at, facing, v, X, Y, Z } from '../parts/placing';
import { collar, puck, roundedBox } from '../parts/shapes';
import { bolt, boltAcross, cableWheel, floorTube, frameTube, grip, knob } from '../parts/small-parts';
import { rod, squareTube, sweep } from '../parts/tubes';
import { addPostCable, buildChair, buildPivotPost, pipe } from './chair-frame';

/** What every machine with a seat says about itself. */
export interface SeatedGear extends GearData {
  /** the top of the pad as drawn, and the height his pose was worked out from */
  seat: number;
  sits: number;
}
interface KneeMachineGear extends SeatedGear {
  back: number;
  pivot: [y: number, z: number];
  side: number;
}
export interface LeverGear extends GearData {
  /** 1: on his left, -1: on his right */
  side: number;
}

/** The radius of the wheel the weight cable winds on. */
const WHEEL = 6.2;
/** Where the arm of a knee lever runs, beside his leg. */
const ARM = 21.6;

export function legExtensionFrame(kit: PartsKit, gear: KneeMachineGear): void {
  const [y, z] = gear.pivot;
  buildChair(kit, {
    sitsAt: gear.sits,
    top: gear.seat - 1,
    lean: gear.back,
    from: z - 58,
    to: z - 15,
    handles: [25, gear.sits + 4.5, -16],
  });
  buildPivotPost(kit, gear.side, { y, z });
  addPostCable(kit, gear.side, { y, z }, WHEEL);
  floorTube(kit, 42, -84, -76);
}

/** The seat ends well short of his knees, so that the backs of his thighs show. */
export function legCurlFrame(kit: PartsKit, gear: KneeMachineGear): void {
  const [y, z] = gear.pivot;
  buildChair(kit, {
    sitsAt: gear.sits,
    top: gear.seat - 1,
    lean: gear.back,
    from: z - 58,
    to: z - 22,
    lip: -0.8,
    brim: 0,
  });
  buildPivotPost(kit, gear.side, { y, z });
  addPostCable(kit, gear.side, { y, z }, WHEEL);
  floorTube(kit, 42, -84, -76);
  buildPivotPost(kit, -gear.side, { y, z });
}

/** What the two knee levers share: the shaft and its wheel, and rollers across his shins at (y, z). */
function kneeLever(kit: PartsKit, side: number, collarRadius: number, [y, z]: [number, number]): void {
  kit.add('chrome', rod(v(side * 20.4, 0, 0), v(side * 35.4, 0, 0), 1.5));
  cableWheel(kit, side * 33.6, WHEEL, 2);
  kit.add('accent', collar(collarRadius, 3.9), alongX(side * 19.6, 0, 0, side));
  boltAcross(kit, side * 19.6, 0, 0, 1);
  kit.add('chrome', rod(v(side * 23, y, z), v(-side * 21, y, z), 1.2));
  for (const end of [-1, 1]) {
    roller(kit, end, [2.2, 19.4], [y, z], 5.4);
  }
}

export function legExtensionLever(kit: PartsKit, { side }: LeverGear): void {
  const x = side * ARM;
  kneeLever(kit, side, 3.4, [-34, 6.2]);
  frameTube(kit, [v(x, 0, 0), v(x, -14, 0.6), v(x, -36.5, 6.4)], { radius: 20, tube: [3.4, 6, 1.6] });
  kit.add('metal', sweep([v(x, -26, 4), v(x, -39, 8)], squareTube(2.4, 4.4, 1), X, { cap: 0.2 }));
  knob(kit, alongX(side * 23.2, -24, 3.6, side), 1.9);
}

/** The same arm, with its rollers behind his lower legs. */
export function legCurlLever(kit: PartsKit, { side }: LeverGear): void {
  const x = side * ARM;
  kneeLever(kit, side, 4.4, [-35, -9.7]);
  frameTube(kit, [v(x, 0, 0), v(x, -15, -2), v(x, -36.5, -11.8)], { radius: 20, tube: [3.4, 6, 1.6] });
  kit.add('metal', sweep([v(x, -26, -7), v(x, -39, -13)], squareTube(2.4, 4.4, 1), X, { cap: 0.2 }));
  knob(kit, alongX(side * 23.2, -24, -6.4, side), 1.9);
}

interface ThighPadGear extends LeverGear {
  pad: [y: number, z: number];
  hold: [y: number, z: number];
}

/** A sewn pad across both thighs, held from one side, with a bar on top for his hands. */
export function thighPadLever(kit: PartsKit, { side, pad: [y, z], hold: [hy, hz] }: ThighPadGear): void {
  const top = y + 9.6;
  const arm = [v(side * 24, -2, 0), v(side * 24, top, z * 0.7), v(-side * 15, top, z)];
  frameTube(kit, arm, { radius: 7, tube: [4, 6, 1.8], side: Z });
  kit.add('chrome', rod(v(side * 22, 0, 0), v(side * 30, 0, 0), 1.5));
  kit.add('accent', collar(4, 2.9), alongX(side * 22.6, 0, 0, side));
  kit.addAt(facing(X, v(0, -1, 0), v(0, 0, -1), v(0, y, z)), pad => {
    cushion(pad, { top: 0, z: 0, width: 36, depth: 16, height: 5.4 });
  });
  kit.add('accent', roundedBox(30, 1.4, 11, 0.6), at(0, y + 6.6, z));
  pipe(kit, [v(-19.4, top, z), v(-25.4, hy, hz), v(25.4, hy, hz), v(19.4, top, z)], [3.4, 3.4], 1.2);
  kit.add('metal', rod(v(-side * 20.6, top, z), v(-side * 14, top, z), 1.6));
  for (const hand of [-1, 1]) {
    grip(kit, v(hand * 12, hy, hz), v(hand * 23, hy, hz), 1.2, 1.7);
  }
}

interface AdductionGear extends SeatedGear {
  /** where the two levers turn, under his hips */
  z: number;
}

export function adductionFrame(kit: PartsKit, { seat, sits, z }: AdductionGear): void {
  buildChair(kit, {
    sitsAt: sits,
    top: seat - 1,
    lean: 9,
    from: z - 17,
    to: z + 21,
    handles: [27, sits + 6.5, z + 12],
    behind: 5.6,
    front: -21,
    dish: 2,
    lip: 0.5,
  });
  floorTube(kit, 58, -62);
  kit.add('accent', roundedBox(30, 2, 13, 0.9), at(0, 21, z));
  kit.add('accent', roundedBox(30, 2, 13, 0.9), at(0, 31.6, z));
  for (const side of [-1, 1]) {
    kit.add('chrome', rod(v(side * 9, 19, z), v(side * 9, 33.6, z), 1.4));
    bolt(kit, at(side * 9, 32.6, z), 0.9);
    bolt(kit, at(side * 9, 19.9, z), 0.9);
  }
  kit.add('cable', rod(v(3, 10, z - 8.6), v(3, 24, z - 8.6), CABLE));
}

/** Turns on an upright pin under his hip: an arm forward, a pad inside the knee and a plate for the foot. */
export function adductionLever(kit: PartsKit, { side }: LeverGear): void {
  const x = -side * 12.4;
  kit.add('metal', puck(4.2, 8.6, 0.4, 36), at(0, 22, 0));
  kit.add('accent', puck(8.4, 2, 0.4, 44), at(0, 23.2, 0));
  const arm = [v(0, 26.4, 1), v(x, 26.4, 13), v(x, 26.4, 41), v(x, 51, 43)];
  frameTube(kit, arm, { radius: [9, 9], tube: [4, 6, 1.8] });
  kit.add('metal', sweep([v(x, 30, 41), v(x, 11, 48)], squareTube(2.8, 4.4, 1.2), X, { cap: 0.2 }));
  knob(kit, alongX(x - side * 1.9, 31, 41, -side), 1.7);
  const footArm = [v(x, 12, 47.6), v(x, 4.6, 53), v(side * 2, 4.6, 57)];
  frameTube(kit, footArm, { radius: 3, tube: [3, 3.4, 1.2], finish: 'metal' });
  kit.add('accent', roundedBox(15, 1.4, 27, 0.6), at(side * 1.4, 5.1, 61.5));
  for (let i = 0; i < 9; i++) {
    kit.add('rubber', roundedBox(13.4, 0.9, 1.7, 0.3), at(side * 1.4, 6.1, 50.6 + i * 2.7));
  }
  // low, beside the knee, so that the inside of the thigh stays in view
  const inside = facing(v(0, 0, side), v(side, 0, 0), Y, v(-side * 6.3, 46.4, 43.5));
  kit.addAt(inside, pad => {
    cushion(pad, { top: 0, z: 0, width: 12, depth: 13, height: 4.6 });
  });
  kit.add('accent', roundedBox(1, 9.5, 7, 0.4), at(-side * 11.1, 46.4, 43.5));
}
