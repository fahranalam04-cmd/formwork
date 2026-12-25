// Upholstery: seats and pads with a rolled edge, a sewn panel, piping and stitches, and round foam rollers.
import * as THREE from 'three';
import { clamp01, easeBetween, radians } from '../../maths/numbers';
import type { Finish } from './finishes';
import type { PartsKit } from './kit';
import { alongX, at, facing, pointing, v, X, Y, Z } from './placing';
import { cutPlate, goRound, lathe, recipe, type Shape } from './shapes';
import { bolt } from './small-parts';
import { roundTube, sweep } from './tubes';

/** Points round the edge of a pad. */
const AROUND = 96;

/** A pad: the height of its top, where its middle is, and how wide, deep and thick it is. */
export interface PadSize {
  top: number;
  z: number;
  width: number;
  depth: number;
  height: number;
}

/** The outline of a pad from above: squarer at the back, narrower in front. */
function padEdge({ top, width, depth, height }: PadSize) {
  const power = 2 / 4.6;
  const squared = (value: number): number => Math.sign(value) * Math.abs(value) ** power;
  const edge = goRound(AROUND, (angle): [x: number, z: number] => {
    const z = (squared(Math.sin(angle)) * depth) / 2;
    return [((squared(Math.cos(angle)) * width) / 2) * (1 - (0.14 * z) / depth), z];
  });
  const outward = edge.map((_, i): [x: number, z: number] => {
    const before = edge[(i + AROUND - 1) % AROUND];
    const after = edge[(i + 1) % AROUND];
    const [x, z] = [after[1] - before[1], before[0] - after[0]];
    const length = Math.hypot(x, z);
    return [x / length, z / length];
  });
  // the top falls away in front, and has a shallow hollow behind the middle
  const fall = (z: number): number =>
    -1.5 * easeBetween(depth * 0.2, depth * 0.52, z) - 0.35 * easeBetween(16, 0, Math.abs(z + 2));
  /** A point so far in from the edge. `follows`: how much of the shape of the top it takes on. */
  const point = (i: number, inset: number, y: number, follows: number): [number, number, number] => {
    const z = edge[i][1] - outward[i][1] * inset;
    return [edge[i][0] - outward[i][0] * inset, top - height + y + fall(z) * follows, z];
  };
  const heightAt = (y: number, z: number, follows: number): number => top - height + y + fall(z) * follows;
  return { edge, outward, point, heightAt };
}

/** The rings a pad is made of, from below: [in from the edge, height, how much it follows the shape of the top]. */
const PAD_RINGS = [
  [2.2, 0, 0],
  [0.7, 0.25, 0],
  [0.15, 0.8, 0],
  [0, 1.6, 0],
  [-0.15, 3.2, 0.3],
  [0, 4.8, 0.7],
  [0.35, 5.7, 0.9],
  [1, 6.35, 1],
  [2, 6.75, 1],
  [3.2, 6.92, 1],
  [4.4, 6.88, 1],
  [4.8, 6.6, 1],
  [5, 6.4, 1],
  [5.2, 6.6, 1],
  [5.6, 6.9, 1],
  [7, 7.02, 1],
];

