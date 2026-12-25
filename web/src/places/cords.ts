import * as THREE from 'three';
import type { Uniform } from '../scene/room';
import cordFragment from './shaders/cord.frag.glsl?raw';
import cordVertex from './shaders/cord.vert.glsl?raw';
import reveal from './shaders/reveal.glsl?raw';
import type { Spot } from './solids';

export interface CordLook {
  tint?: [number, number, number];
  glow?: number;
  /** a streak of light instead of a real cord */
  isLight?: boolean;
}
/** What the cords need to know about their place. */
export interface CordPlace {
  reach: Uniform<number>;
  pixel: Uniform<number>;
  far: Uniform<number>;
}
export type Line = [from: Spot, to: Spot];

/** Many cords, drawn in one go. */
export class Cords {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  readonly from: THREE.InstancedBufferAttribute;
  readonly to: THREE.InstancedBufferAttribute;
  private readonly strength: THREE.InstancedBufferAttribute;

  constructor(
    readonly count: number,
    radius: number,
    place: CordPlace,
    { tint = [0.8, 0.87, 0.95], glow = 0.42, isLight = false }: CordLook = {},
  ) {
    this.from = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
    this.to = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
    this.strength = new THREE.InstancedBufferAttribute(new Float32Array(count).fill(1), 1);
    const geometry = new THREE.InstancedBufferGeometry();
    const one = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
    geometry.index = one.index;
    geometry.setAttribute('position', one.attributes.position);
    geometry.setAttribute('from', this.from);
    geometry.setAttribute('to', this.to);
    geometry.setAttribute('strength', this.strength);
    geometry.instanceCount = count;
    this.mesh = new THREE.Mesh(
      geometry,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: isLight ? THREE.AdditiveBlending : THREE.NormalBlending,
        uniforms: {
          uReach: place.reach,
          pixel: place.pixel,
          far: place.far,
          radius: { value: radius },
          tint: { value: new THREE.Vector3(...tint) },
          glow: { value: glow },
          isLight: { value: isLight ? 1 : 0 },
        },
        vertexShader: cordVertex,
        fragmentShader: reveal + cordFragment,
      }),
    );
    this.mesh.frustumCulled = false;
  }

  set(i: number, from: Spot, to: Spot, strength = 1): void {
    this.from.setXYZ(i, from[0], from[1], from[2]);
    this.to.setXYZ(i, to[0], to[1], to[2]);
    this.strength.array[i] = strength;
  }

  update(): void {
    this.from.needsUpdate = true;
    this.to.needsUpdate = true;
    this.strength.needsUpdate = true;
  }
}

/** Cords that never move. */
export function stretchCords(lines: Line[], radius: number, place: CordPlace, look?: CordLook): THREE.Mesh {
  const cords = new Cords(lines.length, radius, place, look);
  lines.forEach(([from, to], i) => cords.set(i, from, to));
  cords.update();
  return cords.mesh;
}
