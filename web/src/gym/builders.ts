// Which piece of code builds which piece of equipment. The names on the left are the ones in the movement files.
import type * as THREE from 'three';
import type { GearData, MovementData } from '../data/types';
import { cable } from './cable';
import type { Builder, Equipment } from './equipment';
import { ankleHold, pillar } from './floor-pieces';
import { castShadows, type GymPaints } from './gym-paints';
import { band } from './machines/band';
import { backExtensionFrame, calfRaiseFrame, calfRaiseLever } from './machines/body-machines';
import { chair } from './machines/chair';
import {
  adductionFrame,
  adductionLever,
  legCurlFrame,
  legCurlLever,
  legExtensionFrame,
  legExtensionLever,
  thighPadLever,
} from './machines/leg-machines';
import { rowFrame, rowHandle, shoulderPressFrame, shoulderPressLever } from './machines/pressing-machines';
import { stack } from './machines/stack';
import type { PartsKit } from './parts/kit';
import { bench, calfBlock, flatBench, rig, squatStand } from './stands';
import { barbell, barPad, dumbbell } from './weights';

// Every builder says itself which measures it needs, and they come from a file that no compiler has seen. So this is
// the one place that has to trust the files.
/* eslint-disable @typescript-eslint/no-explicit-any */
type AnyBuilder = Builder<any>;
/** Adds its parts to a kit. What cannot go into the kit, because it has paint of its own, goes into `loose`. */
type KitBuilder = (kit: PartsKit, gear: any, paints: GymPaints, loose: THREE.Object3D[]) => void;
/* eslint-enable @typescript-eslint/no-explicit-any */

/** A machine is one frame that stands still, and a lever for each part that moves. */
const FRAMES: Record<string, KitBuilder> = {
  'leg-extension': legExtensionFrame,
  'leg-curl': legCurlFrame,
  adduction: adductionFrame,
  'shoulder-press': shoulderPressFrame,
  row: rowFrame,
  'back-extension': backExtensionFrame,
  'calf-raise': calfRaiseFrame,
};
const LEVERS: Record<string, KitBuilder> = {
  'leg-extension': legExtensionLever,
  'leg-curl': legCurlLever,
  'thigh-pad': thighPadLever,
  adduction: adductionLever,
  'shoulder-press': shoulderPressLever,
  'calf-raise': calfRaiseLever,
};

const fromKit =
  (models: Record<string, KitBuilder>): Builder =>
  (gear, paints) => {
    const kit = paints.newKit();
    const loose: THREE.Object3D[] = [];
    models[gear.model!](kit, gear, paints, loose);
    const group = kit.build(gear.model!);
    loose.forEach(part => group.add(part));
    return { group };
  };

const BUILDERS: Record<string, AnyBuilder> = {
  barbell,
  dumbbell,
  barpad: barPad,
  frame: rig,
  rack: squatStand,
  bench,
  flatbench: flatBench,
  calfblock: calfBlock,
  anklehold: ankleHold,
  wall: pillar,
  cable,
  machine: fromKit(FRAMES),
  lever: fromKit(LEVERS),
  stack,
  pull: rowHandle,
  band,
  seat: chair,
};

/** Nothing for a kind that has no body of its own, like the two ends of a rope. */
export function buildEquipment(gear: GearData, paints: GymPaints, lift: MovementData): Equipment | null {
  const build = BUILDERS[gear.kind];
  if (!build) {
    return null;
  }
  const equipment = build(gear, paints, lift);
  castShadows(equipment.group);
  equipment.group.userData.kit = gear.kind;
  return equipment;
}
