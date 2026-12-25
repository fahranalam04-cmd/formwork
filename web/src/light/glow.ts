import * as THREE from 'three';

/** Light that is added to the picture instead of covering it. */
export const ADDED_LIGHT = {
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
} as const;
