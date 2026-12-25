import * as THREE from 'three';
import type { Uniform } from '../scene/room';
import type { Colour } from './ground';
import puffFragment from './shaders/puff.frag.glsl?raw';
import puffVertex from './shaders/puff.vert.glsl?raw';
import type { Spot } from './solids';

/**
 * Chalk off a hand, turf kicked up by a hit: a few dozen specks that spread, slow down and settle.
 */
export class Puffs {
  readonly mesh: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly position: Float32Array;
  private readonly look: Float32Array;
  private readonly velocity: Float32Array;
  private readonly age: Float32Array;
  private next = 0;
  private isAnyInAir = false;

  constructor(
    place: { pixel: Uniform<number> },
    private readonly count = 90,
    colour: Colour = [0.78, 0.85, 0.93],
  ) {
    this.position = new Float32Array(count * 3);
    this.look = new Float32Array(count * 2);
    this.velocity = new Float32Array(count * 3);
    this.age = new Float32Array(count).fill(9);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.position, 3));
    geometry.setAttribute('look', new THREE.BufferAttribute(this.look, 2));
    this.mesh = new THREE.Points(
      geometry,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { pixel: place.pixel, colour: { value: colour } },
        vertexShader: puffVertex,
        fragmentShader: puffFragment,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 8;
    this.mesh.visible = false;
  }

  /** `push`: which way they go, in centimetres a second. `width`: how wide they spread. */
  burst(at: Spot, push: Spot, many: number, width: number, size = 1): void {
    for (let n = 0; n < many; n++) {
      const i = this.next++ % this.count;
      for (let axis = 0; axis < 3; axis++) {
        this.position[i * 3 + axis] = at[axis] + (Math.random() - 0.5) * width * 0.4;
        this.velocity[i * 3 + axis] = push[axis] * (0.3 + Math.random()) + (Math.random() - 0.5) * width * 5;
      }
      this.age[i] = -Math.random() * 0.05;
      this.look[i * 2 + 1] = (0.5 + Math.random() ** 2 * 2.6) * size;
    }
    this.isAnyInAir = true;
  }

  /** `drift`: how the ground under them moves. `sink`: how fast they come down. `life`: in seconds. */
  step(seconds: number, drift: Spot = [0, 0, 0], sink = 26, life = 1.5): void {
    if (!this.isAnyInAir) {
      return;
    }
    this.isAnyInAir = false;
    const slower = Math.exp(-seconds * 3.4);
    for (let i = 0; i < this.count; i++) {
      this.age[i] += seconds;
      if (this.age[i] > life) {
        this.look[i * 2] = 0;
        continue;
      }
      this.isAnyInAir = true;
      for (let axis = 0; axis < 3; axis++) {
        const j = i * 3 + axis;
        this.velocity[j] *= slower;
        this.position[j] += (this.velocity[j] + drift[axis] - (axis === 1 ? sink : 0)) * seconds;
      }
      const lived = Math.max(0, this.age[i]) / life;
      this.look[i * 2] = 0.55 * Math.min(1, lived * 14) * (1 - lived) ** 1.7;
      this.look[i * 2 + 1] *= 1 + seconds * 0.9;
    }
    this.mesh.visible = this.isAnyInAir;
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.geometry.attributes.look.needsUpdate = true;
  }
}
