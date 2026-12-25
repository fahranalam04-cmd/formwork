// What the solid things in a place are painted with: ordinary three.js materials that also know how to arrive.
import * as THREE from 'three';
import type { Uniform } from '../scene/room';
import { patchMaterial } from '../scene/shader-patches';
import paintFragment from './shaders/paint.frag.glsl?raw';
import paintVertex from './shaders/paint.vert.glsl?raw';
import gymFragment from './shaders/paint-gym.frag.glsl?raw';
import reveal from './shaders/reveal.glsl?raw';

/** How far a place has been drawn, and (in the gym) how far from the camera it breaks away. */
export interface Arriving {
  reach: Uniform<number>;
  clear?: Uniform<number>;
}

const REVEAL = `//! after <common>\n${reveal}\n`;

/** Lets a material arrive with its place. */
export function letArrive(material: THREE.Material, { reach }: Arriving): void {
  patchMaterial(material, 'arrives', {
    vertex: paintVertex,
    fragment: REVEAL + paintFragment,
    uniforms: { uReach: reach },
  });
}

/** The same for gym equipment, which also keeps its highlights down and gets out of the way. */
export function letArriveInGym(material: THREE.Material, { reach, clear }: Arriving): void {
  patchMaterial(material, 'arrives in the gym', {
    vertex: paintVertex,
    fragment: REVEAL + gymFragment,
    uniforms: { uReach: reach, uClear: clear ?? { value: 0 } },
  });
}

type Look = THREE.MeshPhysicalMaterialParameters;

const plain = (color: string, roughness: number, metalness: number, more: Look): THREE.MeshPhysicalMaterial =>
  new THREE.MeshPhysicalMaterial({ color, roughness, metalness, envMapIntensity: 1.1, ...more });

export function paint(
  place: Arriving,
  colour: string,
  roughness = 0.5,
  metalness = 0.1,
  more: Look = {},
): THREE.MeshPhysicalMaterial {
  const material = plain(colour, roughness, metalness, more);
  letArrive(material, place);
  return material;
}

export function gymPaint(
  place: Arriving,
  colour: string,
  roughness = 0.5,
  metalness = 0.1,
  more: Look = {},
): THREE.MeshPhysicalMaterial {
  const material = plain(colour, roughness, metalness, more);
  letArriveInGym(material, place);
  return material;
}
