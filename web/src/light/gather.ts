// A machine that arrives as light: points slide in level from both sides, settle on its surface from the floor up,
// and the solid machine comes up through them.
import * as THREE from 'three';
import { clamp01, mix } from '../maths/numbers';
import { seededRandom } from '../maths/random';
import { type Breathe, doLater } from '../places/in-turns';
import type { Uniform } from '../scene/room';
import { patchMaterial } from '../scene/shader-patches';
import { ADDED_LIGHT } from './glow';
import gatherVertex from './shaders/gather.vert.glsl?raw';
import lineFragment from './shaders/gather-line.frag.glsl?raw';
import pointFragment from './shaders/gather-point.frag.glsl?raw';
import riseFragment from './shaders/rise.frag.glsl?raw';
import riseVertex from './shaders/rise.glsl?raw';
import riseLitFragment from './shaders/rise-lit.frag.glsl?raw';
import spot from './shaders/spot.glsl?raw';

const POINTS = 2600;
/** Heights in centimetres: just under the floor, and above the top of the machine. */
const LOWEST = -4;
const HIGHEST = 275;

/** A corner list with the area of all triangles up to and including this one. */
type Triangle = [areaSoFar: number, a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3];

export class Gather {
  /** the points of light, to be put in the room beside the machine itself */
  readonly light = new THREE.Group();
  private readonly gathered: Uniform<number> = { value: 0 };
  private readonly rise: Uniform<number> = { value: LOWEST };
  private readonly pixels: Uniform<number> = { value: 1 };
  private readonly patched = new Set<THREE.Material>();

  /** To be made with inTurns(): looking at a hundred thousand triangles takes longer than one picture. */
  constructor(readonly machine: THREE.Group) {
    machine.updateMatrixWorld(true);
    const geometry = new THREE.BufferGeometry();
    doLater(async breathe => scatterPoints(await collectTriangles(machine, breathe), geometry));
    machine.traverse(part => {
      if (part instanceof THREE.Mesh) {
        this.letRise(part, part.name !== 'label');
      }
    });
    const uniforms = { gathered: this.gathered, rise: this.rise, pixels: this.pixels };
    const look = { ...ADDED_LIGHT, uniforms, vertexShader: gatherVertex };
    const points = new THREE.Points(
      geometry,
      new THREE.ShaderMaterial({ ...look, fragmentShader: spot + pointFragment }),
    );
    const lines = new THREE.LineSegments(
      geometry,
      new THREE.ShaderMaterial({ ...look, fragmentShader: lineFragment }),
    );
    for (const part of [points, lines]) {
      part.frustumCulled = false;
      part.renderOrder = 7;
    }
    this.light.add(points, lines);
    this.set(0, 0);
  }

  /** `gathered`: how many of the points are there, `rise`: how far up the solid machine is, both 0 to 1. */
  set(gathered: number, rise: number, pixels = 1): void {
    this.gathered.value = gathered;
    this.rise.value = mix(LOWEST, HIGHEST, rise);
    this.pixels.value = pixels;
    this.light.visible = gathered > 0 && rise < 1;
    this.machine.visible = rise > 0;
  }

  /** Every part of the machine is only drawn up to a height that rises. */
  private letRise(part: THREE.Mesh, isLit: boolean): void {
    const uniforms = { uRise: this.rise };
    const material = part.material as THREE.Material;
    if (!this.patched.has(material)) {
      this.patched.add(material);
      patchMaterial(material, isLit ? 'rise lit' : 'rise', {
        vertex: riseVertex,
        fragment: isLit ? `${riseFragment}\n${riseLitFragment}` : riseFragment,
        uniforms,
      });
    }
    const shadow = new THREE.MeshDepthMaterial();
    patchMaterial(shadow, 'rise', { vertex: riseVertex, fragment: riseFragment, uniforms });
    part.customDepthMaterial = shadow;
  }
}

/** Every triangle of the machine (without its number plates), where it lies in the machine. */
async function collectTriangles(machine: THREE.Group, breathe: Breathe): Promise<Triangle[]> {
  const triangles: Triangle[] = [];
  let area = 0;
  const intoMachine = new THREE.Matrix4().copy(machine.matrixWorld).invert();
  const place = new THREE.Matrix4();
  const copy = new THREE.Matrix4();
  const corner = (mesh: THREE.Mesh, i: number): THREE.Vector3 => {
    const { index, attributes } = mesh.geometry;
    const point = attributes.position as THREE.BufferAttribute;
    return new THREE.Vector3().fromBufferAttribute(point, index ? index.getX(i) : i).applyMatrix4(place);
  };
  const parts: THREE.Mesh[] = [];
  machine.traverse(part => {
    if (part instanceof THREE.Mesh && part.name !== 'label') {
      parts.push(part);
    }
  });
  for (const part of parts) {
    const corners = (part.geometry.index ?? part.geometry.attributes.position).count;
    const copies = part instanceof THREE.InstancedMesh ? part.count : 1;
    for (let n = 0; n < copies; n++) {
      place.multiplyMatrices(intoMachine, part.matrixWorld);
      if (part instanceof THREE.InstancedMesh) {
        part.getMatrixAt(n, copy);
        place.multiply(copy);
      }
      for (let i = 0; i < corners; i += 3) {
        const [a, b, c] = [corner(part, i), corner(part, i + 1), corner(part, i + 2)];
        const size = b.clone().sub(a).cross(c.clone().sub(a)).length();
        if (size > 1e-6) {
          area += size;
          triangles.push([area, a, b, c]);
        }
        if (i % 1500 === 0) {
          await breathe();
        }
      }
    }
  }
  return triangles;
}

/** Points spread evenly over the surface, each with the place it comes from and the moment it sets off. */
function scatterPoints(triangles: Triangle[], geometry: THREE.BufferGeometry): void {
  const random = seededRandom(5);
  const whole = triangles[triangles.length - 1][0];
  const position: number[] = [];
  const offset: number[] = [];
  const late: number[] = [];
  const end: number[] = [];
  for (let i = 0; i < POINTS; i++) {
    const [, a, b, c] = findTriangle(triangles, random() * whole);
    // a random place in the triangle: the far half of the square is folded back
    let u = random();
    let v = random();
    if (u + v > 1) {
      u = 1 - u;
      v = 1 - v;
    }
    const x = a.x + (b.x - a.x) * u + (c.x - a.x) * v;
    const y = a.y + (b.y - a.y) * u + (c.y - a.y) * v;
    const z = a.z + (b.z - a.z) * u + (c.z - a.z) * v;
    const outwards = x > 0 ? 1 : -1;
    const start = [outwards * (12 + 16 * random()), 1.5 * random(), 0];
    const delay = clamp01(y / 235) * 0.9 + random() * 0.1;
    // every point is there twice: the two ends of the short streak it draws while it moves
    for (const which of [0, 1]) {
      position.push(x, y, z);
      offset.push(...start);
      late.push(delay);
      end.push(which);
    }
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('offset', new THREE.Float32BufferAttribute(offset, 3));
  geometry.setAttribute('late', new THREE.Float32BufferAttribute(late, 1));
  geometry.setAttribute('end', new THREE.Float32BufferAttribute(end, 1));
}

/** The triangle that a place in the added-up areas falls in, found by halving the list again and again. */
function findTriangle(triangles: Triangle[], area: number): Triangle {
  let low = 0;
  let high = triangles.length - 1;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (triangles[middle][0] < area) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }
  return triangles[low];
}
