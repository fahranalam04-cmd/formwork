// Where a part goes: matrices that move and turn it. Centimetres, y up, and the person using the machine looks along
// +z, so +x is on their left.
import * as THREE from 'three';

export const v = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
export const X = v(1, 0, 0);
export const Y = v(0, 1, 0);
export const Z = v(0, 0, 1);

export const at = (x: number, y: number, z: number): THREE.Matrix4 =>
  new THREE.Matrix4().makeTranslation(x, y, z);

/** Turned so that its own x, y and z point these ways. */
export const facing = (x: THREE.Vector3, y: THREE.Vector3, z: THREE.Vector3, to = v()): THREE.Matrix4 =>
  new THREE.Matrix4().makeBasis(x, y, z).setPosition(to);

/** A flat shape that was drawn as (z, y) stands upright at this x. */
export const standingAt = (x: number): THREE.Matrix4 => facing(Z, Y, v(-1, 0, 0), v(x, 0, 0));

/** A round part, made along y, lies along +x (side 1) or -x (side -1). */
export const alongX = (x: number, y: number, z: number, side = 1): THREE.Matrix4 =>
  facing(v(0, 0, -side), v(side, 0, 0), v(0, -1, 0), v(x, y, z));

/** A round part, made along y, starts here and points that way. */
export const pointing = (from: THREE.Vector3, direction: THREE.Vector3): THREE.Matrix4 => {
  const turn = new THREE.Quaternion().setFromUnitVectors(Y, direction.clone().normalize());
  return new THREE.Matrix4().compose(from, turn, v(1, 1, 1));
};

/** A flat part, made facing z, looks up instead. */
export const lyingFlat = (): THREE.Matrix4 => new THREE.Matrix4().makeRotationX(-Math.PI / 2);
