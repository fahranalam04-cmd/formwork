import * as THREE from 'three';
import dropFragment from './shaders/drop.frag.glsl?raw';
import dropVertex from './shaders/drop.vert.glsl?raw';
import type { Spot } from './solids';

/** A little less than real gravity: the drops hang a moment longer. */
const GRAVITY = 860;

export interface Splash {
  /** how fast it opens like a crown, and how fast it goes up */
  out: number;
  rise: number;
  /** which way the whole of it leans, sideways and forwards */
  push: [number, number];
  /** how wide it starts, the largest drop in centimetres, and over how many seconds it comes up */
  width: number;
  size: number;
  spread: number;
}

/**
 * Water thrown up: cut drops, not dots. Each one flies as a thrown drop does, stretches along its own way, and is
 * gone when it is back in the water.
 */
export class Spray {
  readonly mesh: THREE.InstancedMesh;
  private readonly position: Float32Array;
  private readonly velocity: Float32Array;
  private readonly size: Float32Array;
  private readonly wait: Float32Array;
  private next = 0;
  private isAnyInAir = false;
  private readonly matrix = new THREE.Matrix4();
  private readonly turn = new THREE.Quaternion();
  private readonly direction = new THREE.Vector3();
  private readonly at = new THREE.Vector3();
  private readonly stretch = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly nothing = new THREE.Matrix4().makeScale(0, 0, 0);

  constructor(
    private readonly count: number,
    private readonly waterLevel: number,
  ) {
    this.position = new Float32Array(count * 3);
    this.velocity = new Float32Array(count * 3);
    this.size = new Float32Array(count);
    this.wait = new Float32Array(count);
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: dropVertex,
      fragmentShader: dropFragment,
    });
    this.mesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), material, count);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
    for (let i = 0; i < count; i++) {
      this.mesh.setMatrixAt(i, this.nothing);
    }
  }

  throw(at: Spot, many: number, { out, rise, push, width, size, spread }: Splash): void {
    for (let n = 0; n < many; n++) {
      const i = this.next++ % this.count;
      const angle = Math.random() * 6.283;
      const [x, z] = [Math.cos(angle), Math.sin(angle)];
      const outside = Math.random();
      const r = width * (0.4 + 0.6 * outside);
      this.position.set([at[0] + x * r, at[1], at[2] + z * r], i * 3);
      const up = rise * (0.25 + 0.75 * Math.random() ** 1.6);
      const outwards = out * (0.35 + outside * 0.9);
      this.velocity.set([x * outwards + push[0], up, z * outwards + push[1]], i * 3);
      this.size[i] = size * (0.22 + 0.78 * Math.random() ** 3);
      this.wait[i] = Math.random() * spread;
    }
    this.isAnyInAir = true;
  }

  /** `drift`: how fast the water goes past him. */
  step(seconds: number, drift: number): void {
    if (!this.isAnyInAir || seconds <= 0) {
      return;
    }
    this.isAnyInAir = false;
    const { position, velocity } = this;
    const slower = Math.exp(-seconds * 0.9);
    for (let i = 0; i < this.count; i++) {
      if (!this.size[i]) {
        continue;
      }
      this.isAnyInAir = true;
      this.wait[i] -= seconds;
      if (this.wait[i] > 0) {
        continue;
      }
      const [x, y, z] = [i * 3, i * 3 + 1, i * 3 + 2];
      velocity[x] *= slower;
      velocity[z] *= slower;
      velocity[y] -= GRAVITY * seconds;
      position[x] += velocity[x] * seconds;
      position[y] += velocity[y] * seconds;
      position[z] += (velocity[z] + drift) * seconds;
      const isBackInWater = position[y] < this.waterLevel && velocity[y] < 0;
      if (isBackInWater) {
        this.size[i] = 0;
        this.mesh.setMatrixAt(i, this.nothing);
      } else {
        this.placeDrop(i);
      }
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  private placeDrop(i: number): void {
    const size = this.size[i];
    this.direction.fromArray(this.velocity, i * 3);
    const speed = this.direction.length() || 1;
    this.turn.setFromUnitVectors(this.up, this.direction.divideScalar(speed));
    this.stretch.set(size, size * (1 + speed * 0.009), size);
    this.matrix.compose(this.at.fromArray(this.position, i * 3), this.turn, this.stretch);
    this.mesh.setMatrixAt(i, this.matrix);
  }
}