const padding = recipe('pad', (size: PadSize) => {
  const { point, heightAt, edge, outward } = padEdge(size);
  const position: number[] = [];
  const index: number[] = [];
  for (const [inset, y, follows] of PAD_RINGS) {
    for (let i = 0; i < AROUND; i++) {
      const [x, height, z] = point(i, inset, y, follows);
      position.push(x, height, size.z + z);
    }
  }
  // the flat middle, in ever smaller rings
  const [inset, y] = PAD_RINGS[PAD_RINGS.length - 1];
  for (const scale of [0.75, 0.5, 0.25]) {
    for (let i = 0; i < AROUND; i++) {
      const z = (edge[i][1] - outward[i][1] * inset) * scale;
      position.push((edge[i][0] - outward[i][0] * inset) * scale, heightAt(y, z, 1), size.z + z);
    }
  }
  const last = PAD_RINGS.length + 2;
  const middle = position.length / 3;
  position.push(0, heightAt(y, 0, 1), size.z);
  for (let ring = 0; ring < last; ring++) {
    for (let i = 0; i < AROUND; i++) {
      const a = ring * AROUND + i;
      const b = ring * AROUND + ((i + 1) % AROUND);
      index.push(a, a + AROUND, b, b, a + AROUND, b + AROUND);
    }
  }
  for (let i = 0; i < AROUND; i++) {
    index.push(last * AROUND + i, middle, last * AROUND + ((i + 1) % AROUND));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
});

/** Whatever takes parts: a kit, or something that changes them on the way into one. */
type PartsTaker = Pick<PartsKit, 'add'> | { add(...part: Parameters<PartsKit['add']>): unknown };

export function cushion(kit: PartsTaker, size: PadSize): void {
  const { edge, outward, point, heightAt } = padEdge(size);
  kit.add('pad', padding(size));
  for (const [y, follows] of [
    [1.5, 0],
    [5.15, 0.8],
  ]) {
    const piping = edge.map(([x, z], i) =>
      v(x + outward[i][0] * 0.1, heightAt(y, z, follows), size.z + z + outward[i][1] * 0.1),
    );
    kit.add('piping', sweep(piping, roundTube(0.36, 6), Y, { closed: true }));
  }
  for (const inset of [4.15, 5.85]) {
    const seam = edge.map((_, i) => {
      const [x, y, z] = point(i, inset, 6.91, 1);
      return v(x, y + 0.04, size.z + z);
    });
    sew(kit, seam);
  }
  const board = edge.map(([x, z], i) => new THREE.Vector2(x - outward[i][0] * 1.4, z - outward[i][1] * 1.4));
  const place = at(0, size.top - size.height - 0.5, size.z);
  kit.add('accent', cutPlate(new THREE.Shape(board), 1.3, 0.3, 4), place, facing(X, Z, v(0, -1, 0)));
}

/** One stitch every 11.5 mm along a closed seam. */
function sew(kit: PartsTaker, seam: THREE.Vector3[]): void {
  let gone = 0;
  let next = 0;
  seam.forEach((from, i) => {
    const to = seam[(i + 1) % seam.length];
    const length = from.distanceTo(to);
    while (next < gone + length) {
      const stitch = new THREE.CylinderGeometry(0.11, 0.11, 0.72, 4, 1, true);
      const place = from.clone().lerp(to, (next - gone) / length);
      kit.add('stitch', stitch, pointing(place, to.clone().sub(from)));
      next += 1.15;
    }
    gone += length;
  });
}

/** A pad that is thought out lying down, stood on end: its top faces forward and leans back by so many degrees. */
export function standingUp(y: number, z: number, lean: number, x = 0): THREE.Matrix4 {
  const cos = Math.cos(radians(lean));
  const sin = Math.sin(radians(lean));
  return facing(v(-1, 0, 0), v(0, sin, cos), v(0, cos, -sin), v(x, y, z));
}

/** A foam roller on a shaft along x: from `from` to `to`, on one side. */
export function roller(
  kit: PartsKit,
  side: number,
  [from, to]: [number, number],
  [y, z]: [number, number],
  radius: number,
): void {
  const length = to - from;
  const place = alongX(side * from, y, z, side);
  const [r, L] = [radius, length];
  const round = 1.7;
  const profile = [[2.2, 0]];
  const quarter = Array.from({ length: 7 }, (_, i) => ((i / 6) * Math.PI) / 2);
  for (const a of quarter) {
    profile.push([r - round + round * Math.sin(a), round * (1 - Math.cos(a))]);
  }
  for (const a of quarter) {
    profile.push([r - round + round * Math.cos(a), L - round + round * Math.sin(a)]);
  }
  profile.push([2.2, L]);
  const cap = [
    [0, L - 0.4],
    [r - 1.9, L - 0.4],
    [r - 1.7, L - 0.1],
    [r - 1.8, L + 0.35],
    [r - 2.4, L + 0.6],
    [1.6, L + 0.75],
    [0, L + 0.75],
  ];
  const washer = [
    [0, -0.7],
    [r - 1.8, -0.7],
    [r - 1.6, -0.4],
    [r - 1.6, 0.3],
    [0, 0.3],
  ];
  kit.add('foam', lathe(profile, 44, 0.7), place);
  kit.add('metal', lathe(cap, 36), place);
  kit.add('nylon', lathe(washer, 32), place);
  bolt(kit, place.clone().multiply(at(0, L + 0.7, 0)), 0.75);
}

// ---- the seat

/** Soft, so it comes up round his hips instead of touching him on one narrow strip. */
export interface SeatSize extends PadSize {
  /** how much higher its sides are, and its front edge */
  dish: number;
  lip: number;
  /** how much of the higher sides is left at the front, 0 to 1 */
  brim: number;
}

/** A part of a cushion, already in its place, and then bent the way the seat is. */
const seatPart = recipe(
  'seat',
  (shape: Shape, places: THREE.Matrix4[], isSoft: boolean, size: SeatSize): THREE.BufferGeometry => {
    const { top, z: middle, depth, height, dish, lip, brim } = size;
    const geometry = 'make' in shape ? shape.make() : shape.clone();
    for (const place of places.toReversed()) {
      geometry.applyMatrix4(place);
    }
    const points = geometry.attributes.position;
    for (let i = 0; i < points.count; i++) {
      const [x, y, z] = [points.getX(i), points.getY(i), points.getZ(i)];
      const howFarUp = clamp01((y - top + height) / height);
      const towardsFront = 1 - (1 - brim) * easeBetween(0, depth * 0.4, z - middle);
      const sides = dish * easeBetween(8, 16, Math.abs(x)) * towardsFront;
      const front = lip * easeBetween(depth * 0.1, depth * 0.45, z - middle);
      points.setY(i, y + howFarUp * (1 + sides + front));
    }
    if (isSoft) {
      geometry.computeVertexNormals();
    }
    return geometry;
  },
);

/** `top` is the height as drawn, a little way into his skin. */
export function seat(kit: PartsKit, size: SeatSize): void {
  const bending = {
    add: (finish: Finish, shape: Shape, ...places: THREE.Matrix4[]) =>
      kit.add(finish, seatPart(shape, places, finish === 'pad', size)),
  };
  cushion(bending, size);
}
