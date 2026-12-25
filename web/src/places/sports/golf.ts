import * as THREE from 'three';
import type { Point } from '../../camera/view';
import { mix, radians } from '../../maths/numbers';
import { patchMaterial } from '../../scene/shader-patches';
import { roundHim } from '../fit-view';
import { GRAVITY, throwTo } from '../flight';
import { Ground, SECOND_COLOUR } from '../ground';
import { paint } from '../paint';
import type { Place, PlacePlan } from '../place';
import flagVertex from '../shaders/flag.vert.glsl?raw';
import { bar, mesh } from '../solids';

/** Bunkers: sideways and forwards from the ball, and how large. */
const BUNKERS = [
  [-1750, 9500, 520],
  [-2150, 9900, 360],
  [1500, 9900, 430],
  [-820, 4700, 330],
  [-1120, 4950, 220],
  [1300, 7000, 300],
];

export const golf: PlacePlan = {
  build(place, ball) {
    const [x, z] = [ball[0] + 20, ball[2] + 10500]; // the hole
    const ground = new Ground(place, {
      kind: 'grass',
      colour: [0.034, 0.066, 0.02],
      secondColour: [0.15, 0.13, 0.098],
      size: 16000,
      markBrightness: 0.8,
    });
    ground.disc(x - 120, z + 160, 1150, 1.72); // the green
    for (const [sideways, forwards, radius] of BUNKERS) {
      ground.disc(ball[0] + sideways, ball[2] + forwards, radius, SECOND_COLOUR);
    }
    ground.disc(x, z, 5.4, 1.5);
    place.add(ground.build(), makeHills(place));
    const white = paint(place, '#e3e9f0', 0.5, 0, {
      emissive: new THREE.Color('#aebccb'),
      emissiveIntensity: 0.5,
    });
    place.add(bar([x, 0, z], [x, 213, z], 1.6, white));
    const flag = makeFlag(place);
    flag.position.set(x, 192, z);
    place.add(flag);

    // stronger gravity makes the arc 9 metres high: he, the ball and the flag stay in one picture
    const gravity = GRAVITY * 1.75;
    const lands: Point = [x - 130, 2.2, z - 330];
    const drag = 0.12;
    place.throwBall(
      {
        from: ball,
        velocity: throwTo(ball, lands, 2, gravity, drag),
        gravity,
        drag,
        radius: 2.14,
        bounce: 0.22,
        slide: 0.2,
        rollingDrag: 1.9,
        duration: 3.4,
      },
      { bounceSound: 'land', watchFor: 0.8 },
    );
    place.light([x, 60, z], 1300, 1.7);
    place.far.value = 13500;
    place.middle.value.set(0, 6200);
    place.streakLength = 9;
    place.size = 18000;
    place.shots = {
      ready: { yaw: -84, pitch: 4, mustSee: roundHim(236, 0, 10, 96) },
      flight: {
        yaw: -171,
        pitch: 5,
        leaves: -0.1,
        takes: 1.1,
        mustSee: [...roundHim(216, 0, 0, 62), [x + 420, 230, z], [x - 60, 700, 2600], [x - 60, 900, 5200]],
      },
    };
  },
};

function makeFlag(place: Place): THREE.Mesh {
  const cloth = new THREE.PlaneGeometry(56, 38, 14, 5);
  cloth.translate(28, 0, 0);
  const material = paint(place, '#eef3f8', 0.7, 0, {
    side: THREE.DoubleSide,
    emissive: new THREE.Color('#c3d0de'),
    emissiveIntensity: 0.55,
  });
  patchMaterial(material, 'flag', { vertex: flagVertex, uniforms: { uTime: place.time } });
  return mesh(cloth, material);
}

/** The far edge of the course: low hills in flat faces. */
function makeHills(place: Place): THREE.Mesh {
  const steps = 46;
  const random = (i: number): number => Math.abs(Math.sin(i * 91.7) * 43758.5) % 1;
  const position: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const angle = radians(mix(-46, 46, i / steps));
    const height = 260 + 620 * random(i) * (0.5 + 0.5 * Math.sin(i * 0.5));
    const away = 15200 + 1500 * random(i + 50);
    const push = (turn: number, distance: number, y: number): void =>
      void position.push(Math.sin(angle + turn) * distance, y, Math.cos(angle + turn) * distance);
    push(0, away, -20);
    push(0, away + 700, height * 0.55);
    push(0.008, away + 1500, height);
  }
  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < 2; j++) {
      const a = i * 3 + j;
      const b = a + 3;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const shared = new THREE.BufferGeometry();
  shared.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  shared.setIndex(index);
  const hills = shared.toNonIndexed();
  hills.computeVertexNormals();
  return mesh(hills, paint(place, '#0d1218', 0.95, 0, { side: THREE.DoubleSide, flatShading: true }));
}
