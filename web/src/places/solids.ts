// The simplest solid shapes: a round bar between two points, and a block.
import * as THREE from 'three';

export type Spot = readonly [x: number, y: number, z: number] | number[];

export const vector = (spot: Spot): THREE.Vector3 => new THREE.Vector3(spot[0], spot[1], spot[2]);

export function mesh<G extends THREE.BufferGeometry, M extends THREE.Material>(
  geometry: G,
  material: M,
): THREE.Mesh<G, M> {
  const made = new THREE.Mesh(geometry, material);
  made.frustumCulled = false;
  return made;
}

export function bar(from: Spot, to: Spot, radius: number, material: THREE.Material, sides = 18): THREE.Mesh {
  const start = vector(from);
  const direction = vector(to).sub(start);
  const length = direction.length();
  const made = mesh(new THREE.CylinderGeometry(radius, radius, length, sides), material);
  made.position.copy(start).addScaledVector(direction, 0.5);
  made.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.divideScalar(length));
  return made;
}

/** A block with its middle at a spot. `round`: how much its long edges (along z) are rounded. */
export function block(
  [width, height, depth]: [number, number, number],
  at: Spot,
  material: THREE.Material,
  round = 0,
): THREE.Mesh {
  let geometry: THREE.BufferGeometry;
  if (round) {
    const outline = new THREE.Shape();
    const x = width / 2 - round;
    const y = height / 2 - round;
    outline.absarc(x, y, round, 0, Math.PI / 2);
    outline.absarc(-x, y, round, Math.PI / 2, Math.PI);
    outline.absarc(-x, -y, round, Math.PI, 1.5 * Math.PI);
    outline.absarc(x, -y, round, 1.5 * Math.PI, 2 * Math.PI);
    geometry = new THREE.ExtrudeGeometry(outline, { depth, bevelEnabled: false, curveSegments: 6 });
    geometry.translate(0, 0, -depth / 2);
  } else {
    geometry = new THREE.BoxGeometry(width, height, depth);
  }
  const made = mesh(geometry, material);
  made.position.copy(vector(at));
  return made;
}

/** Copies of one shape, each somewhere else, drawn in one go. */
export function copies(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  places: THREE.Matrix4[],
): THREE.InstancedMesh {
  const made = new THREE.InstancedMesh(geometry, material, places.length);
  places.forEach((place, i) => made.setMatrixAt(i, place));
  made.frustumCulled = false;
  return made;
}
