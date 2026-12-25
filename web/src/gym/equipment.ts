import type * as THREE from 'three';
import type { GearData, MovementData } from '../data/types';
import type { GymPaints } from './gym-paints';

/** A piece of gym equipment. If it moves in a way of its own, `follow` puts it where it is at a moment. */
export interface Equipment {
  group: THREE.Group;
  follow?: (moment: number) => void;
}

/** Makes one piece from what a lift says about it. Each piece has its own list of measures. */
export type Builder<Gear extends GearData = GearData> = (
  gear: Gear,
  paints: GymPaints,
  lift: MovementData,
) => Equipment;
