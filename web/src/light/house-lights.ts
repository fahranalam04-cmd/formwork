import type { App } from '../app';
import { ease } from '../maths/numbers';
import { LOOK } from '../scene/look';

/** Every light of the studio as a part of its full strength. */
export interface LightLevels {
  /** the lamp in front of him, and the two behind him */
  key: number;
  rimLeft: number;
  rimRight: number;
  /** the reflections of the big lamps on his plates, and a little light from everywhere */
  environment: number;
  fill: number;
  /** the wall behind him, the floor, and what the dust catches */
  backdrop: number;
  floor: number;
  dust: number;
}

export function setLights({ studio, state }: App, levels: LightLevels): void {
  studio.lights.dim(levels.key, levels.rimLeft, levels.rimRight);
  studio.lights.fill.intensity = levels.fill;
  studio.scene.environmentIntensity = levels.environment;
  studio.backdrop.material.uniforms.lightColour.value.set(LOOK.roomLight).multiplyScalar(levels.backdrop);
  studio.floor.material.uniforms.strength.value = levels.floor;
  state.roomLight = levels.dust;
}

/** Without the way in, the lights come up one after another. After this many seconds they are all on. */
export const LIGHTS_UP = 3.4;

export function lightsAfter(seconds: number): LightLevels {
  const front = ease((seconds - 1) / 1.7);
  const right = ease((seconds - 0.5) / 1.2);
  return {
    key: front,
    rimLeft: ease((seconds - 0.1) / 1.1),
    rimRight: right,
    environment: 0.42 * front,
    fill: 0.1 * front,
    backdrop: ease((seconds - 0.6) / 2),
    floor: front,
    dust: right * 0.9,
  };
}
