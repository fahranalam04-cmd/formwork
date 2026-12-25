import * as THREE from 'three';
import type { Point } from '../camera/view';
import { ADDED_LIGHT } from './glow';
import dustFragment from './shaders/dust.frag.glsl?raw';
import dustVertex from './shaders/dust.vert.glsl?raw';
import spot from './shaders/spot.glsl?raw';

const SPECKS = 300;

export interface DustLook {
  time: number;
  /** how much light there is in the room for it to catch */
  strength: number;
  /** what the camera looks at, and from how far */
  centre: Point;
  distance: number;
  /** pixels for one centimetre at one centimetre away */
  pixels: number;
  /** 1: the words are beside him, so the dust stays away from there. 0 on a phone */
  side: number;
}

/** Dust drifting slowly through the studio light. */
export class Dust {
  readonly points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;

  constructor(random: () => number) {
    const geometry = new THREE.BufferGeometry();
    const seeds = new Float32Array(SPECKS * 3).map(() => random());
    geometry.setAttribute('position', new THREE.BufferAttribute(seeds, 3));
    this.points = new THREE.Points(
      geometry,
      new THREE.ShaderMaterial({
        ...ADDED_LIGHT,
        uniforms: {
          time: { value: 0 },
          strength: { value: 0 },
          centre: { value: new THREE.Vector3() },
          pixels: { value: 1 },
          focus: { value: 500 },
          side: { value: 1 },
        },
        vertexShader: dustVertex,
        fragmentShader: spot + dustFragment,
      }),
    );
    this.points.frustumCulled = false;
    this.points.renderOrder = 8;
  }

  set(look: DustLook): void {
    const { uniforms } = this.points.material;
    uniforms.time.value = look.time;
    uniforms.strength.value = look.strength;
    uniforms.centre.value.set(...look.centre);
    uniforms.pixels.value = look.pixels;
    uniforms.focus.value = look.distance;
    uniforms.side.value = look.side;
  }
}
