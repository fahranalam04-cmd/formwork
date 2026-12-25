// What players wear, cut in the same flat faces as he is. Every piece is made round its own joint: +y up, +z the way
// he faces.
import * as THREE from 'three';
import { clamp } from '../../maths/numbers';
import { type Spot, vector } from '../solids';

export function wornFinish(
  color: string,
  roughness: number,
  metalness = 0,
  more: THREE.MeshPhysicalMaterialParameters = {},
): THREE.MeshPhysicalMaterial {
  const look = { color, roughness, metalness, envMapIntensity: 1.1, flatShading: true };
  return new THREE.MeshPhysicalMaterial({ ...look, ...more });
}

/** The angle away from the front, 0 to 180, whichever way round. */
export const awayFromFront = (degrees: number): number => Math.abs(((degrees + 540) % 360) - 180);

export interface SheetShape {
  /** how many faces across and down */
  across: number;
  down: number;
  thickness: number;
  /** where the outside of the sheet is, for u across and v down, both 0 to 1 */
  surface: (u: number, v: number) => Spot;
  /** it goes all the way round, so it has no edges at the sides */
  isClosed?: boolean;
  /** how light a face is painted, 1 is normal */
  tone?: (u: number, v: number) => number;
}

/** A sheet of flat faces with a real thickness, rolled over at its open edges. */
export function makeSheet(shape: SheetShape, material: THREE.MeshPhysicalMaterial): THREE.Mesh {
  const { across, down, thickness, surface, isClosed = false, tone = () => 1 } = shape;
  const position: number[] = [];
  const colour: number[] = [];
  const outside = (i: number, j: number): THREE.Vector3 => vector(surface(i / across, j / down));
  const inside = (i: number, j: number): THREE.Vector3 => {
    // straight in from the outside: at right angles to the two ways the surface runs there
    const e = 1e-3;
    const u = i / across;
    const v = clamp(j / down, e, 1 - e);
    const alongU = vector(surface(Math.min(1, u + e), v)).sub(vector(surface(Math.max(0, u - e), v)));
    const alongV = vector(surface(u, v + e)).sub(vector(surface(u, v - e)));
    return outside(i, j).addScaledVector(alongU.cross(alongV).normalize(), -thickness);
  };
  const triangle = (corners: THREE.Vector3[], light: number): void => {
    for (const { x, y, z } of corners) {
      position.push(x, y, z);
      colour.push(light, light, light);
    }
  };
  type Corners = [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
  const face = ([a, b, c, d]: Corners, light: number, isCutOtherWay = false): void => {
    if (isCutOtherWay) {
      triangle([a, b, c], light);
      triangle([a, c, d], light);
    } else {
      triangle([a, b, d], light);
      triangle([b, c, d], light);
    }
  };
  for (let i = 0; i < across; i++) {
    for (let j = 0; j < down; j++) {
      const light = tone((i + 0.5) / across, (j + 0.5) / down);
      const isOdd = (i + j) % 2 === 1; // the cuts zigzag
      face([outside(i, j), outside(i + 1, j), outside(i + 1, j + 1), outside(i, j + 1)], light, isOdd);
      face([inside(i, j + 1), inside(i + 1, j + 1), inside(i + 1, j), inside(i, j)], light * 0.35, isOdd);
    }
  }
  const RIM = 0.8;
  for (let i = 0; i < across; i++) {
    face([outside(i, down), outside(i + 1, down), inside(i + 1, down), inside(i, down)], RIM);
    face([inside(i, 0), inside(i + 1, 0), outside(i + 1, 0), outside(i, 0)], RIM);
  }
  for (let j = 0; j < down && !isClosed; j++) {
    face([outside(0, j), outside(0, j + 1), inside(0, j + 1), inside(0, j)], RIM);
    face([inside(across, j), inside(across, j + 1), outside(across, j + 1), outside(across, j)], RIM);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
  geometry.computeVertexNormals();
  material.vertexColors = true;
  material.side = THREE.DoubleSide;
  return new THREE.Mesh(geometry, material);
}

/** A round wire through some points. */
export function makeWire(points: Spot[], radius: number, material: THREE.Material): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points.map(vector), false, 'centripetal');
  return new THREE.Mesh(new THREE.TubeGeometry(curve, points.length * 5, radius, 6), material);
}
