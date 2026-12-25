// Collects the parts of a machine and joins them: hundreds of small parts, but only one mesh for each material.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { type Breathe, doLater } from '../../places/in-turns';
import { type Finish, type Look, LOOKS, type MachineMaterials, type MaterialName } from './finishes';
import type { Shape } from './shapes';

interface Part {
  finish: Finish;
  look?: Look;
  shape: Shape;
  /** where it goes; the last matrix counts first */
  places: THREE.Matrix4[];
}

/** Shown until the real shape is made. */
const EMPTY = new THREE.BufferGeometry();

export class PartsKit {
  private readonly parts = new Map<MaterialName, Part[]>();

  constructor(readonly materials: MachineMaterials) {}

  add(finish: Finish, shape: Shape, ...places: THREE.Matrix4[]): this {
    const look = finish in LOOKS ? LOOKS[finish as keyof typeof LOOKS] : undefined;
    this.partsOf(look ? 'solid' : (finish as MaterialName)).push({
      finish,
      look: look as Look | undefined,
      shape,
      places,
    });
    return this;
  }

  /** Adds a group of parts that was thought out round (0, 0, 0), but stands somewhere else. */
  addAt(place: THREE.Matrix4, build: (kit: PartsKit) => void): this {
    const kit = new PartsKit(this.materials);
    build(kit);
    for (const [material, parts] of kit.parts) {
      const moved = parts.map(part => ({ ...part, places: [place, ...part.places] }));
      this.partsOf(material).push(...moved);
    }
    return this;
  }

  private partsOf(material: MaterialName): Part[] {
    let parts = this.parts.get(material);
    if (!parts) {
      this.parts.set(material, (parts = []));
    }
    return parts;
  }

  /** Everything in the shared material as one shape, at once. */
  join(): THREE.BufferGeometry {
    return joinNow(this.partsOf('solid'));
  }

  build(name: string): THREE.Group {
    const group = new THREE.Group();
    group.name = name;
    for (const [material, parts] of this.parts) {
      const mesh = new THREE.Mesh(EMPTY, this.materials[material]);
      const isLeftForLater = doLater(async breathe => {
        mesh.geometry = await shareShape(parts, breathe);
      });
      if (!isLeftForLater) {
        mesh.geometry = joinNow(parts);
      }
      mesh.name = material;
      mesh.castShadow = material !== 'shield' && material !== 'label';
      mesh.receiveShadow = true;
      if (material === 'shield') {
        mesh.renderOrder = 2;
      }
      group.add(mesh);
    }
    return group;
  }
}

const joinNow = (parts: Part[]): THREE.BufferGeometry => mergeGeometries(parts.map(makePart));

/** One part, made, painted and put in its place. */
function makePart({ finish, look, shape, places }: Part): THREE.BufferGeometry {
  const made = 'make' in shape ? shape.make() : shape;
  const geometry = made.index ? made.toNonIndexed() : made.clone();
  geometry.clearGroups();
  for (const name of Object.keys(geometry.attributes)) {
    if (!['position', 'normal', 'uv'].includes(name)) {
      geometry.deleteAttribute(name);
    }
  }
  for (const place of places.toReversed()) {
    geometry.applyMatrix4(place);
  }
  if (look) {
    paintPart(geometry, look);
  } else if (finish !== 'label') {
    layTexture(geometry);
  }
  return geometry;
}

function paintPart(geometry: THREE.BufferGeometry, [color, roughness, metalness, clearcoat]: Look): void {
  const { count } = geometry.attributes.position;
  const { r, g, b } = new THREE.Color(color);
  const colours = new Float32Array(count * 3);
  const surface = new Float32Array(count * 3);
  for (let i = 0; i < count * 3; i += 3) {
    colours.set([r, g, b], i);
    surface.set([roughness, metalness, clearcoat], i);
  }
  geometry.deleteAttribute('uv');
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  geometry.setAttribute('surface', new THREE.BufferAttribute(surface, 3));
}

/** Lays a texture on at its real size, from whichever side each triangle faces. */
function layTexture(geometry: THREE.BufferGeometry): void {
  const points = geometry.attributes.position;
  const uv = new Float32Array(points.count * 2);
  const corner = new THREE.Vector3();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  for (let i = 0; i < points.count; i += 3) {
    corner.fromBufferAttribute(points, i);
    a.fromBufferAttribute(points, i + 1).sub(corner);
    b.fromBufferAttribute(points, i + 2).sub(corner);
    a.cross(b);
    const [x, y, z] = [Math.abs(a.x), Math.abs(a.y), Math.abs(a.z)];
    const isFromTheSide = x >= y && x >= z;
    const isFromAbove = !isFromTheSide && y >= z;
    for (let j = i; j < i + 3; j++) {
      uv[j * 2] = isFromTheSide ? points.getZ(j) : points.getX(j);
      uv[j * 2 + 1] = isFromAbove ? points.getZ(j) : points.getY(j);
    }
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

// ---- the same machine stands in several lifts: whoever still holds a shape shares it with the next one that is
// written down in the same words

const known = new Map<string, WeakRef<THREE.BufferGeometry>>();
const whenMade = new WeakMap<THREE.BufferGeometry, Promise<void>>();

async function shareShape(parts: Part[], breathe: Breathe): Promise<THREE.BufferGeometry> {
  const id = await describe(parts, breathe);
  const same = id && known.get(id)?.deref();
  if (same) {
    await whenMade.get(same);
    return same;
  }
  const geometry = new THREE.BufferGeometry();
  if (id) {
    known.set(id, new WeakRef(geometry));
  }
  const making = (async () => {
    const made: THREE.BufferGeometry[] = [];
    for (const part of parts) {
      made.push(makePart(part));
      await breathe();
    }
    for (const [name, attribute] of Object.entries(mergeGeometries(made).attributes)) {
      geometry.setAttribute(name, attribute);
    }
    await breathe();
  })();
  whenMade.set(geometry, making);
  await making;
  return geometry;
}

/** A short number for everything that was written down, or null when a part is not described by its measures. */
async function describe(parts: Part[], breathe: Breathe): Promise<string | null> {
  const withoutIds = (key: string, value: unknown): unknown => (key === 'uuid' ? undefined : value);
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (const { finish, look, shape, places } of parts) {
    const [kind, measures] =
      'make' in shape
        ? [shape.name, shape.args]
        : [shape.type, (shape as { parameters?: unknown }).parameters];
    if (!measures) {
      return null;
    }
    const text = finish + kind + JSON.stringify([look, measures, places], withoutIds);
    for (let i = 0; i < text.length; i++) {
      const code = text.charCodeAt(i);
      a = Math.imul(a ^ code, 2654435761);
      b = Math.imul(b ^ code, 1597334677);
    }
    await breathe();
  }
  return `${a >>> 0}.${b >>> 0}.${parts.length}`;
}
