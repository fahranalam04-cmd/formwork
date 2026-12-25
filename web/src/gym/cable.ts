// A cable station in a lift: where it stands, and what he holds at the end of the cable.
import * as THREE from 'three';
import type { GearData, Placed } from '../data/types';
import { radians } from '../maths/numbers';
import { putWhereSaved } from '../places/worn';
import { cableStation, SWIVEL } from './cable-station';
import type { Builder } from './equipment';
import { prepareGroupForGym } from './gym-paints';
import { v } from './parts/placing';
import { HANDLE_TOP, ropeKnot, RopeTail, type RopeEnd, wideGrip } from './rope-handle';

interface CableGear extends GearData {
  path: Placed[];
  /** one handle, a short bar in both hands, one long handle for both, or a rope with a tail for each */
  hold?: 'single' | 'bar' | 'wide' | 'rope';
  /** the height of the pulley */
  pulley: number;
  /** where it stands, and which way: 0 in front of him, 90 on his left, -90 on his right, 180 behind him */
  x?: number;
  z?: number;
  turn?: number;
  /** each hand's distance from the middle, for a bar */
  hands?: number;
  rest?: { y: number; z: number };
  /** a rope: the length of a tail, and which way it goes through his fists (1 or -1) */
  long?: number;
  knob?: number;
}

/** Where the cable is held, and which way the grip lies. A rope also has its knot and two ends. */
interface Hold {
  hand: THREE.Vector3;
  axis: THREE.Vector3;
  rope?: { knot: THREE.Vector3; towards: THREE.Vector3; ends: RopeEnd[] };
}

export const cable: Builder<CableGear> = (gear, paints, lift) => {
  const { path, hold = 'single', pulley: pulleyY, x: atX = 0, z: atZ = 0, turn } = gear;
  const { long = 27, knob = 1 } = gear;
  const angle = radians(turn ?? 0);
  const up = v(0, 1, 0);
  const pulley = v(0, pulleyY, SWIVEL);
  const station = v(atX, 0, atZ);
  /** From the room's directions into the station's. */
  const turnIn = (direction: THREE.Vector3): THREE.Vector3 => direction.clone().applyAxisAngle(up, -angle);
  const toStation = (point: THREE.Vector3): THREE.Vector3 => turnIn(point.clone().sub(station));
  const pulleyInRoom = pulley.clone().applyAxisAngle(up, angle).add(station);

  const spot = new THREE.Object3D();
  const ropeEnds = hold === 'rope' ? lift.gear!.filter(({ kind }) => kind === 'grip') : [];
  const tails = ropeEnds.map(() => new RopeTail(paints));

  const holdRope = (moment: number): Hold => {
    const ends = ropeEnds.map((end): RopeEnd => {
      putWhereSaved(spot, end.path as Placed[], moment);
      const through = v(0, 0, knob).applyQuaternion(spot.quaternion);
      const fist = spot.position.clone();
      return { fist, through, goesIn: fist.clone().addScaledVector(through, -5) };
    });
    const [a, b] = ends;
    const middle = a.goesIn.clone().add(b.goesIn).multiplyScalar(0.5);
    const towards = pulleyInRoom.clone().sub(middle).normalize();
    const half = a.goesIn.distanceTo(b.goesIn) / 2;
    // the tails are as long as they are: the further apart his fists, the nearer the knot
    const knot = middle.addScaledVector(towards, Math.sqrt(Math.max(36, long * long - half * half)));
    const hand = knot.clone().addScaledVector(towards, 9 - HANDLE_TOP);
    return { hand, axis: a.fist.clone().sub(b.fist), rope: { knot, towards, ends } };
  };
  const holdAt = (moment: number): Hold => {
    if (ropeEnds.length) {
      return holdRope(moment);
    }
    putWhereSaved(spot, path, moment);
    const axis = hold === 'single' ? v(0, 0, 1) : v(1, 0, 0);
    return { hand: spot.position.clone(), axis: axis.applyQuaternion(spot.quaternion) };
  };

  /** The weights just leave the stack where the cable is shortest. */
  const findRest = (): { y: number; z: number } => {
    let shortest = Infinity;
    let rest = { y: 0, z: 0 };
    for (let moment = lift.ready; moment < path.length; moment++) {
      const hand = toStation(holdAt(moment).hand);
      const length = hand.distanceTo(pulley);
      if (length < shortest) {
        shortest = length;
        hand.lerp(pulley, 1.5 / length);
        rest = { y: hand.y, z: SWIVEL - Math.hypot(hand.x, SWIVEL - hand.z) };
      }
    }
    return rest;
  };

  const isForBoth = hold === 'rope' || hold === 'wide';
  const isPlaced = turn !== undefined;
  const rig = cableStation({
    attachment: hold === 'bar' ? 'bar' : 'single',
    pulleyY,
    handX: gear.hands ?? path[0][0],
    rest: gear.rest ?? (isPlaced ? findRest() : undefined),
  });
  const group = new THREE.Group();
  rig.group.position.copy(station);
  rig.group.rotation.y = angle;
  group.add(rig.group);
  prepareGroupForGym(group, paints.place);
  if (isForBoth) {
    rig.handle.children.forEach(part => (part.visible = false)); // the rope or the long grip takes its place
    rig.handle.add(hold === 'rope' ? ropeKnot(paints) : wideGrip(paints));
  }
  tails.forEach(tail => group.add(tail.group));

  const follow = (moment: number): void => {
    if (!isPlaced) {
      putWhereSaved(spot, path, moment);
      const { x, y, z } = spot.position;
      rig.setHand({ x, y, z: z - atZ });
      return;
    }
    const { hand, axis, rope } = holdAt(moment);
    rig.setHand(toStation(hand));
    // the handle hangs from the cable, and turns round it until it lies in his hand
    const along = v(0, 1, 0).applyQuaternion(rig.handle.quaternion);
    const across = turnIn(axis);
    across.addScaledVector(along, -across.dot(along)).normalize();
    const third = v().crossVectors(across, along);
    rig.handle.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(across, along, third));
    tails.forEach((tail, i) => tail.lay(rope!.knot, rope!.towards, rope!.ends[i]));
  };
  return { group, follow };
};
