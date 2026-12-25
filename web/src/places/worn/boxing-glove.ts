import * as THREE from 'three';
import type { Spot } from '../solids';
import { wornFinish } from './sheet';

type Bend = (x: number, y: number, z: number) => Spot;

/** Built round the closed hand: it lies along x and its palm looks down. side: 1 for the left, -1 for the right. */
export function boxingGlove(side: 1 | -1, colour: string, cuffColour: string): THREE.Group {
  const group = new THREE.Group();
  const leather = { clearcoat: 0.55, clearcoatRoughness: 0.3 };
  const fist = lump(side, [12.2, 8.0, 8.6], [8.4, -1.6, 0], (x, y, z) => {
    const back = Math.max(0, -x); // flatter towards the wrist
    return [x, y * (y < 0 ? 1 - 0.28 * back : 1) - 0.1 * x * x, z * (1 - 0.16 * back)];
  });
  const thumb = lump(side, [7.4, 3.9, 3.9], [6.2, -5.0, 6.6], (x, y, z) => [
    x,
    y + 0.22 * x,
    z - 0.16 * x * x,
  ]);
  for (const part of [fist, thumb]) {
    group.add(new THREE.Mesh(part, wornFinish(colour, 0.42, 0, leather)));
  }
  const ring = (from: number, to: number, r0: number, r1: number, paint: string): void => {
    const geometry = new THREE.CylinderGeometry(r1, r0, to - from, 14, 1, false);
    geometry.rotateZ(-Math.PI / 2);
    geometry.translate((from + to) / 2, 0, 0);
    if (side < 0) {
      geometry.rotateY(Math.PI);
    }
    group.add(new THREE.Mesh(geometry, wornFinish(paint, 0.6)));
  };
  ring(-10.5, -0.5, 5.2, 6.0, cuffColour);
  ring(-11.4, -10.2, 5.4, 5.4, colour);
  return group;
}

/** A ball of flat faces, bent, stretched to its size and put in its place. */
function lump(side: 1 | -1, size: Spot, at: Spot, bend: Bend): THREE.BufferGeometry {
  const geometry = new THREE.IcosahedronGeometry(1, 2);
  const points = geometry.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const [x, y, z] = bend(points.getX(i), points.getY(i), points.getZ(i));
    points.setXYZ(i, side * (x * size[0] + at[0]), y * size[1] + at[1], z * size[2] + at[2]);
  }
  if (side < 0) {
    // seen in a mirror every triangle runs the wrong way round: swap its last two corners
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    for (let i = 0; i < points.count; i += 3) {
      a.fromBufferAttribute(points, i + 1);
      b.fromBufferAttribute(points, i + 2);
      points.setXYZ(i + 1, b.x, b.y, b.z);
      points.setXYZ(i + 2, a.x, a.y, a.z);
    }
  }
  geometry.computeVertexNormals();
  return geometry;
}
