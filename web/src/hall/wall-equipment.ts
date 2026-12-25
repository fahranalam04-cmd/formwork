// What stands along the four walls of the hall. x runs along the wall, y is up, z comes out of it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Colour } from '../places/ground';

type Triple = [number, number, number];

const RUBBER: Colour = [0.02, 0.022, 0.026];
const STEEL: Colour = [0.16, 0.175, 0.195];
const FRAME: Colour = [0.03, 0.034, 0.04];
const BLUE: Colour = [0.022, 0.058, 0.125];
const GREEN: Colour = [0.018, 0.072, 0.055];
const POST: Colour = [0.052, 0.058, 0.066];
const PADS: Colour = [0.026, 0.028, 0.033];
const QUARTER = Math.PI / 2;

/** Collects shapes with a colour each, and makes one mesh of all of them. */
class Shapes {
  private readonly all: THREE.BufferGeometry[] = [];

  put(shape: THREE.BufferGeometry, colour: Colour, at: Triple, turn: Triple = [0, 0, 0]): this {
    const geometry = shape.index ? shape.toNonIndexed() : shape;
    geometry.deleteAttribute('uv');
    const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn));
    const place = new THREE.Matrix4().compose(new THREE.Vector3(...at), rotation, new THREE.Vector3(1, 1, 1));
    geometry.applyMatrix4(place);
    const colours = new Float32Array(geometry.attributes.position.count * 3).map((_, i) => colour[i % 3]);
    geometry.setAttribute('aColour', new THREE.BufferAttribute(colours, 3));
    this.all.push(geometry);
    return this;
  }
  box(size: Triple, at: Triple, colour = FRAME): this {
    return this.put(new THREE.BoxGeometry(...size), colour, at);
  }
  /** Upright, unless it is turned. */
  rod(radius: number, length: number, at: Triple, turn?: Triple, colour = STEEL, sides = 10): this {
    return this.put(new THREE.CylinderGeometry(radius, radius, length, sides), colour, at, turn);
  }
  merged(): THREE.BufferGeometry {
    return mergeGeometries(this.all);
  }
}

/** Three long shelves of dumbbells, small to large. */
function dumbbellShelves(shapes: Shapes): void {
  const shelves = [
    { y: 34, z: 48, radius: 9.4 },
    { y: 66, z: 38, radius: 8.2 },
    { y: 97, z: 28, radius: 6.8 },
  ];
  for (const middle of [-262, 262]) {
    for (const side of [-1, 1]) {
      const x = middle + side * 122;
      shapes.box([7, 104, 9], [x, 52, 24]).box([7, 5, 62], [x, 2.5, 34]);
    }
    shelves.forEach(({ y, z, radius: largest }, shelf) => {
      shapes
        .box([238, 3, 5], [middle, y - largest - 1, z - 8])
        .box([238, 3, 5], [middle, y - largest - 3, z + 9]);
      const count = 9 + shelf * 2;
      const gap = 236 / count;
      for (let i = 0; i < count; i++) {
        const x = middle - 118 + gap * (i + 0.5);
        const radius = largest * (0.84 + (0.16 * i) / (count - 1));
        for (const side of [-1, 1]) {
          const head = new THREE.CylinderGeometry(radius, radius, radius * 1.15, 6);
          shapes.put(head, RUBBER, [x, y, z + side * (radius * 0.58 + 6.2)], [QUARTER, QUARTER / 3, 0]);
          const cap: Triple = [x, y, z + side * (radius * 1.16 + 6.4)];
          shapes.rod(radius * 0.42, 0.5, cap, [QUARTER, 0, 0], STEEL, 14);
        }
        shapes.rod(1.6, 13, [x, y, z], [QUARTER, 0, 0]);
      }
    });
  }
}

/** The plates on the pegs of the rig: x, y, radius, thickness, colour. */
const PLATES: [number, number, number, number, Colour][] = [
  [-292, 62, 22.5, 18, BLUE],
  [-244, 62, 22.5, 12, GREEN],
  [-292, 124, 22.5, 12, RUBBER],
  [-244, 124, 16, 9, RUBBER],
  [-116, 62, 22.5, 18, RUBBER],
  [-64, 62, 22.5, 18, BLUE],
  [-90, 124, 22.5, 12, GREEN],
  [64, 62, 22.5, 18, BLUE],
  [116, 62, 22.5, 12, RUBBER],
  [90, 124, 22.5, 12, RUBBER],
  [244, 62, 22.5, 18, GREEN],
  [292, 62, 22.5, 18, BLUE],
  [244, 124, 16, 9, RUBBER],
  [292, 124, 22.5, 12, GREEN],
];

