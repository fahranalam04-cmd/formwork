import * as THREE from 'three';
import { PARTS } from '../data/muscles';
import { LOOK } from '../scene/look';
import type { Uniform } from '../scene/room';
import { patchMaterial } from '../scene/shader-patches';
import noise from '../scene/shaders/noise.glsl?raw';
import bodyFragment from './shaders/body.frag.glsl?raw';
import bodyVertex from './shaders/body.vert.glsl?raw';
import depth from './shaders/depth.glsl?raw';
import pose from './shaders/pose.glsl?raw';

/** The values his skin is drawn with. What each one does is written beside it in shaders/body.frag.glsl. */
export interface BodyUniforms {
  /** three for every part: his right side, the middle, his left side. 1 chosen, below 0 helping, 2 wrong */
  uChosen: Uniform<Float32Array>;
  uFade: Uniform<number>;
  uLit: Uniform<THREE.Color>;
  uHelp: Uniform<THREE.Color>;
  uWrong: Uniform<THREE.Color>;
  uBody: Uniform<THREE.Color>;
  uSkin: Uniform<THREE.Color>;
  uBone: Uniform<THREE.Color>;
  uTendon: Uniform<THREE.Color>;
  uGlow: Uniform<number>;
  uSweep: Uniform<number>;
  uEffort: Uniform<number>;
  uCalm: Uniform<number>;
  uSport: Uniform<number>;
  uGone: Uniform<number>;
  uTime: Uniform<number>;
  /** 1 while he moves through saved poses, 0 standing still */
  uMoving: Uniform<number>;
  /** how far between the two nearest poses he is, and the same for the shading in his grooves */
  uBetween: Uniform<number>;
  uShadeBetween: Uniform<number>;
  /** seconds into the way in; 99 means he is whole */
  uBuild: Uniform<number>;
}

export function makeBodyUniforms(time: Uniform<number>): BodyUniforms {
  return {
    uChosen: { value: new Float32Array(PARTS.length * 3) },
    uFade: { value: 0 },
    uLit: { value: new THREE.Color(LOOK.lit) },
    uHelp: { value: new THREE.Color(LOOK.help) },
    uWrong: { value: new THREE.Color(LOOK.wrong) },
    uBody: { value: new THREE.Color(LOOK.body) },
    uSkin: { value: new THREE.Color(LOOK.skin) },
    uBone: { value: new THREE.Color(LOOK.bone) },
    uTendon: { value: new THREE.Color(LOOK.tendon) },
    uGlow: { value: LOOK.glow },
    uSweep: { value: 0 },
    uEffort: { value: 1 },
    uCalm: { value: 0 },
    uSport: { value: 0 },
    uGone: { value: 0 },
    uTime: time,
    uMoving: { value: 0 },
    uBetween: { value: 0 },
    uShadeBetween: { value: 0 },
    uBuild: { value: 99 },
  };
}

/** His skin. `plates`: with thin light along the edges of every plate, and dark shorts. */
export function makeBodyMaterial(uniforms: BodyUniforms, plates: boolean): THREE.MeshPhysicalMaterial {
  const material = new THREE.MeshPhysicalMaterial({
    color: '#fff',
    roughness: LOOK.roughness,
    metalness: 0.18,
    clearcoat: 0.12,
    clearcoatRoughness: 0.5,
    side: THREE.FrontSide,
  });
  material.defines = { ...material.defines, PART_SLOTS: PARTS.length * 3, ...(plates && { PLATES: 1 }) };
  patchMaterial(material, plates ? 'body with plates' : 'body', {
    // the pose lines go in first, so the body's own lines can use them
    vertex: `//! after <common>\n${pose}${bodyVertex.replace('//! after <common>\n', '')}`,
    fragment: bodyFragment.replace('//! after <common>\n', heading => `${heading}${noise}`),
    uniforms: uniforms as unknown as Record<string, THREE.IUniform>,
  });
  return material;
}

/** Makes another material follow his movements: the one his shadow is drawn with, for example. */
export function followPose<M extends THREE.Material>(material: M, name: string, uniforms: BodyUniforms): M {
  const { uMoving, uBetween, uBuild, uTime } = uniforms;
  patchMaterial(material, name, {
    vertex: `//! after <common>\n${pose}${depth}`,
    uniforms: { uMoving, uBetween, uBuild, uTime },
  });
  return material;
}
