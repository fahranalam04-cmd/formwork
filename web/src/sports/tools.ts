// The rackets, the club and the bat. Each stands on the end of its grip and points up (+y); its face looks along +z.
import * as THREE from 'three';
import { black, finish, gripTape, pale, steel } from './finishes';

export interface Tool {
  group: THREE.Group;
  /** how far up the stick it leaves its trail of light: the outer and the inner edge, in centimetres */
  trail: [outer: number, inner: number];
}

/** A round stick from height a to height b. */
function stick(
  a: number,
  b: number,
  radiusAtA: number,
  radiusAtB: number,
  material: THREE.Material,
  sides = 20,
): THREE.Mesh {
  const geometry = new THREE.CylinderGeometry(radiusAtB, radiusAtA, b - a, sides, 1);
  geometry.translate(0, (a + b) / 2, 0);
  return new THREE.Mesh(geometry, material);
}

function bentTube(points: THREE.Vector3[], radius: number, { closed = false, steps = 120 } = {}): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points, closed, 'centripetal');
  return new THREE.Mesh(new THREE.TubeGeometry(curve, steps, radius, 10, closed), black());
}

interface Racket {
  length: number;
  headWidth: number;
  headHeight: number;
  frame: number;
  grip: number;
  gripRadius: number;
  shaft: number;
  stringsAcross: number;
  stringsDown: number;
  stringRadius: number;
  /** a tennis racket is open below its head, a badminton racket has a thin shaft */
  openThroat?: boolean;
}

function makeRacket(racket: Racket): Tool {
  const { length, headWidth, headHeight, frame, grip, gripRadius, shaft } = racket;
  const group = new THREE.Group();
  const middle = length - headHeight / 2;
  const rim = Array.from({ length: 48 }, (_, i) => {
    const angle = (i / 48) * Math.PI * 2;
    return new THREE.Vector3(
      (Math.cos(angle) * headWidth) / 2,
      middle + (Math.sin(angle) * headHeight) / 2,
      0,
    );
  });
  group.add(bentTube(rim, frame, { closed: true, steps: 160 }));
  group.add(stick(0, grip, gripRadius, gripRadius * 0.92, gripTape(), 8));
  group.add(stick(-0.4, 0.5, gripRadius * 1.16, gripRadius * 1.1, black(), 8));
  if (racket.openThroat) {
    for (const side of [-1, 1]) {
      const points = [
        new THREE.Vector3(side * 0.9, grip - 1, 0),
        new THREE.Vector3(side * 1.6, grip + 5, 0),
        new THREE.Vector3(side * headWidth * 0.28, middle - headHeight * 0.46, 0),
        new THREE.Vector3(side * headWidth * 0.4, middle - headHeight * 0.3, 0),
      ];
      group.add(bentTube(points, frame * 0.95, { steps: 40 }));
    }
  } else {
    const headStart = middle - headHeight / 2;
    group.add(stick(grip, headStart + 0.4, shaft, shaft, steel(), 14));
    group.add(stick(headStart - 2.6, headStart + 0.5, shaft * 1.1, shaft * 2.3, black(), 14));
  }
  group.add(makeStrings(racket, middle));
  return { group, trail: [middle + headHeight * 0.5, middle - headHeight * 0.5] };
}

/** A real grid of strings, each one just as long as the oval is there. */
function makeStrings(
  { headWidth, headHeight, stringsAcross, stringsDown, stringRadius }: Racket,
  middle: number,
): THREE.InstancedMesh {
  const strings: [THREE.Vector3, THREE.Vector3][] = [];
  const place = (i: number, count: number, size: number): number =>
    ((((i / (count + 1)) * 2 - 1) * size) / 2) * 0.98;
  const halfLength = (at: number, size: number, otherSize: number): number =>
    (Math.sqrt(Math.max(0, 1 - ((2 * at) / size) ** 2)) * otherSize) / 2;
  for (let i = 1; i <= stringsDown; i++) {
    const x = place(i, stringsDown, headWidth);
    const y = halfLength(x, headWidth, headHeight);
    strings.push([new THREE.Vector3(x, middle - y, 0), new THREE.Vector3(x, middle + y, 0)]);
  }
  for (let i = 1; i <= stringsAcross; i++) {
    const y = place(i, stringsAcross, headHeight);
    const x = halfLength(y, headHeight, headWidth);
    strings.push([new THREE.Vector3(-x, middle + y, 0), new THREE.Vector3(x, middle + y, 0)]);
  }
  const one = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true);
  const mesh = new THREE.InstancedMesh(one, finish('#c9d2dc', 0.5, 0.1), strings.length);
  const up = new THREE.Vector3(0, 1, 0);
  strings.forEach(([from, to], i) => {
    const direction = to.clone().sub(from);
    const length = direction.length();
    const turn = new THREE.Quaternion().setFromUnitVectors(up, direction.divideScalar(length));
    const size = new THREE.Vector3(stringRadius, length, stringRadius);
    const centre = from.clone().add(to).multiplyScalar(0.5);
    mesh.setMatrixAt(i, new THREE.Matrix4().compose(centre, turn, size));
  });
  return mesh;
}

