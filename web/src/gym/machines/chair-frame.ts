// What several machines share: a seat with a back rest, on a base he can put his feet in front of, and the post beside
// his knee that a lever turns on.
import { radians } from '../../maths/numbers';
import { CABLE } from '../parts/cables';
import { cushion, seat, standingUp } from '../parts/cushion';
import type { PartsKit } from '../parts/kit';
import { at, v, X, Y } from '../parts/placing';
import { corners, lathe, roundedBox } from '../parts/shapes';
import { bearing, crossFoot, frameTube, grip } from '../parts/small-parts';
import { bend, rod, roundTube, sideOf, sweep, weld } from '../parts/tubes';
import type * as THREE from 'three';

/** A bent round tube. */
export function pipe(
  kit: PartsKit,
  points: THREE.Vector3[],
  bends: number | number[],
  radius = 1.6,
  finish: 'metal' | 'chrome' = 'metal',
): void {
  const side = sideOf(points[0], points[1]);
  kit.add(finish, sweep(bend(points, bends, 10), roundTube(radius, 18), side, { cap: 0.3 }));
}

export interface ChairPlan {
  /** the height his pose was worked out from: the back rest and the handles keep to it */
  sitsAt: number;
  /** the top of the pad as drawn, a little way into his skin */
  top: number;
  /** where the pad begins and ends */
  from: number;
  to: number;
  /** how far the back rest leans, how long it is, and how far behind the pad it stands */
  lean: number;
  restLength?: number;
  behind?: number;
  /** the ends of the base; without a foot at the back when something else stands there */
  back?: number;
  front?: number;
  hasBackFoot?: boolean;
  handles?: [x: number, y: number, z: number];
  /** how the seat hugs him: see SeatSize */
  dish?: number;
  lip?: number;
  brim?: number;
}

export function buildChair(kit: PartsKit, plan: ChairPlan): void {
  const { sitsAt, top, from, to, lean, restLength = 60, behind = 4.4 } = plan;
  const { back = -76, front = -19, hasBackFoot = true, handles, dish = 2.5, lip = 1.5, brim = 1 } = plan;
  const wide = 38;
  const middle = (from + to) / 2;
  const post = middle - 2;
  const postTube: [number, number, number] = [6.6, 9, 2.8];
  /** where the back rest is at a height */
  const restAt = (y: number): number => from + 2 + behind - 7.4 - (y - sitsAt) * Math.tan(radians(lean));
  const restMiddle = sitsAt + 6 + restLength / 2;

  frameTube(kit, [v(0, 7, back), v(0, 7, front + 3)], { radius: 1, tube: [6.6, 8.6, 2.8] });
  if (hasBackFoot) {
    crossFoot(kit, back, 30);
  }
  crossFoot(kit, front, 28);
  frameTube(kit, [v(0, 10, post), v(0, top - 9, post)], { radius: 1, tube: postTube });
  kit.add('frame', weld(v(0, 11.5, post), Y, X, postTube));
  kit.add('accent', roundedBox(16, 1.6, to - from - 9, 0.7), at(0, top - 8.2, middle));
  kit.add('accent', roundedBox(8, 3.4, to - from - 14, 1.2), at(0, top - 10, middle));
  seat(kit, { top, z: middle, width: wide, depth: to - from, height: 7, dish, lip, brim });

  const restTop = restMiddle + restLength * 0.32;
  const spine = [
    v(0, 8, back + 4),
    v(0, sitsAt - 4, restAt(sitsAt) - 6.5),
    v(0, restTop, restAt(restTop) - 4.4),
  ];
  frameTube(kit, spine, { radius: 16, tube: [6.6, 7, 2.6] });
  kit.addAt(standingUp(restMiddle, restAt(restMiddle) + 7.6, lean), rest => {
    cushion(rest, { top: 0, z: 0, width: wide - 4, depth: restLength, height: 6.4 });
    rest.add('accent', roundedBox(9, 2, restLength * 0.72, 0.7), at(0, -7.6, 0));
  });
  const brace = sitsAt - 13;
  frameTube(kit, [v(0, brace, post), v(0, brace, restAt(brace) - 5)], { radius: 1, tube: [5, 6, 2] });
  if (handles) {
    addHandles(kit, handles, sitsAt - 11.4);
  }
}

/** A handle on each side of the seat, on tubes from under it. */
function addHandles(kit: PartsKit, [hx, y, z]: [number, number, number], low: number): void {
  for (const side of [-1, 1]) {
    const x = side * hx;
    const tube = [v(side * 4, low, z - 10), v(x, low, z - 10), v(x, y - 3.6, z - 10), v(x, y + 2.7, z + 7.4)];
    pipe(kit, tube, [5, 5], 1.3);
    grip(kit, v(x, y - 2.2, z - 6), v(x, y + 2.5, z + 7));
  }
}

/** Where a lever turns, seen from the side. */
export interface Pivot {
  y: number;
  z: number;
}

const POST_X = 27.4;
const POST_FROM = -44;

/** The post beside his knee that carries a lever. */
export function buildPivotPost(kit: PartsKit, side: number, { y, z }: Pivot): void {
  const x = side * POST_X;
  const path = [v(side * 3, 7, POST_FROM), v(x, 7, POST_FROM), v(x, 7, z - 9), v(x, y, z - 1)];
  frameTube(kit, path, { radius: [7, 9], tube: [5.4, 7.4, 2.4] });
  bearing(kit, [x, y, z], side);
  kit.add('rubber', lathe(corners('0,0 3,0 3,2.6 0,2.6'), 24), at(x, 0.1, z - 13));
}

/** The cable from the wheel on that post, straight down into the base. */
export function addPostCable(kit: PartsKit, side: number, { y, z }: Pivot, wheelRadius: number): void {
  const cableZ = z - wheelRadius + 0.4;
  const x = side * (POST_X + 6.2);
  kit.add('cable', rod(v(x, y, cableZ), v(x, 9, cableZ), CABLE));
  kit.add('accent', roundedBox(5, 5, 7, 1), at(side * (POST_X + 4.6), 7.4, cableZ));
}
