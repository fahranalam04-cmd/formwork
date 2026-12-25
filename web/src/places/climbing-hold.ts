import * as THREE from 'three';

export interface HoldShape {
  seed: number;
  halfWidth: number;
  /** how far behind the lip the wall is */
  depth: number;
  height: number;
  /** how thick the lip is that the fingers wrap over */
  lip: number;
}

const ALONG = 56;
const AROUND = 72;

/** A climbing hold: a rolled lip that grows out of the wall. The lip runs through (0, 0, 0). */
export function makeHold({ seed, halfWidth, depth, height, lip }: HoldShape): THREE.BufferGeometry {
  // its cross-section, as [y, z]
  const outline = [
    [-height * 0.42, -0.2],
    [-lip, -lip * 0.72],
    [-lip * 0.2, -lip],
    [lip * 0.72, -lip * 0.72],
    [lip, 0],
    [lip * 0.62, lip * 0.9],
    [-lip * 0.05, lip * 1.7],
    [-lip * 0.1, depth * 0.45],
    [lip * 0.7, depth * 0.75],
    [lip * 1.5, depth],
    [-height, depth],
    [-height * 0.92, depth * 0.6],
    [-height * 0.72, depth * 0.22],
  ].map(([y, z]) => new THREE.Vector3(0, y, z));
  const section = new THREE.CatmullRomCurve3(outline, true, 'centripetal').getPoints(AROUND).slice(0, AROUND);
  const bumps = (a: number, b: number, c: number): number =>
    Math.sin(a * 0.55 + seed) * Math.sin(b * 0.5 + seed * 2.3) +
    0.5 * Math.sin(a * 1.1 + seed * 3.1) * Math.sin(c * 0.8 + seed);
  const position: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= ALONG; i++) {
    const along = (i / ALONG) * 2 - 1;
    const x = along * halfWidth;
    const full = Math.pow(Math.max(0, 1 - Math.abs(along) ** 3.2), 0.5); // it closes at both ends
    const dip = 1 + 0.14 * Math.cos(along * 3 + seed);
    for (const point of section) {
      const base = -height * 0.45;
      const y = base + (point.y - base) * (0.12 + 0.88 * full) * (point.y < -lip ? dip : 1);
      const z = depth + (point.z - depth) * (0.05 + 0.95 * full);
      const smoothNearLip = 1 - Math.exp(-Math.hypot(point.y, point.z) / 3);
      const bump = 0.22 * bumps(x, y, z) * smoothNearLip;
      position.push(x, y + bump, z - bump);
    }
  }
  for (let i = 0; i < ALONG; i++) {
    for (let a = 0; a < AROUND; a++) {
      const here = i * AROUND + a;
      const next = i * AROUND + ((a + 1) % AROUND);
      index.push(here, here + AROUND, next, next, here + AROUND, next + AROUND);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}
