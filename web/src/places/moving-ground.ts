import * as THREE from 'three';
import { clamp01, smoothest } from '../maths/numbers';
import type { Uniform } from '../scene/room';
import type { GroundSign } from './ground-sign';
import type { PlaceMoment } from './place';

/** How fast his standing foot moves back when he runs, in centimetres a second. */
const RUNNING = 223;

/**
 * He runs or swims on the spot, and the ground goes by. The same piece comes round again and again, so it never ends.
 * It goes as fast as his standing foot moves back, so that he never skates.
 */
export class MovingGround {
  readonly group = new THREE.Group();
  readonly signs: GroundSign[] = [];
  /** 0 standing, 1 at full speed */
  pace = 0;
  private gone = 0;

  constructor(
    /** centimetres after which it looks the same again */
    private readonly every: number,
    private readonly run: Uniform<number>,
    private readonly speed = RUNNING,
  ) {}

  /** `flow`: seconds that have passed for him, which may be below zero. */
  step(flow: number, { seconds, time }: PlaceMoment): void {
    this.pace = clamp01(this.pace + seconds * (time !== null ? 1.4 : -2));
    this.gone += flow * this.speed * smoothest(this.pace);
    this.run.value = this.gone;
    const rounds = Math.floor(this.gone / this.every);
    this.group.position.z = -(this.gone - rounds * this.every);
    this.signs.forEach((sign, i) => {
      const number = (((rounds + i) % 10) + 10) % 10;
      sign.write(String(number * 10 || 100));
    });
  }
}
