import * as THREE from 'three';
import type { Point } from '../camera/view';
import type { BallData } from '../data/types';
import { readCurve } from '../maths/keyframes';
import { smoothest } from '../maths/numbers';
import type { Place } from '../places/place';
import { BALLS } from './balls';

const GRAVITY = 981;

export interface BallMoment {
  /** seconds since the movement began, or null while he gets ready */
  time: number | null;
  /** the moment of the recording, for a ball he carries */
  moment: number;
  /** how much of it can be seen while he gets ready */
  shown: number;
  /** how much of the last ball can still be seen while he steps back for another */
  lastBall: number;
}

/** The ball: waiting, carried or on its way to him before the hit, and gone after it. */
export class BallInPlay {
  readonly mesh: THREE.Object3D;
  private readonly direction = new THREE.Vector3();
  private readonly nose = new THREE.Vector3(0, -1, 0);

  constructor(
    readonly data: BallData,
    private readonly studioCamera: () => THREE.Camera,
  ) {
    this.mesh = BALLS[data.kind]();
    this.mesh.traverse(part => {
      if (part instanceof THREE.Mesh) {
        part.material.transparent = true;
      }
    });
  }

  step({ time, moment, shown, lastBall }: BallMoment, place: Place | null): void {
    const { data, mesh } = this;
    if (place?.flight && (lastBall > 0.01 || (time !== null && time >= data.at))) {
      if (lastBall > 0.01) {
        this.follow(place, 1e9, lastBall);
      } else {
        this.follow(place, (time ?? 0) - data.at, 1);
      }
      return;
    }
    const sinceHit = time === null ? -1 : time - data.at;
    const isCarried =
      !!data.carry && (time === null || (data.toss === undefined ? sinceHit < 0 : time < data.toss));
    let at: Point | null = null;
    let velocity: Point = [0, 1, 0];
    if (isCarried) {
      at = readCurve(data.carry!, moment);
    } else if (sinceHit >= 0 && data.out) {
      [at, velocity] = this.fly(data.out, sinceHit);
    } else if (data.in && time !== null) {
      [at, velocity] = this.fly(data.in, sinceHit);
    } else if (!data.in) {
      at = data.point;
    }
    const lasts = data.gone ?? 0.8;
    if (!at || sinceHit > lasts) {
      mesh.visible = false;
      return;
    }
    // it fades in and out at its real size
    let seen = shown;
    if (sinceHit >= 0) {
      seen = 1;
    } else if (data.in && !data.carry) {
      seen = smoothest((sinceHit + (data.lead ?? 0.8)) / 0.25);
    }
    seen *= 1 - smoothest((sinceHit - lasts * 0.5) / (lasts * 0.5));
    mesh.visible = seen >= 0.01;
    if (!mesh.visible) {
      return;
    }
    mesh.position.set(at[0], Math.max(at[1], data.r ?? 2), at[2]);
    mesh.scale.setScalar(1);
    this.fade(seen);
    if (data.kind === 'shuttle') {
      // a shuttle flies cork first
      mesh.quaternion.setFromUnitVectors(this.nose, this.direction.set(...velocity).normalize());
    } else if (sinceHit > 0 || (data.in && !isCarried)) {
      mesh.rotation.set((data.spin ?? 6) * sinceHit, 0, 0.3);
    }
  }

  /** Thrown from the point of the hit; before the hit the time is negative and it is still on its way in. */
  private fly(velocity: Point, seconds: number): [at: Point, velocity: Point] {
    const { drag = 0, fall = 1, point } = this.data;
    const way = drag ? (1 - Math.exp(-drag * seconds)) / drag : seconds;
    const gravity = GRAVITY * fall;
    const at = point.map(
      (v, axis) => v + velocity[axis] * way - (axis === 1 ? 0.5 * gravity * seconds * seconds : 0),
    );
    const speed = velocity.map(
      (v, axis) => v * Math.exp(-drag * seconds) - (axis === 1 ? gravity * seconds : 0),
    );
    return [at as Point, speed as Point];
  }

  /** After the hit the place knows where the ball is. */
  private follow(place: Place, seconds: number, seen: number): void {
    const { data, mesh } = this;
    const at = place.ballAt(seconds);
    mesh.visible = true;
    mesh.position.set(...at);
    // far away it is never smaller than the eye can follow
    const distance = this.studioCamera().position.distanceTo(mesh.position);
    mesh.scale.setScalar(Math.max(1, (place.pixel.value * distance * 4.6) / (data.r ?? 3)));
    this.fade(seen);
    if (data.kind === 'shuttle') {
      const next = place.ballAt(seconds + 0.02);
      this.direction.set(next[0] - at[0], next[1] - at[1], next[2] - at[2]);
      if (this.direction.length() > 0.2) {
        mesh.quaternion.setFromUnitVectors(this.nose, this.direction.normalize());
      }
    } else {
      const axis = new THREE.Vector3(Math.cos(place.heading), 0, -Math.sin(place.heading));
      const backspin = (data.spin ?? 1) < 0 ? -0.35 : 1;
      mesh.quaternion.setFromAxisAngle(axis, (place.flight?.turnAt(seconds) ?? 0) * backspin);
    }
  }

  private fade(seen: number): void {
    this.mesh.traverse(part => {
      if (part instanceof THREE.Mesh) {
        part.material.opacity = seen;
        part.castShadow = seen > 0.5;
      }
    });
  }
}
