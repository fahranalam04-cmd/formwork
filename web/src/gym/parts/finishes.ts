// What machines are painted with. Most finishes share one material: colour, roughness, metalness and clear coat
// travel with each point of the shape, so a whole machine is drawn in one go.
import * as THREE from 'three';
import { clamp01, easeBetween } from '../../maths/numbers';
import { seededRandom } from '../../maths/random';
import { doLater } from '../../places/in-turns';
import { patchMaterial } from '../../scene/shader-patches';
import machineFragment from '../shaders/machine.frag.glsl?raw';
import machineVertex from '../shaders/machine.vert.glsl?raw';

/** The colours everything in this gym has. `touch`: the parts a user adjusts. */
export const DARK = {
  frame: '#17191c',
  accent: '#0d0e10',
  pad: '#1a1a1c',
  metal: '#8d9196',
  touch: '#6d7176',
};

export type Look = [
  color: THREE.ColorRepresentation,
  roughness: number,
  metalness: number,
  clearcoat: number,
];

export const LOOKS = {
  frame: [DARK.frame, 0.44, 0, 0.5],
  accent: [DARK.accent, 0.5, 0.2, 0.35],
  plate: ['#1d1e21', 0.4, 0.5, 0.3],
  metal: [DARK.metal, 0.27, 1, 0],
  chrome: ['#e6e6e4', 0.1, 1, 0],
  nylon: ['#26282c', 0.46, 0, 0.25],
  cable: ['#151517', 0.36, 0, 0.5],
  rubber: ['#1d1d1f', 0.86, 0, 0],
  piping: [new THREE.Color(DARK.pad).multiplyScalar(0.5), 0.46, 0, 0.2],
  stitch: ['#6f7277', 0.8, 0, 0],
  touch: [DARK.touch, 0.28, 0.95, 0],
  dark: ['#0b0b0c', 0.9, 0, 0],
} satisfies Record<string, Look>;

/** The materials of a machine. `solid` is the shared one. */
export type MachineMaterials = Record<'solid' | 'pad' | 'foam' | 'shield', THREE.MeshPhysicalMaterial> & {
  label?: THREE.MeshStandardMaterial;
};
export type MaterialName = keyof MachineMaterials;
/** What a part can be made of. */
export type Finish = keyof typeof LOOKS | Exclude<MaterialName, 'solid'>;

export function machineMaterials(): MachineMaterials {
  const make = (look: THREE.MeshPhysicalMaterialParameters): THREE.MeshPhysicalMaterial =>
    new THREE.MeshPhysicalMaterial(look);
  const { leather, foam } = getSurfaces();
  const solid = make({
    vertexColors: true,
    roughness: 1,
    metalness: 1,
    clearcoat: 1,
    clearcoatRoughness: 0.3,
  });
  patchMaterial(solid, 'machine', { vertex: machineVertex, fragment: machineFragment });
  return {
    solid,
    pad: make({
      color: DARK.pad,
      roughness: 0.5,
      sheen: 0.35,
      sheenRoughness: 0.5,
      sheenColor: new THREE.Color(DARK.pad).lerp(new THREE.Color('#ffffff'), 0.35),
      clearcoat: 0.15,
      clearcoatRoughness: 0.42,
      bumpMap: leather,
      bumpScale: 1.1,
    }),
    foam: make({ color: '#242528', roughness: 0.72, bumpMap: foam, bumpScale: 0.5 }),
    shield: make({
      color: '#3a3f45',
      roughness: 0.06,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  };
}

// ---- the grain of leather and foam, drawn once

/** A picture that is painted by the page itself. `size`: it repeats after this many centimetres. */
export function paintTexture(
  width: number,
  height: number,
  paint: (picture: CanvasRenderingContext2D) => void,
  size = 0,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d')!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8;
  if (size) {
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(1 / size, 1 / size);
  }
  return texture;
}

/** A square height map: `height` gives 0 to 1 for every pixel. It is painted row by row, later if that is possible. */
function paintHeights(width: number, size: number, height: (x: number, y: number) => number): THREE.Texture {
  let picture!: CanvasRenderingContext2D;
  const texture = paintTexture(width, width, canvas => (picture = canvas), size);
  const image = picture.createImageData(width, width);
  const paintRow = (y: number): void => {
    for (let x = 0; x < width; x++) {
      const grey = clamp01(height(x, y)) * 255;
      image.data.set([grey, grey, grey, 255], (y * width + x) * 4);
    }
  };
  const finish = (): void => {
    picture.putImageData(image, 0, 0);
    texture.needsUpdate = true;
  };
  const isLeftForLater = doLater(async breathe => {
    for (let y = 0; y < width; y++) {
      paintRow(y);
      await breathe();
    }
    finish();
  });
  if (!isLeftForLater) {
    for (let y = 0; y < width; y++) {
      paintRow(y);
    }
    finish();
  }
  return texture;
}

/**
 * Cells like the grain of leather: gives the distances to the nearest and the second nearest of many scattered points.
 * It has no edges, so the picture can repeat.
 */
function scatterCells(count: number, width: number, seed: number) {
  const random = seededRandom(seed);
  const points: [number, number][] = [];
  for (let j = 0; j < count; j++) {
    for (let i = 0; i < count; i++) {
      points.push([((i + random()) / count) * width, ((j + random()) / count) * width]);
    }
  }
  const across = (a: number, b: number): number => Math.min(Math.abs(a - b), width - Math.abs(a - b));
  return (x: number, y: number): [nearest: number, second: number] => {
    const column = Math.floor((x / width) * count);
    const row = Math.floor((y / width) * count);
    let nearest = Infinity;
    let second = Infinity;
    for (let dj = -1; dj < 2; dj++) {
      for (let di = -1; di < 2; di++) {
        const j = (row + dj + count) % count;
        const i = (column + di + count) % count;
        const [px, py] = points[j * count + i];
        const distance = Math.hypot(across(px, x), across(py, y));
        if (distance < nearest) {
          [nearest, second] = [distance, nearest];
        } else if (distance < second) {
          second = distance;
        }
      }
    }
    return [(nearest * count) / width, (second * count) / width];
  };
}

let surfaces: { leather: THREE.Texture; foam: THREE.Texture } | undefined;

function getSurfaces(): { leather: THREE.Texture; foam: THREE.Texture } {
  if (!surfaces) {
    const large = scatterCells(26, 512, 7);
    const small = scatterCells(60, 512, 9);
    const bubbles = scatterCells(48, 256, 3);
    surfaces = {
      leather: paintHeights(512, 9, (x, y) => {
        const [a, b] = [large(x, y), small(x, y)];
        return 0.25 + 0.6 * easeBetween(0, 0.3, a[1] - a[0]) + 0.15 * easeBetween(0, 0.4, b[1] - b[0]);
      }),
      foam: paintHeights(256, 6, (x, y) => 0.3 + 0.7 * easeBetween(0, 0.45, bubbles(x, y)[0])),
    };
  }
  return surfaces;
}