/** A long rig: posts, bars to hang from, and plates on pegs. */
function longRig(shapes: Shapes): void {
  for (const x of [-360, -180, 0, 180, 360]) {
    shapes
      .box([7.5, 274, 7.5], [x, 137, 96])
      .box([7.5, 274, 7.5], [x, 137, 18])
      .box([6, 6, 74], [x, 270, 57])
      .box([24, 1.2, 24], [x, 0.6, 96]);
  }
  for (const y of [270, 236]) {
    shapes.rod(1.7, 726, [0, y, 96], [0, 0, QUARTER]);
  }
  shapes.box([726, 6, 6], [0, 270, 18]).box([726, 6, 6], [0, 60, 18]);
  const flat: Triple = [QUARTER, 0, 0];
  for (const [x, y, radius, thick, colour] of PLATES) {
    const darker = colour.map(v => v * 0.72) as Colour;
    shapes
      .rod(radius, thick, [x, y, 30], flat, colour, 40)
      .rod(radius * 0.8, thick + 0.5, [x, y, 30], flat, darker, 36)
      .rod(radius * 0.36, thick + 0.9, [x, y, 30], flat, colour, 28)
      .rod(2.6, thick + 12, [x, y, 34], flat, STEEL, 14);
  }
}

/** Wall bars, a shelf of heavy balls and a line of kettlebells. */
function wallBars(shapes: Shapes): void {
  const barColour: Colour = [0.098, 0.106, 0.118];
  for (let i = -3; i <= 3; i++) {
    const x = i * 98;
    for (const side of [-1, 1]) {
      shapes.box([3.6, 252, 13], [x + side * 45, 126, 8], POST);
    }
    for (let row = 0; row < 16; row++) {
      const z = row === 15 ? 18 : 11;
      shapes.rod(1.75, 88, [x, 12 + row * 15.4, z], [0, 0, QUARTER], barColour, 8);
    }
  }
  for (let i = 0; i < 9; i++) {
    const x = -372 + i * 24;
    const radius = 7.6 + i * 0.5;
    shapes
      .put(new THREE.SphereGeometry(radius, 18, 12), i % 3 === 1 ? BLUE : RUBBER, [x, radius, 62])
      .put(new THREE.TorusGeometry(radius * 0.62, 1.5, 8, 18), STEEL, [x, radius * 2.05, 62]);
  }
  shapes.box([230, 3, 34], [270, 30, 60]).box([4, 30, 30], [160, 15, 60]).box([4, 30, 30], [380, 15, 60]);
  for (let i = 0; i < 7; i++) {
    const colour: Colour = i % 2 ? PADS : [0.03, 0.042, 0.06];
    shapes.put(new THREE.SphereGeometry(14.2, 22, 16), colour, [176 + i * 31, 46, 60]);
  }
  for (let i = 0; i < 6; i++) {
    shapes.put(new THREE.SphereGeometry(11.5, 20, 14), RUBBER, [182 + i * 34, 11.5, 60]);
  }
}

/** A row of cable towers, standing back against the wall. */
function cableTowers(shapes: Shapes): void {
  const upright: Triple = [0, 0, 0];
  for (const x of [-354, -177, 0, 177, 354]) {
    for (const side of [-1, 1]) {
      shapes
        .box([7, 216, 9], [x + side * 27, 108, 26])
        .rod(1.3, 196, [x + side * 9, 104, 30])
        .box([8, 5, 96], [x + side * 27, 2.5, 50]);
    }
    shapes.box([61, 8, 10], [x, 220, 26]).box([44, 14, 7], [x, 196, 33], PADS);
    for (let i = 0; i < 15; i++) {
      shapes.box([33, 3.5, 13], [x, 10 + i * 4.3, 30], i % 2 ? RUBBER : FRAME);
    }
    shapes
      .box([36, 5, 40], [x, 46, 84], PADS)
      .box([6, 42, 6], [x, 21, 84])
      .box([5, 6, 44], [x, 222, 46])
      .rod(6.5, 2.6, [x, 215, 64], [0, 0, QUARTER], STEEL, 26)
      .rod(0.4, 32, [x, 199, 70], upright, STEEL, 6)
      .rod(1.4, 58, [x, 182, 70], [0, 0, QUARTER]);
  }
}

/** The four walls in order, each with the colour of its lower part. */
export const WALLS = [
  { name: 'dumbbells', colour: [0.026, 0.078, 0.088], build: dumbbellShelves },
  { name: 'rig', colour: [0.03, 0.056, 0.118], build: longRig },
  { name: 'bars', colour: [0.026, 0.074, 0.058], build: wallBars },
  { name: 'towers', colour: [0.056, 0.046, 0.1], build: cableTowers },
] as const;
export type WallName = (typeof WALLS)[number]['name'];

export function buildWallEquipment(build: (shapes: Shapes) => void): THREE.BufferGeometry {
  const shapes = new Shapes();
  build(shapes);
  return shapes.merged();
}
