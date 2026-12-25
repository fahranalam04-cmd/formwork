// What happens to a picture after it has been drawn: a soft glow round bright things, then the film look.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import type { Uniform } from './room';
import filmFragment from './shaders/film.frag.glsl?raw';
import filmVertex from './shaders/film.vert.glsl?raw';

export interface FilmUniforms {
  time: Uniform<number>;
  size: Uniform<THREE.Vector2>;
  /** where on the page he is, and how much of the light is gone */
  dusk: Uniform<THREE.Vector3>;
}

export function makeFilm(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
): { composer: EffectComposer; uniforms: FilmUniforms; steps: FilmSteps } {
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  const glow = makeGlow();
  composer.addPass(glow);
  const output = new OutputPass();
  // what it would find out by itself while it draws for the first time
  output.material.defines = { SRGB_TRANSFER: '', ACES_FILMIC_TONE_MAPPING: '' };
  composer.addPass(output);
  const film = new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      time: { value: 0 },
      corners: { value: 0.9 },
      grain: { value: 0.035 },
      size: { value: new THREE.Vector2(1, 1) },
      dusk: { value: new THREE.Vector3() },
    },
    vertexShader: filmVertex,
    fragmentShader: filmFragment,
  });
  composer.addPass(film);
  const between = sheetsOf([
    glow.materialHighPassFilter,
    ...glow.separableBlurMaterials,
    glow.compositeMaterial,
    glow.blendMaterial,
    output.material,
  ]);
  const steps = { between, last: sheetsOf([film.material]) };
  return { composer, uniforms: film.uniforms as unknown as FilmUniforms, steps };
}

/** Every step of the film look: the ones that draw for the next step, and the last, which draws on the screen. */
export interface FilmSteps {
  between: THREE.Group;
  last: THREE.Group;
}

/** One sheet for every step, never drawn: the graphics driver gets the steps ready from them. */
function sheetsOf(materials: THREE.Material[]): THREE.Group {
  const sheet = new THREE.PlaneGeometry(2, 2);
  sheet.deleteAttribute('normal'); // three.js draws its own sheets without: with it, these would be other programs
  return new THREE.Group().add(...materials.map(material => new THREE.Mesh(sheet, material)));
}

function makeGlow(): UnrealBloomPass {
  const glow = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.07, 0.6, 0.86);
  // One bad pixel (a division by zero somewhere) would spread through the glow into a white square, so anything
  // that is not a normal brightness counts as black.
  const bright = glow.materialHighPassFilter;
  bright.fragmentShader = bright.fragmentShader.replace(
    'float v = luminance( texel.xyz );',
    `if (!(texel.r >= 0. && texel.r < 1e4 && texel.g >= 0. && texel.g < 1e4 && texel.b >= 0. && texel.b < 1e4)) {
      texel = vec4(0.);
    }
    texel = min(texel, vec4(6.));
    float v = luminance(texel.xyz);`,
  );
  return glow;
}
