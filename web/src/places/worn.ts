import * as THREE from 'three';
import type { Placed } from '../data/types';
import { readCurve } from '../maths/keyframes';
import { clamp } from '../maths/numbers';
import type { Uniform } from '../scene/room';
import { patchMaterial } from '../scene/shader-patches';
import comeApartFragment from './shaders/come-apart.frag.glsl?raw';
import comeApartVertex from './shaders/come-apart.vert.glsl?raw';

/** From here on (0 there, 1 gone) nothing of it is left to draw. */
export const ALL_GONE = 0.87;

/** Lets something come and go in small pieces, the way he does. `gone` is 0 to 1. */
export function letComeApart<T extends THREE.Object3D>(thing: T, gone: Uniform<number>): T {
  thing.traverse(part => {
    if (!(part instanceof THREE.Mesh)) {
      return;
    }
    part.material = part.material.clone();
    patchMaterial(part.material, 'comes apart', {
      vertex: comeApartVertex,
      fragment: comeApartFragment,
      uniforms: { uGone: gone },
    });
    part.castShadow = true;
    part.receiveShadow = true;
    part.frustumCulled = false;
  });
  return thing;
}

const from = new THREE.Quaternion();
const to = new THREE.Quaternion();

/** Puts something where it was saved for a moment. It moves exactly as his skin does between two moments. */
export function putWhereSaved(thing: THREE.Object3D, saved: Placed[], moment: number): void {
  const i = clamp(Math.floor(moment), 0, saved.length - 2);
  const [x, y, z] = readCurve(saved, moment);
  thing.position.set(x, y, z);
  from.set(saved[i][3], saved[i][4], saved[i][5], saved[i][6]);
  to.set(saved[i + 1][3], saved[i + 1][4], saved[i + 1][5], saved[i + 1][6]);
  thing.quaternion.copy(from.slerp(to, moment - i));
}