/** [height, radius], from the knob to the end of the barrel. */
const BAT = [
  [0, 0.1],
  [0, 2.3],
  [0.9, 2.55],
  [1.9, 2.2],
  [2.9, 1.42],
  [10, 1.24],
  [30, 1.36],
  [42, 1.9],
  [54, 2.72],
  [64, 3.2],
  [74, 3.32],
  [81, 3.24],
  [83.4, 2.7],
  [84, 1.6],
  [83.5, 0.1],
];

function makeBat(): Tool {
  const group = new THREE.Group();
  const outline = BAT.map(([height, radius]) => new THREE.Vector2(radius, height));
  const paint = finish('#59626d', 0.34, 0.1, { clearcoat: 0.7, clearcoatRoughness: 0.2 });
  group.add(
    new THREE.Mesh(new THREE.LatheGeometry(outline, 14), paint),
    stick(3, 27, 1.44, 1.5, gripTape(), 12),
    stick(56.4, 57, 2.96, 3.0, pale(0.5), 14),
    stick(57.8, 58.1, 3.02, 3.04, pale(0.5), 14),
  );
  return { group, trail: [80, 60] };
}

function makeClub(): Tool {
  const length = 108;
  const group = new THREE.Group();
  group.add(
    stick(0, 27, 1.36, 1.02, gripTape(), 16),
    stick(-0.3, 0.4, 1.4, 1.4, black(), 16),
    stick(27, length - 4, 0.72, 0.46, steel(), 16),
    stick(length - 7, length - 1.5, 0.72, 0.76, black(), 14),
  );
  const outline = new THREE.Shape();
  outline.moveTo(-0.9, 0);
  outline.lineTo(5.4, -0.9);
  outline.quadraticCurveTo(7.6, -0.5, 7.9, 1.8);
  outline.quadraticCurveTo(8, 4.6, 6.6, 5.5);
  outline.lineTo(1.2, 2.9);
  outline.quadraticCurveTo(-0.4, 2.3, -0.9, 1.6);
  const head = new THREE.ExtrudeGeometry(outline, {
    depth: 1.1,
    bevelEnabled: true,
    bevelSize: 0.22,
    bevelThickness: 0.22,
    bevelSegments: 3,
  });
  head.translate(0, 0, -0.55);
  head.rotateX(Math.PI);
  head.translate(0, length + 0.6, 0);
  // brushed, not polished: at the finish it caught the light like a lamp
  group.add(new THREE.Mesh(head, finish('#4d535b', 0.52, 0.7)));
  return { group, trail: [length + 1, length - 16] };
}

/** By the name in the movement's file. */
export const TOOLS: Record<string, () => Tool> = {
  baseball: makeBat,
  golf: makeClub,
  badminton: () =>
    makeRacket({
      length: 67,
      headWidth: 20.5,
      headHeight: 26,
      frame: 0.52,
      grip: 17,
      gripRadius: 1.35,
      shaft: 0.36,
      stringsAcross: 21,
      stringsDown: 21,
      stringRadius: 0.05,
    }),
  tennis: () =>
    makeRacket({
      length: 68.5,
      headWidth: 26,
      headHeight: 34,
      frame: 1.0,
      grip: 19,
      gripRadius: 1.65,
      shaft: 0.6,
      stringsAcross: 19,
      stringsDown: 16,
      stringRadius: 0.075,
      openThroat: true,
    }),
};
