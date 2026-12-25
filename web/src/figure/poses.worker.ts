// Fetches one saved pose and works out which way every point of it faces. This runs beside the page (a "worker" is
// a second thread), so loading never makes the picture stutter.
import type { MovementData } from '../data/types';
import { parseJson, readFile } from '../data/packs';
import type { PoseAnswer, PoseRequest } from './pose-store';

const MOST_PLATES = 65536;
const MOVEMENTS_KEPT = 5;

/** The files of one movement: many moments of him in one small file. */
interface MovementFiles {
  /** the corners of his plates in every moment, in 1/64 of a centimetre */
  corners: Int16Array;
  movement: Pick<MovementData, 'shades' | 'plates'>;
  /** how dark each plate lies, for the moments listed in `shades` */
  shades: Uint8Array;
}

/** How to get all points of the body back from the corners that were saved. */
interface Sheet {
  /** for the first points: which corner each one is */
  copies: Uint32Array;
  /** for the rest: three corners each, and how much each of them counts */
  between: Uint32Array;
  weights: Float32Array;
  cornersPerMoment: number;
}

// everything is fetched once; a failed one is asked for again next time
const cache = new Map<string, Promise<unknown>>();
function once<T>(key: string, load: () => Promise<T>): Promise<T> {
  let answer = cache.get(key) as Promise<T> | undefined;
  if (!answer) {
    answer = load();
    answer.catch(() => cache.delete(key));
    cache.set(key, answer);
  }
  return answer;
}

let site = '';
const bodyFile = (name: string): Promise<ArrayBuffer> => readFile('data/man.bin', name, site);
const plateNumbers = (): Promise<Uint16Array> =>
  once('plates', async () => new Uint16Array(await bodyFile('flat.bin')));

const recent: string[] = [];
function openMovement(id: string): Promise<MovementFiles> {
  if (!recent.includes(id)) {
    recent.push(id);
    if (recent.length > MOVEMENTS_KEPT) {
      cache.delete(`movement ${recent.shift()}`);
    }
  }
  return once(`movement ${id}`, async () => {
    const read = (part: string): Promise<ArrayBuffer> => readFile(`data/moves/${id}.bin`, part, site);
    const [corners, movement, shades] = await Promise.all([read('bin'), read('json'), read('ao.bin')]);
    return {
      corners: new Int16Array(corners),
      movement: parseJson<MovementData>(movement),
      shades: new Uint8Array(shades),
    };
  });
}

const openSheet = (): Promise<Sheet> =>
  once('sheet', async () => {
    const data = await readFile('data/moves/expand.bin', 'bin', site);
    const [copied, mixed, cornersPerMoment] = new Uint32Array(data, 0, 4);
    const afterCopies = 16 + copied * 4;
    return {
      copies: new Uint32Array(data, 16, copied),
      between: new Uint32Array(data, afterCopies, mixed * 3),
      weights: new Float32Array(data, afterCopies + mixed * 12, mixed * 3),
      cornersPerMoment,
    };
  });

/**
 * A movement is kept as the corners of his plates only. Every other point is one of those corners, or lies on a
 * triangle between three of them.
 */
async function unpackPoints(id: string, moment: number): Promise<Float32Array> {
  const { corners } = await openMovement(id);
  const { copies, between, weights, cornersPerMoment } = await openSheet();
  const start = moment * cornersPerMoment * 3;
  const points = new Float32Array(copies.length * 3 + between.length);
  for (let i = 0; i < copies.length; i++) {
    const from = start + copies[i] * 3;
    points[i * 3] = corners[from] / 64;
    points[i * 3 + 1] = corners[from + 1] / 64;
    points[i * 3 + 2] = corners[from + 2] / 64;
  }
  for (let i = 0; i < between.length; i += 3) {
    const [a, b, c] = [start + between[i] * 3, start + between[i + 1] * 3, start + between[i + 2] * 3];
    for (let axis = 0; axis < 3; axis++) {
      points[copies.length * 3 + i + axis] =
        (corners[a + axis] * weights[i] +
          corners[b + axis] * weights[i + 1] +
          corners[c + axis] * weights[i + 2]) /
        64;
    }
  }
  return points;
}

/** How deep in shadow every point lies, for the moments that have it saved. */
async function unpackShade(id: string, moment: number): Promise<Uint8Array | null> {
  const { movement, shades } = await openMovement(id);
  const row = movement.shades.indexOf(moment);
  if (row < 0) {
    return null;
  }
  const plateOf = await plateNumbers();
  const shade = new Uint8Array(plateOf.length * 2);
  for (let i = 0; i < plateOf.length; i++) {
    shade[i * 2] = shades[row * movement.plates + plateOf[i]];
    shade[i * 2 + 1] = shade[i * 2] ? 255 : 0;
  }
  return shade;
}

/** Which way every point faces. All points of one plate face the same way. */
async function findNormals(points: Float32Array): Promise<Int8Array> {
  const triangles = await once('triangles', async () => new Uint32Array(await bodyFile('f.bin')));
  const plateOf = await plateNumbers();
  const count = points.length / 3;
  const perPoint = new Float32Array(points.length);
  for (let i = 0; i < triangles.length; i += 3) {
    const [a, b, c] = [triangles[i] * 3, triangles[i + 1] * 3, triangles[i + 2] * 3];
    const ux = points[b] - points[a];
    const uy = points[b + 1] - points[a + 1];
    const uz = points[b + 2] - points[a + 2];
    const wx = points[c] - points[a];
    const wy = points[c + 1] - points[a + 1];
    const wz = points[c + 2] - points[a + 2];
    // the cross product of two sides stands straight up from the triangle
    const x = uy * wz - uz * wy;
    const y = uz * wx - ux * wz;
    const z = ux * wy - uy * wx;
    for (const corner of [a, b, c]) {
      perPoint[corner] += x;
      perPoint[corner + 1] += y;
      perPoint[corner + 2] += z;
    }
  }
  const perPlate = new Float32Array(MOST_PLATES * 3);
  for (let i = 0; i < count; i++) {
    for (let axis = 0; axis < 3; axis++) {
      perPlate[plateOf[i] * 3 + axis] += perPoint[i * 3 + axis];
    }
  }
  const normals = new Int8Array(count * 4);
  for (let i = 0; i < count; i++) {
    const at = plateOf[i] * 3;
    const scale = 127 / (Math.hypot(perPlate[at], perPlate[at + 1], perPlate[at + 2]) || 1);
    normals[i * 4] = perPlate[at] * scale;
    normals[i * 4 + 1] = perPlate[at + 1] * scale;
    normals[i * 4 + 2] = perPlate[at + 2] * scale;
  }
  return normals;
}

self.onmessage = async ({ data: request }: MessageEvent<PoseRequest>) => {
  const { name } = request;
  site = request.site;
  const answer = (message: PoseAnswer, handOver: ArrayBuffer[] = []): void =>
    self.postMessage(message, { transfer: handOver });
  try {
    const [id, moment] = name.split('#');
    const points = await unpackPoints(id, Number(moment));
    const normals = await findNormals(points);
    const shade = await unpackShade(id, Number(moment));
    const buffers = [points.buffer, normals.buffer, ...(shade ? [shade.buffer] : [])] as ArrayBuffer[];
    answer({ name, points, normals, shade }, buffers);
  } catch (error) {
    answer({ name, error: String(error) });
  }
};
