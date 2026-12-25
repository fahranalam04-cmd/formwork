import * as THREE from 'three';
import type { Point } from '../camera/view';
import { ADDED_LIGHT } from '../light/glow';
import { clamp01 } from '../maths/numbers';
import trailFragment from './shaders/trail.frag.glsl?raw';
import trailVertex from './shaders/trail.vert.glsl?raw';

const STEPS = 26;
/** How much of the past it shows, in seconds. */
const SPAN = 0.16;

/**
 * The light a racket or club leaves behind it: a thin sheet from where it was a moment ago to where it is now.
 * Only a fast swing leaves one.
 */
export class SwingTrail {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;

  constructor() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(STEPS * 6), 3));
    geometry.setAttribute('strength', new THREE.BufferAttribute(new Float32Array(STEPS * 2), 1));
    const corners: number[] = [];
    for (let i = 0; i < STEPS - 1; i++) {
      corners.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    geometry.setIndex(corners);
    this.mesh = new THREE.Mesh(
      geometry,
      new THREE.ShaderMaterial({
        ...ADDED_LIGHT,
        side: THREE.DoubleSide,
        vertexShader: trailVertex,
        fragmentShader: trailFragment,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 8;
    this.mesh.visible = false;
  }

  hide(): void {
    this.mesh.visible = false;
  }

  /** `edgesAt(seconds)` says where the outer and the inner edge of the tool are at a time. */
  draw(edgesAt: (seconds: number) => [outer: Point, inner: Point], now: number): void {
    this.mesh.visible = true;
    const { position, strength } = this.mesh.geometry.attributes;
    let before: Point | null = null;
    for (let i = 0; i < STEPS; i++) {
      const age = i / (STEPS - 1);
      const [outer, inner] = edgesAt(now - age * SPAN);
      position.array.set(outer, i * 6);
      position.array.set(inner, i * 6 + 3);
      const way = before ? Math.hypot(...outer.map((v, a) => v - before![a])) : 0;
      const speed = way / (SPAN / (STEPS - 1));
      before = outer;
      const bright = (1 - age) ** 1.7 * clamp01((speed - 500) / 1700) * 0.34;
      strength.array[i * 2] = bright;
      strength.array[i * 2 + 1] = 0;
      if (i === 1) {
        strength.array[0] = bright; // the newest edge has no speed of its own yet
      }
    }
    position.needsUpdate = true;
    strength.needsUpdate = true;
  }
}
