import * as THREE from 'three';
import type { Point } from '../camera/view';
import type { CastData } from '../data/types';
import { type Kit, SecondMan } from '../figure/second-man';
import type { Keyframe } from '../maths/keyframes';
import { clamp01, radians } from '../maths/numbers';
import type { Uniform } from '../scene/room';
import type { Place } from './place';
import { ALL_GONE, letComeApart, putWhereSaved } from './worn';

/** What he wears, by the joint it belongs to: head, chest, ... */
export type Outfit = Record<string, THREE.Object3D>;

/** Somebody else in the scene: the defender he runs into, the pitcher. */
export class OtherMan {
  readonly group = new THREE.Group();
  readonly at: number;
  readonly x: number;
  readonly z: number;
  /** which way he is turned, in radians */
  readonly turn: number;
  /** for swaying while he waits: no two sway together */
  private readonly offset: number;
  private readonly body: SecondMan;
  private readonly gone: Uniform<number> = { value: 1 };
  private readonly poses: Keyframe[];
  private readonly shades: Keyframe[];
  private readonly movement: CastData;

  constructor(
    private readonly place: Place,
    number: number,
    kit: Kit,
    private readonly outfit: Outfit,
  ) {
    const { cast, men } = place.data;
    const man = men![number];
    this.movement = place.cast!;
    [this.at, this.x, this.z, this.turn] = [man.at, man.x, man.z, radians(man.turn)];
    this.offset = number * 1.7;
    this.poses = Array.from({ length: this.movement.keys }, (_, i): Keyframe => [i, `${cast}#${i}`]);
    this.shades = this.movement.shades.map((i): Keyframe => [i, `${cast}#${i}`]);
    this.body = new SecondMan(place.world.figure, kit);
    this.group.add(this.body.mesh);
    for (const piece of Object.values(outfit)) {
      this.group.add(letComeApart(piece, this.gone));
    }
    this.group.rotation.y = this.turn;
    place.add(this.group);
  }

  hide(): void {
    this.group.visible = false;
  }

  /**
   * `seconds`: since his part began. Before that he waits, swaying a little between his first two moments. False when
   * he is not there at all.
   */
  show(seconds: number, gone: number, at: Point, age: number): boolean {
    this.group.position.set(...at);
    this.gone.value = gone;
    this.body.setGone(gone);
    this.group.visible = gone < ALL_GONE;
    if (!this.group.visible) {
      return false;
    }
    const moment = this.momentAt(seconds, age);
    this.body.pose(this.place.world.poses.saved, this.poses, this.shades, moment);
    for (const [joint, piece] of Object.entries(this.outfit)) {
      putWhereSaved(piece, this.movement.wear[joint], moment);
    }
    return true;
  }

  private momentAt(seconds: number, age: number): number {
    const { real } = this.movement;
    if (seconds <= 0) {
      const sway = 0.5 - 0.5 * Math.cos(age * 2.3 + this.offset);
      return 1 - sway * clamp01(-seconds / 0.25);
    }
    let i = 1;
    while (i < real.length - 2 && seconds > real[i + 1]) {
      i++;
    }
    return Math.min(real.length - 1, i + (seconds - real[i]) / (real[i + 1] - real[i]));
  }
}
