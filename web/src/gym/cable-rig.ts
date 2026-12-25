// Joins a machine that stands still to what moves on it: the handle in his hands, the cable, the pulleys and the
// weights. All of it follows from where his hands are.
import * as THREE from 'three';
import { clamp } from '../maths/numbers';
import { addUnitCable, CABLE, CABLE_SIDES } from './parts/cables';
import type { MachineMaterials } from './parts/finishes';
import { PartsKit } from './parts/kit';
import { v, X, Y } from './parts/placing';
import { pulleyWheel } from './parts/small-parts';
import { roundTube, sweep } from './parts/tubes';

export interface Pulley {
  y: number;
  z: number;
  radius: number;
  /** which way round it turns when he pulls */
  turn: 1 | -1;
}

export interface RigPlan {
  name: string;
  materials: MachineMaterials;
  /** what stands still, what goes up, and what he holds */
  still: PartsKit;
  lifted: PartsKit;
  handle: PartsKit;
  /** how far above his hands the cable begins */
  handleTop: number;
  /** all pulleys, the one above his hands first; their cable is as wide as this wheel */
  pulleys: Pulley[];
  wheelRadius: number;
  /** the angle at which the cable leaves the first pulley on its way to the weights */
  leavesAt: number;
  /** the first pulley hangs in an arm that turns to him, round this z */
  arm?: { parts: PartsKit; z: number };
  /** the last pulley, right above the weights, and the top of the weights when they are down */
  drop: { y: number; z: number };
  stackTop: number;
  /** where his hands are when the weights touch down */
  rest: { y: number; z: number };
}

/** The weights cannot go higher than this. */
const HIGHEST = 112;
/** The piece of cable that lies on the first pulley: one ring every so many radians. */
const RING = 0.06;
const RINGS = 66;

export class CableRig {
  readonly group: THREE.Group;
  readonly handle: THREE.Group;
  /** how far the weights are up, in centimetres */
  lift = 0;
  private readonly weights: THREE.Group;
  private readonly arm: THREE.Group | null;
  private readonly wrap: THREE.Mesh;
  private readonly cable: THREE.InstancedMesh;
  private readonly wheels: THREE.InstancedMesh;
  private readonly cableAtRest: number;
  /** how far the cable goes round the first pulley, and where it leaves it towards his hands */
  private wrapped = 0;
  private readonly touch = v();

  constructor(private readonly plan: RigPlan) {
    this.group = plan.still.build(plan.name);
    this.weights = plan.lifted.build('stack');
    this.handle = plan.handle.build('handle');
    this.arm = plan.arm?.parts.build('swivel') ?? null;
    this.group.add(this.weights, this.handle);
    if (this.arm) {
      this.arm.position.z = plan.arm!.z;
      this.group.add(this.arm);
    }
    this.wrap = this.makeWrap();
    (this.arm ?? this.group).add(this.wrap);

    const unit = addUnitCable(new PartsKit(plan.materials));
    this.cable = this.addCopies('cable', unit, 2);
    const wheel = new PartsKit(plan.materials);
    pulleyWheel(wheel, plan.wheelRadius);
    this.wheels = this.addCopies('pulleys', wheel, plan.pulleys.length);
    this.cableAtRest = this.measureCable(plan.rest.y, plan.rest.z);
  }

  private addCopies(name: string, kit: PartsKit, count: number): THREE.InstancedMesh {
    const copies = new THREE.InstancedMesh(kit.join(), this.plan.materials.solid, count);
    copies.name = name;
    copies.castShadow = copies.receiveShadow = true;
    copies.frustumCulled = false;
    this.group.add(copies);
    return copies;
  }

  /** Runs from the side of the weights. Only as many rings are drawn as the cable touches. */
  private makeWrap(): THREE.Mesh {
    const { pulleys, leavesAt, arm, materials } = this.plan;
    const { y, z, radius } = pulleys[0];
    const path = Array.from({ length: RINGS + 1 }, (_, i) => {
      const angle = leavesAt + i * RING;
      return v(0, y + radius * Math.sin(angle), z - (arm?.z ?? 0) + radius * Math.cos(angle));
    });
    const kit = new PartsKit(materials);
    kit.add('cable', sweep(path, roundTube(CABLE, CABLE_SIDES), X, { open: true }));
    const wrap = new THREE.Mesh(kit.join(), materials.solid);
    wrap.name = 'cableWrap';
    wrap.castShadow = wrap.receiveShadow = true;
    return wrap;
  }

