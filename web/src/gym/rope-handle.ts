// The handles for both hands at the end of a cable: a rope with two tails, or one long grip.
import * as THREE from 'three';
import { bar, mesh, type Spot, vector } from '../places/solids';
import type { GymPaints } from './gym-paints';

/** From the line through his hands up to where the cable begins: the same as the station's own single handle. */
export const HANDLE_TOP = 29.6;

const ball = (radius: number, at: Spot, material: THREE.Material): THREE.Mesh => {
  const made = mesh(new THREE.SphereGeometry(radius, 20, 14), material);
  made.position.copy(vector(at));
  return made;
};
const ring = (radius: number, thick: number, at: Spot, material: THREE.Material): THREE.Mesh => {
  const made = mesh(new THREE.TorusGeometry(radius, thick, 10, 32), material);
  made.position.copy(vector(at));
  return made;
};

/** The snap hook and the rubber stop at the end of the cable. */
function hook(paints: GymPaints, y: number): THREE.Group {
  const group = new THREE.Group();
  const eye = ring(2, 0.42, [0, y + 2, 0], paints.steel);
  eye.scale.y = 1.55;
  eye.rotation.y = Math.PI / 2;
  group.add(
    eye,
    bar([0, y + 4.6, 0], [0, y + 6.2, 0], 0.85, paints.steel),
    bar([0, y + 6, 0], [0, HANDLE_TOP + 0.6, 0], 1.25, paints.black),
  );
  return group;
}

/** The knot both tails come out of. */
export function ropeKnot(paints: GymPaints): THREE.Group {
  const group = hook(paints, 22.4);
  const y = HANDLE_TOP - 9;
  const band = ring(2.2, 0.28, [0, y + 0.6, 0], paints.steel);
  band.rotation.x = Math.PI / 2;
  group.add(
    bar([0, y - 2.4, 0], [0, y + 1.4, 0], 2.15, paints.black, 24),
    ball(2.15, [0, y - 2.4, 0], paints.black),
    band,
  );
  return group;
}

/** One long grip in a bent steel loop. */
export function wideGrip(paints: GymPaints): THREE.Group {
  const group = hook(paints, 19.6);
  const loop = [
    [-11.6, 0, 0],
    [-11.6, 6, 0],
    [-2, 18.6, 0],
    [2, 18.6, 0],
    [11.6, 6, 0],
    [11.6, 0, 0],
  ];
  loop.forEach((point, i) => {
    group.add(ball(0.62, point, paints.steel));
    if (i > 0) {
      group.add(bar(loop[i - 1], point, 0.6, paints.steel));
    }
  });
  group.add(
    bar([-12.4, 0, 0], [12.4, 0, 0], 0.75, paints.steel),
    bar([-10, 0, 0], [10, 0, 0], 1.6, paints.rubber, 24),
  );
  for (const side of [-1, 1]) {
    group.add(bar([side * 10, 0, 0], [side * 10.8, 0, 0], 2.1, paints.steel, 24));
  }
  return group;
}

/** One end of the rope: his fist, which way it goes through it, and where it goes in. */
export interface RopeEnd {
  fist: THREE.Vector3;
  through: THREE.Vector3;
  goesIn: THREE.Vector3;
}

const STEPS = 44;
/** From the knot to his fist, and then straight through it. */
const STEPS_TO_FIST = 30;
const SIDES = 18;
const UP = new THREE.Vector3(0, 1, 0);

/** A tail from the knot round into his fist and out the other side, twisted from three strands. */
export class RopeTail {
  readonly group = new THREE.Group();
  private readonly end = new THREE.Group();
  private readonly geometry = new THREE.BufferGeometry();
  private readonly position = new Float32Array((STEPS + 1) * SIDES * 3);
  private readonly normal = new Float32Array((STEPS + 1) * SIDES * 3);

  constructor(paints: GymPaints) {
    const index: number[] = [];
    for (let i = 0; i < STEPS; i++) {
      for (let j = 0; j < SIDES; j++) {
        const a = i * SIDES + j;
        const b = i * SIDES + ((j + 1) % SIDES);
        index.push(a, b, a + SIDES, b, b + SIDES, a + SIDES);
      }
    }
    this.geometry.setIndex(index);
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.position, 3));
    this.geometry.setAttribute('normal', new THREE.BufferAttribute(this.normal, 3));
    this.group.add(mesh(this.geometry, paints.rope), this.end);
    this.end.add(
      bar([0, -1.7, 0], [0, 1.2, 0], 2.35, paints.black, 24),
      ball(2.35, [0, 1.2, 0], paints.black),
      bar([0, -2.3, 0], [0, -1.7, 0], 1.7, paints.steel, 24),
    );
  }

  /** `towards`: from the knot to the pulley. */
  lay(knot: THREE.Vector3, towards: THREE.Vector3, { fist, through, goesIn }: RopeEnd): void {
    const far = knot.distanceTo(goesIn);
    const curve = new THREE.CubicBezierCurve3(
      knot,
      knot.clone().addScaledVector(towards, -far * 0.3),
      goesIn.clone().addScaledVector(through, -far * 0.3),
      goesIn,
    );
    const tip = fist.clone().addScaledVector(through, 7.6);
    const path = Array.from({ length: STEPS + 1 }, (_, i) =>
      i <= STEPS_TO_FIST
        ? curve.getPoint(i / STEPS_TO_FIST)
        : goesIn.clone().lerp(tip, (i - STEPS_TO_FIST) / (STEPS - STEPS_TO_FIST)),
    );
    this.twist(path, towards);
    this.end.position.copy(tip);
    this.end.quaternion.setFromUnitVectors(UP, through);
  }

  private twist(path: THREE.Vector3[], towards: THREE.Vector3): void {
    const across = new THREE.Vector3().crossVectors(towards, UP);
    if (across.lengthSq() < 1e-3) {
      across.set(1, 0, 0);
    }
    const point = new THREE.Vector3();
    let gone = 0;
    path.forEach((middle, i) => {
      const before = path[Math.max(0, i - 1)];
      const along = path[Math.min(STEPS, i + 1)].clone().sub(before).normalize();
      across.addScaledVector(along, -across.dot(along)).normalize();
      const up = new THREE.Vector3().crossVectors(along, across);
      gone += i ? middle.distanceTo(before) : 0;
      for (let j = 0; j < SIDES; j++) {
        const angle = (j / SIDES) * Math.PI * 2;
        const strand = 3 * (angle - gone * 0.42);
        const radius = 1.28 + 0.17 * Math.cos(strand);
        const slope = 0.4 * Math.sin(strand); // the surface looks a little to the side between two strands
        const [x, y] = [Math.cos(angle), Math.sin(angle)];
        const [nx, ny] = [x - slope * y, y + slope * x];
        const at = (i * SIDES + j) * 3;
        point
          .copy(middle)
          .addScaledVector(across, x * radius)
          .addScaledVector(up, y * radius);
        point.toArray(this.position, at);
        point.set(0, 0, 0).addScaledVector(across, nx).addScaledVector(up, ny).normalize();
        point.toArray(this.normal, at);
      }
    });
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.normal.needsUpdate = true;
  }
}
