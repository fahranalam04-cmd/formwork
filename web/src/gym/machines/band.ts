// A resistance band: looped over the front of his foot, and through an eye bolted to the floor ahead of him.
import * as THREE from 'three';
import type { GearData, Placed } from '../../data/types';
import { gymPaint } from '../../places/paint';
import { mesh } from '../../places/solids';
import { putWhereSaved } from '../../places/worn';
import type { Builder } from '../equipment';
import { castShadows } from '../gym-paints';
import { at, v, Z } from '../parts/placing';
import { goRound, puck, roundedBox } from '../parts/shapes';
import { bolt } from '../parts/small-parts';
import { roundTube, squareTube, sweep } from '../parts/tubes';

interface BandGear extends GearData {
  path: Placed[];
  anchor: [y: number, z: number];
}

/** How the band lies round his foot, in the foot's own directions. */
const ROUND_FOOT = [
  [5.2, -2.2],
  [5.4, 0],
  [4.9, 2.2],
  [3.2, 4],
  [0, 4.7],
  [-3.2, 4],
  [-4.9, 2.2],
  [-5.4, 0],
  [-5.2, -2.2],
];
const SECTION = squareTube(3.6, 0.6, 0.2, 2);

export const band: Builder<BandGear> = ({ path, anchor: [y, z] }, paints) => {
  const kit = paints.newKit();
  const x = path[path.length - 1][0];
  kit.add('accent', roundedBox(17, 1.1, 21, 0.5), at(x, 0.6, z + 2));
  for (const dx of [-6, 6]) {
    for (const dz of [-6, 10]) {
      bolt(kit, at(x + dx, 1.1, z + dz), 0.8);
    }
  }
  kit.add('metal', puck(2.6, 1.6, 0.3, 30), at(x, 1.1, z));
  const eye = goRound(32, angle => v(x + 3.1 * Math.cos(angle), 5 + 3.1 * Math.sin(angle), z));
  kit.add('chrome', sweep(eye, roundTube(0.55, 12), Z, { closed: true }));

  const group = kit.build('anchor');
  const foot = new THREE.Object3D();
  const layAt = (moment: number): Strap => {
    putWhereSaved(foot, path, moment);
    return makeStrap(findPath(foot, v(x, y + 1.6, z)), foot);
  };
  const first = layAt(0);
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.Float32BufferAttribute(first.position, 3);
  const normal = new THREE.Float32BufferAttribute(first.normal, 3);
  geometry.setAttribute('position', position);
  geometry.setAttribute('normal', normal);
  geometry.setIndex(first.index);
  group.add(mesh(geometry, gymPaint(paints.place, '#2a6cc0', 0.78, 0, { side: THREE.DoubleSide })));
  castShadows(group);
  const follow = (moment: number): void => {
    const now = layAt(moment);
    position.copyArray(now.position).needsUpdate = true;
    normal.copyArray(now.normal).needsUpdate = true;
  };
  return { group, follow };
};

/** From the eye to his foot, over it, and back to the eye beside the first strand. */
function findPath(foot: THREE.Object3D, eye: THREE.Vector3): THREE.Vector3[] {
  const over = ROUND_FOOT.map(([across, up]) =>
    v(across, up, 0).applyQuaternion(foot.quaternion).add(foot.position),
  );
  const start = eye.clone().add(v(0.8, 0, 0.6));
  const end = eye.clone().add(v(-0.8, 0, 0.6));
  const between = (a: THREE.Vector3, b: THREE.Vector3): THREE.Vector3[] =>
    [0.15, 0.4, 0.7, 0.9].map(t => a.clone().lerp(b, t));
  const last = over[over.length - 1];
  return [start, ...between(start, over[0]), ...over, ...between(last, end), end];
}

interface Strap {
  position: number[];
  normal: number[];
  index: number[];
}

/** A flat strap along a path. On his foot its width points along the foot, at the eye it stands upright. */
function makeStrap(path: THREE.Vector3[], foot: THREE.Object3D): Strap {
  const position: number[] = [];
  const normal: number[] = [];
  const index: number[] = [];
  const sides = SECTION.length;
  const last = path.length - 1;
  const alongFoot = v(0, 0, 1).applyQuaternion(foot.quaternion);
  path.forEach((point, i) => {
    const along = path[Math.min(last, i + 1)]
      .clone()
      .sub(path[Math.max(0, i - 1)])
      .normalize();
    const onFoot = Math.min(1, Math.min(i, last - i) / 4);
    const across = alongFoot
      .clone()
      .multiplyScalar(onFoot)
      .add(v(0, 1 - onFoot, 0));
    across.addScaledVector(along, -across.dot(along)).normalize();
    const up = along.clone().cross(across);
    for (const [a, b, na, nb] of SECTION) {
      position.push(...point.clone().addScaledVector(across, a).addScaledVector(up, b));
      normal.push(...across.clone().multiplyScalar(na).addScaledVector(up, nb));
    }
  });
  for (let i = 0; i < last; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j;
      const b = i * sides + ((j + 1) % sides);
      index.push(a, b, b + sides, a, b + sides, a + sides);
    }
  }
  return { position, normal, index };
}
