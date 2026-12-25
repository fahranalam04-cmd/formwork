// The solid shapes machines are made of. Every one is written down first and made later: `lathe(...)` only notes what
// is wanted. So the page can make them a few at a time, and two lifts that need the same shape share it.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

/** A shape that is written down: its name and its measures say everything about it. */
export interface Recipe {
  name: string;
  args: unknown[];
  make: () => THREE.BufferGeometry;
}
export type Shape = Recipe | THREE.BufferGeometry;

export const recipe =
  <Args extends unknown[]>(name: string, make: (...args: Args) => THREE.BufferGeometry) =>
  (...args: Args): Recipe => ({ name, args, make: () => make(...args) });

/** A corner: two places, and how round it is if that differs from the others. */
export type Corner = number[];

/** Corners written the way SVG does it: "0,0 3.4,0 3.6,.3". */
export const corners = (text: string): Corner[] => text.split(' ').map(pair => pair.split(',').map(Number));

/** A block with rounded edges. */
export const roundedBox = recipe(
  'box',
  (w: number, h: number, d: number, round: number = 0.6, steps: number = 2) => {
    const largest = Math.min(round, w / 2.01, h / 2.01, d / 2.01);
    return new RoundedBoxGeometry(w, h, d, steps, largest);
  },
);

/** Turned on a lathe: the outline is "radius,height" from the bottom up. Sharp edges stay sharp. */
export const lathe = recipe('lathe', (outline: Corner[], sides: number = 28, crease: number = 0.55) => {
  const points = outline.map(([radius, height]) => new THREE.Vector2(radius, height));
  return toCreasedNormals(new THREE.LatheGeometry(points, sides), crease);
});

/** A round slice with a small bevel. */
export const puck = (radius: number, height: number, bevel = 0.2, sides = 22): Recipe =>
  lathe(
    [
      [0, 0],
      [radius - bevel, 0],
      [radius, bevel],
      [radius, height - bevel],
      [radius - bevel, height],
      [0, height],
    ],
    sides,
  );

/** A collar: a round slice that is a little wider than its two ends. */
export const collar = (radius: number, height: number, sides = 36, inner = 0): Recipe =>
  lathe(
    [
      [inner, 0],
      [radius, 0],
      [radius + 0.2, 0.3],
      [radius + 0.2, height - 0.3],
      [radius, height],
      [inner, height],
    ],
    sides,
  );

/** A flat shape cut out of thick sheet, with bevelled edges. */
export const cutPlate = recipe(
  'plate',
  (shape: THREE.Shape, thickness: number, bevel: number = 0.15, curve: number = 8) => {
    const depth = thickness - 2 * bevel;
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelOffset: -bevel,
      bevelSegments: 2,
      curveSegments: curve,
    });
    geometry.translate(0, 0, -depth / 2);
    return toCreasedNormals(geometry, 0.36); // less than one step of the bevel, so flat faces stay flat
  },
);

/** A closed outline. Each corner is rounded by its own radius (its third number) or by `round`. */
export function outline(points: Corner[], round: number): THREE.Shape {
  const shape = new THREE.Shape();
  const count = points.length;
  const corner = points.map(([x, y]) => new THREE.Vector2(x, y));
  for (let i = 0; i < count; i++) {
    const here = corner[i];
    const back = corner[(i + count - 1) % count].clone().sub(here);
    const onward = corner[(i + 1) % count].clone().sub(here);
    const radius = Math.min(points[i][2] ?? round, back.length() / 2, onward.length() / 2);
    const start = here.clone().addScaledVector(back.normalize(), radius);
    const end = here.clone().addScaledVector(onward.normalize(), radius);
    if (i) {
      shape.lineTo(start.x, start.y);
    } else {
      shape.moveTo(start.x, start.y);
    }
    shape.quadraticCurveTo(here.x, here.y, end.x, end.y);
  }
  shape.closePath();
  return shape;
}

export function roundHole(x: number, y: number, radius: number): THREE.Path {
  const hole = new THREE.Path();
  hole.absarc(x, y, radius, 0, Math.PI * 2, true);
  return hole;
}

/** A long hole with round ends. */
export function slot(x: number, y: number, width: number, height: number): THREE.Path {
  const hole = new THREE.Path();
  const radius = width / 2;
  const straight = height / 2 - radius;
  hole.moveTo(x + radius, y - straight);
  hole.lineTo(x + radius, y + straight);
  hole.absarc(x, y + straight, radius, 0, Math.PI, false);
  hole.lineTo(x - radius, y - straight);
  hole.absarc(x, y - straight, radius, Math.PI, Math.PI * 2, false);
  return hole;
}

/** Points on a circle, or on anything else that goes round once. */
export const goRound = <T>(steps: number, point: (angle: number) => T): T[] =>
  Array.from({ length: steps }, (_, i) => point((i / steps) * Math.PI * 2));
