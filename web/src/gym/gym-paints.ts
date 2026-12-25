// What the simple things in the gym are painted with (bars, plates, benches, racks), and the shapes they are made of.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { type Arriving, gymPaint, letArriveInGym, paint } from '../places/paint';
import { copies, mesh, type Spot, vector } from '../places/solids';
import { type MachineMaterials, machineMaterials } from './parts/finishes';
import { PartsKit } from './parts/kit';
import { makeLabel } from './parts/weight-tower';

/** One set for a whole lift, so that nothing is prepared twice. */
export class GymPaints {
  readonly steel: THREE.MeshPhysicalMaterial;
  readonly knurl: THREE.MeshPhysicalMaterial;
  readonly black: THREE.MeshPhysicalMaterial;
  readonly frame: THREE.MeshPhysicalMaterial;
  readonly pad: THREE.MeshPhysicalMaterial;
  readonly hole: THREE.MeshPhysicalMaterial;
  readonly rubber: THREE.MeshPhysicalMaterial;
  /** 20 kg plates are blue and 10 kg plates green in every gym that follows the competition colours */
  readonly blue: THREE.MeshPhysicalMaterial;
  readonly green: THREE.MeshPhysicalMaterial;
  readonly grey: THREE.MeshPhysicalMaterial;
  readonly rope: THREE.MeshPhysicalMaterial;
  private machine: MachineMaterials | null = null;

  constructor(readonly place: Arriving) {
    const lacquer = { clearcoat: 0.4, clearcoatRoughness: 0.35 };
    this.steel = gymPaint(place, '#8b929a', 0.46, 0.9, { envMapIntensity: 0.7 });
    this.knurl = gymPaint(place, '#80868d', 0.52, 0.9, { envMapIntensity: 0.8 });
    this.rubber = gymPaint(place, '#1c1f23', 0.78, 0);
    this.blue = gymPaint(place, '#1c375c', 0.78, 0);
    this.green = gymPaint(place, '#1b4035', 0.78, 0);
    this.black = gymPaint(place, '#0f1113', 0.6, 0.1);
    this.frame = gymPaint(place, '#262b31', 0.42, 0.25, lacquer);
    this.pad = gymPaint(place, '#17191c', 0.55, 0, { clearcoat: 0.15, clearcoatRoughness: 0.5 });
    this.hole = gymPaint(place, '#040506', 0.9, 0);
    this.grey = paint(place, '#2c3036', 0.6, 0.1);
    this.rope = paint(place, '#23262b', 0.82, 0);
  }

  /** An empty kit for a machine in this lift. `title`: what is written on it. */
  newKit(title?: string): PartsKit {
    if (!this.machine) {
      this.machine = machineMaterials();
      Object.values(this.machine).forEach(material => prepareForGym(material, this.place));
    }
    if (!title) {
      return new PartsKit(this.machine);
    }
    const label = makeLabel(title);
    prepareForGym(label, this.place);
    return new PartsKit({ ...this.machine, label });
  }
}

/** A finished machine keeps its own paint, and only gains the way things arrive in the gym. */
function prepareForGym(material: THREE.MeshStandardMaterial, place: Arriving): void {
  if (material.metalness > 0.8 && material.roughness < 0.45) {
    material.roughness = 0.46;
    material.envMapIntensity = 0.6;
  } else {
    material.envMapIntensity *= 1.7; // dark frames catch enough of the room to be read
  }
  letArriveInGym(material, place);
}

/** The same for everything in a group that was built with its own materials. */
export function prepareGroupForGym(group: THREE.Object3D, place: Arriving): void {
  const done = new Set<THREE.Material>();
  group.traverse(part => {
    if (part instanceof THREE.Mesh && !done.has(part.material)) {
      done.add(part.material);
      prepareForGym(part.material, place);
    }
  });
}

export function castShadows(group: THREE.Object3D): void {
  group.traverse(part => {
    if (part instanceof THREE.Mesh) {
      part.castShadow = part.receiveShadow = true;
      part.frustumCulled = false;
    }
  });
}

/** A block with rounded edges, its middle at a spot. */
export function box(
  [width, height, depth]: [number, number, number],
  at: Spot,
  material: THREE.Material,
  round = 0.7,
): THREE.Mesh {
  const radius = Math.min(round, width / 2.1, height / 2.1, depth / 2.1);
  const made = mesh(new RoundedBoxGeometry(width, height, depth, 2, radius), material);
  made.position.copy(vector(at));
  return made;
}

/** Turned on a lathe and laid along x: the outline is [radius, how far along]. */
export function turned(outline: number[][], sides = 48, crease = 0.5): THREE.BufferGeometry {
  const points = outline.map(([radius, along]) => new THREE.Vector2(radius, along));
  return toCreasedNormals(new THREE.LatheGeometry(points, sides), crease).rotateZ(-Math.PI / 2);
}

/** The holes of a post, every 10 cm on its front and its back. */
export function drillHoles(x: number, z: number, from: number, to: number, paints: GymPaints): THREE.Mesh {
  const places: THREE.Matrix4[] = [];
  for (let i = 0; i < Math.floor((to - from) / 10); i++) {
    for (const side of [-3.62, 3.62]) {
      places.push(new THREE.Matrix4().makeTranslation(x, from + i * 10, z + side));
    }
  }
  const hole = new THREE.CylinderGeometry(1.1, 1.1, 0.3, 12).rotateX(Math.PI / 2);
  return copies(hole, paints.hole, places);
}
