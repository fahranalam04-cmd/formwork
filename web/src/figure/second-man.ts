import * as THREE from 'three';
import { PARTS } from '../data/muscles';
import type { Keyframe } from '../maths/keyframes';
import { type BodyUniforms, followPose, makeBodyMaterial } from './body-material';
import { type Figure, setPose } from './figure';
import type { SavedPoses } from './pose-store';

export interface Kit {
  uBody: string;
  uSkin: string;
  uTendon: string;
}

/**
 * Another man, for sports that need two: the same body in a pose of his own, in darker kit and without the light
 * along his plates. He can come apart cell by cell and come back.
 */
export class SecondMan {
  readonly mesh: THREE.Mesh;
  private readonly uniforms: BodyUniforms;
  private readonly geometry = new THREE.BufferGeometry();

  constructor(figure: Figure, kit: Kit) {
    const { geometry } = figure;
    this.geometry.setIndex(geometry.index);
    for (const [name, data] of Object.entries(geometry.attributes)) {
      this.geometry.setAttribute(name, data);
    }
    // he shares the light and the time with the first man; what is listed here is his own
    this.uniforms = {
      ...figure.uniforms,
      uMoving: { value: 1 },
      uBetween: { value: 0 },
      uShadeBetween: { value: 0 },
      uChosen: { value: new Float32Array(PARTS.length * 3) },
      uFade: { value: 0 },
      uGone: { value: 1 },
      uBuild: { value: 99 },
      uBody: { value: new THREE.Color(kit.uBody) },
      uSkin: { value: new THREE.Color(kit.uSkin) },
      uTendon: { value: new THREE.Color(kit.uTendon) },
    };
    this.mesh = new THREE.Mesh(this.geometry, makeBodyMaterial(this.uniforms, false));
    this.mesh.customDepthMaterial = followPose(new THREE.MeshDepthMaterial(), 'body shadow', this.uniforms);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
  }

  pose(saved: SavedPoses, poses: Keyframe[], shades: Keyframe[], at: number): void {
    setPose(this.geometry, saved, poses, shades, at, this.uniforms);
  }

  /** How much of him has dissolved, 0 to 1. */
  setGone(amount: number): void {
    this.uniforms.uGone.value = amount;
    this.mesh.visible = amount < 0.87;
    this.mesh.castShadow = amount < 0.45;
  }
}
