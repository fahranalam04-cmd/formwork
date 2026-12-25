import * as THREE from 'three';
import { easeBetween, mix, radians } from '../../maths/numbers';
import { awayFromFront, makeSheet, makeWire, wornFinish } from './sheet';

const LACQUER = { clearcoat: 0.7, clearcoatRoughness: 0.22 };

/** A point on a head-shaped shell: so many degrees round from the front, so many up from the middle. */
type OnShell = (round: number, up: number, scale?: number) => [number, number, number];

/** An American football helmet with its face mask. */
export function helmet(colour: string, maskColour: string): THREE.Group {
  const group = new THREE.Group();
  const onShell: OnShell = (round, up, scale = 1) => {
    const level = Math.cos(radians(up));
    const front = Math.cos(radians(round));
    return [
      11.0 * scale * level * Math.sin(radians(round)) * (1 - 0.07 * easeBetween(-10, -50, up)),
      12.9 * scale * Math.sin(radians(up)),
      13.1 * scale * level * front * (front < 0 ? 1.04 : 1),
    ];
  };
  // its edge is high over the face, low over the jaw and lower still at the neck
  const edge = (round: number): number => {
    const away = awayFromFront(round);
    return mix(17, -47, easeBetween(50, 74, away)) + 13 * easeBetween(112, 150, away);
  };
  const shell = {
    across: 30,
    down: 8,
    thickness: 0.95,
    isClosed: true,
    surface: (u: number, v: number) => onShell(-u * 360, mix(89.5, edge(-u * 360), v ** 0.92)),
    // a light stripe over the top
    tone: (u: number, v: number) => {
      const away = awayFromFront(u * 360);
      return (away < 7 || away > 173) && v > 0.06 ? 2.4 : 1;
    },
  };
  group.add(makeSheet(shell, wornFinish(colour, 0.3, 0.15, LACQUER)));
  addMask(group, onShell, wornFinish(maskColour, 0.36, 0.75, { flatShading: false }));
  const ear = new THREE.CylinderGeometry(1.7, 1.7, 0.8, 6);
  for (const side of [-1, 1]) {
    const hole = new THREE.Mesh(ear, wornFinish('#0b0c0e', 0.8));
    hole.rotation.z = Math.PI / 2;
    hole.position.set(side * 10.6, -2.6, -0.6);
    group.add(hole);
  }
  return group;
}

function addMask(group: THREE.Group, onShell: OnShell, steel: THREE.Material): void {
  /** one bar from cheek to cheek, eleven points, standing out most in front of the mouth */
  const bow = (up: number, out: number, reach: number, drop = 0): number[][] =>
    Array.from({ length: 11 }, (_, i) => {
      const round = mix(-reach, reach, i / 10);
      const middle = Math.cos(((round / reach) * Math.PI) / 2) ** 0.8;
      const [x, y, z] = onShell(round, up, 1.02);
      return [x * (1 + 0.02 * middle), y - drop * middle, z + out * middle];
    });
  const bows = [bow(8, 3.4, 60), bow(-15, 6.2, 66, 0.4), bow(-32, 7.4, 64, 1.2), bow(-49, 8.6, 58, 2.2)];
  bows.forEach((points, i) => group.add(makeWire(points, i ? 0.5 : 0.58, steel)));
  const lowest = bows[3];
  for (const side of [-1, 1]) {
    const middle = 5 + side;
    const outer = 5 + side * 3;
    group.add(makeWire([bows[1][middle], bows[2][middle], lowest[middle]], 0.46, steel));
    group.add(makeWire([bows[0][outer], bows[1][outer], bows[2][outer], lowest[outer]], 0.46, steel));
    const chin = [side * 2.2, lowest[5][1] - 0.4, lowest[5][2] - 3.6];
    const strap = [onShell(side * 72, -30, 1.02), lowest[5 + side * 4], chin];
    group.add(makeWire(strap, 0.34, wornFinish('#c9d0d8', 0.7)));
  }
}

/** A cap with a brim, or with `ears` a batter's helmet: the same brim and a guard over each ear. */
export function cap(colour: string, ears = false): THREE.Group {
  const group = new THREE.Group();
  const size = ears ? 1 : 0.945;
  const [width, height, depth] = [11.0 * size, 12.4 * size, 13.0 * size];
  const lowerEdge = (round: number): number => {
    const away = awayFromFront(round);
    return ears
      ? mix(14, -34, easeBetween(54, 74, away)) + 26 * easeBetween(104, 140, away)
      : mix(13, 4, easeBetween(60, 130, away));
  };
  const onShell: OnShell = (round, up) => {
    const level = Math.cos(radians(up));
    const front = Math.cos(radians(round));
    return [
      width * level * Math.sin(radians(round)),
      height * Math.sin(radians(up)),
      depth * level * front * (front < 0 ? 1.04 : 1),
    ];
  };
  const crown = {
    across: 30,
    down: 7,
    thickness: ears ? 0.9 : 0.5,
    isClosed: true,
    surface: (u: number, v: number) => onShell(-u * 360, mix(89.5, lowerEdge(-u * 360), v ** 0.92)),
  };
  group.add(makeSheet(crown, wornFinish(colour, ears ? 0.3 : 0.86, 0.05, ears ? LACQUER : {})));
  const brim = {
    across: 12,
    down: 3,
    thickness: 0.45,
    surface: (u: number, v: number): number[] => {
      const round = mix(62, -62, u);
      const [x, y, z] = onShell(round, 13.5);
      const out = Math.cos(((round / 62) * Math.PI) / 2) ** 0.7;
      return [x * (1 + 0.02 * v), y - v * (0.8 + 1.4 * Math.abs(round / 62)), z + v * 7.4 * out];
    },
  };
  group.add(makeSheet(brim, wornFinish(colour, ears ? 0.4 : 0.86, 0)));
  return group;
}
