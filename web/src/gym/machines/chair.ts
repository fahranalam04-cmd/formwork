import type { GearData } from '../../data/types';
import type { Builder } from '../equipment';
import { castShadows } from '../gym-paints';
import { cushion, seat, standingUp } from '../parts/cushion';
import { at, v } from '../parts/placing';
import { corners, lathe } from '../parts/shapes';
import { boltAcross } from '../parts/small-parts';
import { rod } from '../parts/tubes';
import { pipe } from './chair-frame';

interface ChairGear extends GearData {
  z: number;
  height?: number;
  /** how much higher the front edge of its seat is */
  lip?: number;
}

/** A plain chair: bent steel tube, a sewn seat and a back rest. */
export const chair: Builder<ChairGear> = ({ z, height = 47, lip = -1.5 }, paints) => {
  const kit = paints.newKit();
  const top = height - 1;
  const wide = 20.5;
  const radius = 1.35;
  const rubberTip = lathe(corners('0,0 2.1,0 2.2,.3 1.9,3.4 1.4,3.8 0,3.8'), 24);
  for (const side of [-1, 1]) {
    const x = side * wide;
    const frontLeg = [
      v(x, 1.6, z + 21),
      v(x, top - 7.4, z + 18),
      v(x, top - 7.4, z - 19),
      v(x, top + 34, z - 27),
    ];
    pipe(kit, frontLeg, [5, 7], radius);
    pipe(kit, [v(x, top - 9, z - 14), v(x, 1.6, z - 27)], 1, radius);
    kit.add('rubber', rubberTip, at(x, 0, z + 21.1));
    kit.add('rubber', rubberTip, at(x, 0, z - 27.1));
    boltAcross(kit, side * (wide + radius), top - 7.4, z + 8, 0.6);
    boltAcross(kit, side * (wide + radius), top - 7.4, z - 8, 0.6);
  }
  for (const across of [z + 13, z - 14]) {
    kit.add('metal', rod(v(-wide, top - 7.6, across), v(wide, top - 7.6, across), 1.1));
  }
  kit.add('metal', rod(v(-wide, 16, z - 23.7), v(wide, 16, z - 23.7), 0.9));
  seat(kit, { top, z, width: 41, depth: 41, height: 5.6, dish: 1, lip, brim: 0 });
  kit.addAt(standingUp(top + 27, z - 20.4, 9), rest => {
    cushion(rest, { top: 0, z: 0, width: 42, depth: 19, height: 5 });
  });
  const group = kit.build('chair');
  castShadows(group);
  return { group };
};
