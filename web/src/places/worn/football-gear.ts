// The rest of what an American football player wears, and the ball.
import * as THREE from 'three';
import { easeBetween, mix, radians } from '../../maths/numbers';
import { makeSheet, makeWire, wornFinish } from './sheet';

/** A shoulder cap: a stepped dome over the joint. side: 1 for his left, -1 for his right. */
export function shoulderCap(side: 1 | -1, colour: string): THREE.Group {
  const group = new THREE.Group();
  const layers = [
    { lift: 0, scale: 1, lowest: -26, colour },
    { lift: 1.5, scale: 0.86, lowest: 8, colour: '#3b424b' },
  ];
  for (const { lift, scale, lowest, colour: paint } of layers) {
    const dome = {
      across: 14,
      down: 4,
      thickness: 0.9,
      surface: (u: number, v: number): number[] => {
        const round = radians(mix(-168, 168, u)) * side;
        const up = radians(mix(88, lowest, v));
        const isTowardsNeck = Math.cos(round) * side < 0;
        return [
          -side * 1.5 + Math.cos(up) * Math.cos(round) * 14.5 * scale * (isTowardsNeck ? 0.8 : 1),
          -1.6 + lift + Math.sin(up) * 9.6 * scale,
          Math.cos(up) * Math.sin(round) * 14.2 * scale,
        ];
      },
    };
    const look = { clearcoat: 0.4, clearcoatRoughness: 0.35 };
    group.add(makeSheet(dome, wornFinish(paint, 0.42, 0.1, look)));
  }
  return group;
}

/** The body of the pads: a plate round chest and back, open at the neck, made round the middle of his chest. */
export function chestPads(colour: string): THREE.Mesh {
  const [width, depth, top, bottom] = [19.5, 14.2, 17, -8];
  const plate = {
    across: 26,
    down: 7,
    thickness: 0.8,
    isClosed: true,
    surface: (u: number, v: number): number[] => {
      const round = -u * 2 * Math.PI;
      // narrow at the neck, widest at the shoulders, a little narrower again at the ribs
      const size =
        v < 0.22 ? mix(0.52, 1, Math.sin(((v / 0.22) * Math.PI) / 2)) : mix(1, 0.95, easeBetween(0.35, 1, v));
      const shoulders = v < 0.3 ? (1 - v / 0.3) * 2.6 * Math.abs(Math.sin(round)) : 0;
      return [
        Math.sin(round) * width * size,
        mix(top, bottom, v) + shoulders,
        Math.cos(round) * depth * size * (Math.cos(round) < 0 ? 1.12 : 1),
      ];
    },
  };
  return makeSheet(plate, wornFinish(colour, 0.86));
}

/** The ball: 28 cm from point to point, 17 across. Its points lie along y. */
export function americanFootball(): THREE.Group {
  const group = new THREE.Group();
  const radius = (y: number): number => 8.5 * Math.max(0, 1 - Math.abs(y / 14.2) ** 1.85) ** 0.78;
  const steps = 14;
  const outline = Array.from({ length: steps + 1 }, (_, i) => {
    const y = -14.1 * Math.cos((i / steps) * Math.PI);
    return new THREE.Vector2(Math.max(0.02, radius(y)), y);
  });
  const skin = new THREE.LatheGeometry(outline, 12).toNonIndexed();
  skin.computeVertexNormals();
  group.add(new THREE.Mesh(skin, wornFinish('#7a4227', 0.62, 0, { clearcoat: 0.15 })));
  const white = wornFinish('#dfe5ec', 0.6, 0, { flatShading: false });
  for (const y of [-8.6, 8.6]) {
    const ring = new THREE.TorusGeometry(radius(y) + 0.02, 0.42, 5, 24, Math.PI * 1.96);
    const stripe = new THREE.Mesh(ring, white);
    stripe.rotation.x = Math.PI / 2;
    stripe.position.y = y;
    stripe.scale.z = 2.2;
    group.add(stripe);
  }
  const seam = [
    [0, -4.6, radius(4.6) + 0.15],
    [0, 0, radius(0) + 0.2],
    [0, 4.6, radius(4.6) + 0.15],
  ];
  group.add(makeWire(seam, 0.24, white));
  for (let i = -3; i <= 3; i++) {
    const y = i * 1.25;
    const lace = [
      [-1.35, y, radius(y) - 0.05],
      [0, y, radius(y) + 0.42],
      [1.35, y, radius(y) - 0.05],
    ];
    group.add(makeWire(lace, 0.22, white));
  }
  return group;
}
