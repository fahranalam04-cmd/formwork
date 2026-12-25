import * as THREE from 'three';

/** Everything he holds and hits is made of these few materials, all in his own dark finish. */
export const finish = (
  color: string,
  roughness: number,
  metalness = 0,
  more: THREE.MeshPhysicalMaterialParameters = {},
): THREE.MeshPhysicalMaterial =>
  new THREE.MeshPhysicalMaterial({ color, roughness, metalness, envMapIntensity: 1.1, ...more });

export const steel = () => finish('#8f959c', 0.34, 0.85);
export const black = () => finish('#121417', 0.5, 0.1, { clearcoat: 0.3, clearcoatRoughness: 0.4 });
export const gripTape = () => finish('#1b1d20', 0.9);
export const pale = (roughness = 0.62) => finish('#d9dee5', roughness);
