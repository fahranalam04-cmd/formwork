// Bars, plates and dumbbells, in their real sizes.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import type { GearData } from '../data/types';
import { mesh } from '../places/solids';
import type { Builder } from './equipment';
import { type GymPaints, turned } from './gym-paints';

/** Radius and thickness. The two smallest are dark grey and have another face. */
const PLATES: Record<number, { radius: number; thickness: number }> = {
  20: { radius: 22.5, thickness: 5.8 },
  10: { radius: 22.5, thickness: 3.6 },
  5: { radius: 11.4, thickness: 2.7 },
  2.5: { radius: 9.5, thickness: 1.9 },
};

/** Rubber all round, with a sunken ring on each face, and a steel middle. It lies along x. */
export function plate(kilos: number, paints: GymPaints): THREE.Mesh[] {
  const { radius: r, thickness } = PLATES[kilos];
  const h = thickness / 2;
  const isSmall = kilos <= 5;
  const face = isSmall
    ? [
        [5, h - 0.3],
        [6.1, h - 0.3],
        [6.6, h - 0.75],
        [r - 2.9, h - 0.75],
        [r - 2.3, h - 0.1],
        [r - 1, h],
        [r - 0.3, h - 0.25],
        [r, h - 0.8],
      ]
    : [
        [5.4, h - 0.5],
        [8.6, h - 0.5],
        [9.4, h - 1.1],
        [16.9, h - 1.1],
        [17.9, h - 0.2],
        [20.9, h],
        [22.1, h - 0.35],
        [22.5, h - 1.1],
      ];
  const middle = [
    [2.55, -h + 0.1],
    [5.3, -h + 0.1],
    [5.5, -h + 0.4],
    [5.5, h - 0.4],
    [5.3, h - 0.1],
    [2.55, h - 0.1],
  ];
  const otherFace = face.map(([radius, along]) => [radius, -along]);
  const colour = { 20: paints.blue, 10: paints.green }[kilos] ?? paints.grey;
  return [
    mesh(turned([...otherFace, ...face.toReversed()], 72), colour),
    mesh(turned(middle, 48), paints.steel),
  ];
}

interface BarbellGear extends GearData {
  /** kilos on each side, from the inside out */
  load?: number | number[];
}

/** A 20 kg bar: 2.2 m long, 28 mm thick where he holds it, 50 mm at the ends. */
export const barbell: Builder<BarbellGear> = ({ load = 20 }, paints) => {
  const group = new THREE.Group();
  const shaft = [
    [0, -66],
    [1.4, -66],
    [1.4, 66],
    [0, 66],
  ];
  group.add(mesh(turned(shaft, 24), paints.steel));
  for (const [from, to] of [
    [-60, -42],
    [-37, -10],
    [10, 37],
    [42, 60],
  ]) {
    const rough = [
      [1.43, from],
      [1.45, from + 0.1],
      [1.45, to - 0.1],
      [1.43, to],
    ];
    group.add(mesh(turned(rough, 24), paints.knurl));
  }
  const sleeve = [
    [0, 65.3],
    [3.3, 65.3],
    [3.7, 65.7],
    [3.7, 67.6],
    [3.3, 68],
    [2.5, 68.1],
    [2.5, 109.6],
    [2.2, 110],
    [0, 110],
  ];
  for (const side of [-1, 1]) {
    const towards = (geometry: THREE.BufferGeometry): THREE.BufferGeometry =>
      side < 0 ? geometry.rotateY(Math.PI) : geometry;
    group.add(mesh(towards(turned(sleeve, 32)), paints.steel));
    let x = 68.2;
    for (const kilos of [load].flat()) {
      const { thickness } = PLATES[kilos];
      const loaded = new THREE.Group();
      loaded.add(...plate(kilos, paints));
      loaded.position.x = side * (x + thickness / 2);
      group.add(loaded);
      x += thickness + 0.15;
    }
    const clip = [
      [2.5, x],
      [4.1, x],
      [4.4, x + 0.3],
      [4.4, x + 2.2],
      [4.1, x + 2.5],
      [2.5, x + 2.5],
    ];
    group.add(mesh(towards(turned(clip, 32)), paints.black));
  }
  return { group };
};

interface DumbbellGear extends GearData {
  /** the radius and the length of its heads */
  r?: number;
  long?: number;
}

/** Six-sided rubber heads, so that it never rolls away. The handle runs along z, across his palm. */
export const dumbbell: Builder<DumbbellGear> = ({ r = 6.4, long = 7.2 }, paints) => {
  const group = new THREE.Group();
  const bevel = 0.9;
  const hexagon = Array.from({ length: 6 }, (_, i) => {
    const angle = (i / 6) * 2 * Math.PI;
    return new THREE.Vector2(Math.cos(angle) * (r - bevel), Math.sin(angle) * (r - bevel));
  });
  const depth = long - 2 * bevel;
  const head = toCreasedNormals(
    new THREE.ExtrudeGeometry(new THREE.Shape(hexagon), {
      depth,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 2,
    }),
    0.3,
  ).translate(0, 0, -depth / 2);
  const handle = [
    [0, -7],
    [1.5, -7],
    [1.42, -4.5],
    [1.72, 0],
    [1.42, 4.5],
    [1.5, 7],
    [0, 7],
  ];
  const cap = [
    [0, 0],
    [2.6, 0],
    [2.9, 0.25],
    [2.9, 0.5],
    [0, 0.5],
  ];
  const ring = [
    [1.4, 0],
    [2.7, 0],
    [2.7, 0.7],
    [1.4, 0.7],
  ];
  group.add(mesh(turned(handle, 28).rotateY(-Math.PI / 2), paints.knurl));
  for (const side of [-1, 1]) {
    const add = (geometry: THREE.BufferGeometry, material: THREE.Material, z: number): void => {
      const part = mesh(geometry, material);
      part.position.z = side * z;
      group.add(part);
    };
    add(head, paints.rubber, 6.2 + long / 2);
    add(turned(cap, 32).rotateY((-Math.PI / 2) * side), paints.steel, 6.05 + long);
    add(turned(ring, 28).rotateY((Math.PI / 2) * side), paints.steel, 6.4);
  }
  return { group };
};

/** The thick foam sleeve round a bar where it presses on his hips. */
export const barPad: Builder = (_, paints) => {
  const group = new THREE.Group();
  const half = 20;
  const radius = 3.5;
  const sleeve = [
    [1.45, -half],
    [radius - 0.5, -half],
    [radius, -half + 0.6],
    [radius, half - 0.6],
    [radius - 0.5, half],
    [1.45, half],
  ];
  group.add(mesh(turned(sleeve, 40), paints.pad));
  for (const x of [-13, 13]) {
    const strap = [
      [radius + 0.02, x - 1.6],
      [radius + 0.14, x - 1.5],
      [radius + 0.14, x + 1.5],
      [radius + 0.02, x + 1.6],
    ];
    group.add(mesh(turned(strap, 40), paints.black));
  }
  return { group };
};
