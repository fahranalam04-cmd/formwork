// What is around him: a dark room with haze, the platform he stands on, and his reflection in it.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { LOOK } from './look';
import backdropFragment from './shaders/backdrop.frag.glsl?raw';
import backdropVertex from './shaders/backdrop.vert.glsl?raw';
import floorFragment from './shaders/floor.frag.glsl?raw';
import floorVertex from './shaders/floor.vert.glsl?raw';
import mirrorFragment from './shaders/mirror.frag.glsl?raw';
import mirrorVertex from './shaders/mirror.vert.glsl?raw';
import noise from './shaders/noise.glsl?raw';

/** A value the shaders read. */
export interface Uniform<T> {
  value: T;
}
/** A mesh whose shader values are known by name. */
export type ShaderMesh<Uniforms extends object> = THREE.Mesh<
  THREE.BufferGeometry,
  THREE.ShaderMaterial & { uniforms: Uniforms }
>;

export type Backdrop = ShaderMesh<{
  darkColour: Uniform<THREE.Color>;
  lightColour: Uniform<THREE.Color>;
  centre: Uniform<THREE.Vector2>;
  resolution: Uniform<THREE.Vector2>;
}>;

export function makeBackdrop(time: Uniform<number>): Backdrop {
  const uniforms = {
    darkColour: { value: new THREE.Color(LOOK.roomDark) },
    lightColour: { value: new THREE.Color(LOOK.roomLight) },
    uTime: time,
    centre: { value: new THREE.Vector2(0.5, 0.56) },
    resolution: { value: new THREE.Vector2(1, 1) },
    haze: { value: 1 },
  };
  const backdrop = new THREE.Mesh(
    new THREE.SphereGeometry(1500, 32, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader: backdropVertex,
      fragmentShader: noise + backdropFragment,
    }),
  );
  backdrop.renderOrder = -10;
  backdrop.frustumCulled = false;
  return backdrop as unknown as Backdrop;
}

export type Floor = ShaderMesh<{
  colour: Uniform<THREE.Color>;
  /** 0: the floor is gone */
  strength: Uniform<number>;
  /** 0: no rings on it */
  rings: Uniform<number>;
  /** how far out the rings have been drawn, in centimetres */
  reach: Uniform<number>;
  /** where the ripple is, in centimetres from the middle, and how strong it is */
  wave: Uniform<number>;
  surge: Uniform<number>;
}>;

export function makeFloor(): Floor {
  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.lights,
    {
      colour: { value: new THREE.Color(LOOK.roomLight) },
      strength: { value: 1 },
      rings: { value: 1 },
      reach: { value: 999 },
      wave: { value: -99 },
      surge: { value: 0 },
    },
  ]);
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(420, 96).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms,
      lights: true,
      vertexShader: floorVertex,
      fragmentShader: floorFragment,
    }),
  );
  floor.renderOrder = -5;
  floor.receiveShadow = true;
  return floor as unknown as Floor;
}

/**
 * Polished floor: he is drawn once more from below and laid softly over the platform, fading and blurring the
 * higher up he goes. `hidden` is asked every time which things must stay out of the reflection.
 */
export function makeMirror(renderer: THREE.WebGLRenderer, hidden: () => THREE.Object3D[]): Reflector {
  const mirror = new Reflector(new THREE.CircleGeometry(150, 64), {
    textureWidth: 640,
    textureHeight: 640,
    multisample: 0,
    clipBias: 0.02,
    shader: {
      name: 'Floor',
      // the first three are filled in by the Reflector itself
      uniforms: {
        color: { value: null },
        tDiffuse: { value: null },
        textureMatrix: { value: null },
        strength: { value: 1 },
      },
      vertexShader: mirrorVertex,
      fragmentShader: mirrorFragment,
    },
  });
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.y = 0.04;
  mirror.renderOrder = -4;
  Object.assign(mirror.material, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });

  const drawReflection = mirror.onBeforeRender;
  mirror.onBeforeRender = (...args) => {
    const hide = hidden().filter(thing => thing.visible);
    const shadowsDue = renderer.shadowMap.needsUpdate;
    hide.forEach(thing => (thing.visible = false));
    renderer.shadowMap.needsUpdate = false; // the shadows are the same from below: drawn once is enough
    drawReflection.apply(mirror, args);
    renderer.shadowMap.needsUpdate = shadowsDue;
    hide.forEach(thing => (thing.visible = true));
  };
  return mirror;
}
