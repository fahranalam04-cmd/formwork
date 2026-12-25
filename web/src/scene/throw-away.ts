// three.js keeps a shape on the graphics chip until it is told that nobody needs it any more.
import * as THREE from 'three';

/** What a group is made of that takes real memory: its shapes, and the pictures painted for it alone. */
function partsOf(groups: Iterable<THREE.Object3D>): Set<THREE.BufferGeometry | THREE.Texture> {
  const parts = new Set<THREE.BufferGeometry | THREE.Texture>();
  for (const group of groups) {
    group.traverse(thing => {
      if (thing instanceof THREE.Mesh) {
        parts.add(thing.geometry);
        const { map } = thing.material as THREE.MeshStandardMaterial;
        if (map) {
          parts.add(map);
        }
      }
    });
  }
  return parts;
}

/**
 * Takes groups out of the scene and off the graphics chip. `stillUsed`: two machines can share a shape, so what is
 * part of these stays. The materials are left alone on purpose: they are tiny, and without them three.js would also
 * drop their compiled shaders, which the next machine needs again.
 */
export function throwAway(groups: THREE.Object3D[], stillUsed: Iterable<THREE.Object3D>): void {
  const kept = partsOf(stillUsed);
  for (const part of partsOf(groups)) {
    if (!kept.has(part)) {
      part.dispose();
    }
  }
  for (const group of groups) {
    group.traverse(thing => {
      if (thing instanceof THREE.InstancedMesh) {
        thing.dispose(); // where each copy stands
      }
    });
    group.removeFromParent();
  }
}
