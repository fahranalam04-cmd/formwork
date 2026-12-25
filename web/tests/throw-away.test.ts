import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { throwAway } from '../src/scene/throw-away';

function machine(...shapes: THREE.BufferGeometry[]): THREE.Group {
  const group = new THREE.Group();
  shapes.forEach(shape => group.add(new THREE.Mesh(shape, new THREE.MeshStandardMaterial())));
  return group;
}

/** Says when it is taken off the graphics chip. */
function watch(thing: THREE.BufferGeometry | THREE.Texture | THREE.Material): () => boolean {
  let isGone = false;
  (thing as THREE.BufferGeometry).addEventListener('dispose', () => (isGone = true));
  return () => isGone;
}

describe('a machine that is thrown away', () => {
  it('is out of the scene, with everything that was only its own', () => {
    const own = new THREE.BoxGeometry();
    const old = machine(own);
    const sign = new THREE.Texture();
    const material = (old.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial;
    material.map = sign;
    const [shapeIsGone, signIsGone, materialIsGone] = [own, sign, material].map(watch);
    const scene = new THREE.Scene().add(old);
    throwAway([old], []);
    expect(scene.children).toHaveLength(0);
    expect(shapeIsGone()).toBe(true);
    expect(signIsGone()).toBe(true);
    expect(materialIsGone()).toBe(false); // its compiled shader is needed again
  });

  it('leaves a shape that another machine still has', () => {
    const shared = new THREE.BoxGeometry();
    const isGone = watch(shared);
    throwAway([machine(shared)], [machine(shared)]);
    expect(isGone()).toBe(false);
  });
});