  /** The cable from his hands to the first pulley and round it, for hands at this height and distance. */
  private measureCable(y: number, z: number): number {
    const { pulleys, leavesAt } = this.plan;
    const pulley = pulleys[0];
    const [dz, dy] = [pulley.z - z, pulley.y - y];
    const distance = Math.hypot(dz, dy);
    const radius = Math.min(pulley.radius, distance);
    const angle = Math.atan2(dy, dz) + Math.asin(radius / distance);
    this.wrapped = angle + Math.PI / 2 - leavesAt;
    if (this.wrapped < 0) {
      this.wrapped += Math.PI * 2;
    }
    this.touch.set(0, pulley.y + pulley.radius * Math.cos(angle), pulley.z - pulley.radius * Math.sin(angle));
    return Math.sqrt(distance * distance - radius * radius) + pulley.radius * this.wrapped;
  }

  /** Cheap enough for every frame: it only moves things. */
  setHand({ x, y, z }: { x: number; y: number; z: number }): void {
    const { arm, handleTop, stackTop, drop } = this.plan;
    const hand = v(x, y, z);
    let yaw = 0;
    let away = z;
    if (arm) {
      yaw = Math.atan2(-x, arm.z - z);
      away = arm.z - Math.hypot(x, arm.z - z);
    }
    const pulled = this.measureCable(y, away) - this.cableAtRest;
    this.lift = clamp(pulled, 0, HIGHEST);
    if (arm && this.arm) {
      const out = this.touch.z - arm.z;
      this.arm.rotation.y = yaw;
      this.touch.set(out * Math.sin(yaw), this.touch.y, arm.z + out * Math.cos(yaw));
    }
    const direction = this.touch.clone().sub(hand).normalize();
    const turn = new THREE.Quaternion().setFromUnitVectors(Y, direction);
    this.handle.position.copy(hand);
    this.handle.quaternion.copy(turn);
    this.weights.position.y = this.lift;
    this.wrap.geometry.setDrawRange(0, clamp(Math.ceil(this.wrapped / RING), 0, RINGS) * CABLE_SIDES * 6);

    // the two lengths of cable that change: from his hands to the pulley, and down to the weights
    const start = hand.addScaledVector(direction, handleTop);
    const toPulley = v(1, start.distanceTo(this.touch), 1);
    this.cable.setMatrixAt(0, new THREE.Matrix4().compose(start, turn, toPulley));
    const top = stackTop + this.lift;
    const toWeights = v(1, Math.max(0.1, drop.y - top), 1);
    this.cable.setMatrixAt(
      1,
      new THREE.Matrix4().compose(v(0, top, drop.z), new THREE.Quaternion(), toWeights),
    );
    this.cable.instanceMatrix.needsUpdate = true;
    this.turnPulleys(pulled, yaw);
  }

  private turnPulleys(pulled: number, yaw: number): void {
    const { pulleys, wheelRadius, arm } = this.plan;
    pulleys.forEach(({ y, z, radius, turn }, i) => {
      const isInArm = i === 0 && arm !== undefined;
      const place = new THREE.Matrix4().compose(
        v(0, y, isInArm ? z - arm.z : z),
        new THREE.Quaternion(),
        v(1, radius / wheelRadius, radius / wheelRadius),
      );
      place.multiply(new THREE.Matrix4().makeRotationX((-turn * pulled) / radius));
      if (isInArm) {
        const armTurn = new THREE.Quaternion().setFromAxisAngle(Y, yaw);
        place.premultiply(new THREE.Matrix4().compose(v(0, 0, arm.z), armTurn, v(1, 1, 1)));
      }
      this.wheels.setMatrixAt(i, place);
    });
    this.wheels.instanceMatrix.needsUpdate = true;
  }
}
