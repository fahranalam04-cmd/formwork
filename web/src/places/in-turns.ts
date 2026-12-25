// Shaping a machine takes a tenth of a second, long enough for the picture to stop. So a place is put together at
// once, but its meshes start empty and are filled a few milliseconds at a time, between two pictures.
import type * as THREE from 'three';

/** Gives the page its turn, if this has already taken long enough. */
export type Breathe = () => Promise<void>;
type Job = (breathe: Breathe) => Promise<void>;

/** The jobs of the place that is being put together right now, or null when shapes are made at once. */
let waiting: Job[] | null = null;
const nextTurn = (): Promise<void> => new Promise(resolve => setTimeout(resolve));

/** Runs `build`, then does the work it left for later in slices of so many milliseconds. */
export async function inTurns<T>(build: () => T, slice = 5): Promise<T> {
  const jobs: Job[] = (waiting = []);
  let result: T;
  try {
    result = build();
  } finally {
    waiting = null;
  }
  let since = performance.now();
  const breathe: Breathe = async () => {
    if (performance.now() - since > slice) {
      await nextTurn();
      since = performance.now();
    }
  };
  await breathe();
  for (const job of jobs) {
    await job(breathe);
  }
  return result;
}

/** Leaves a job for later. False when nobody will do it later: then do it at once. */
export function doLater(job: Job): boolean {
  waiting?.push(job);
  return waiting !== null;
}

/** Gives a mesh its shape, later if that is possible. */
export function shapeLater<T extends THREE.Mesh>(mesh: T, make: () => THREE.BufferGeometry): T {
  const isLeftForLater = doLater(async breathe => {
    mesh.geometry = make();
    await breathe();
  });
  if (!isLeftForLater) {
    mesh.geometry = make();
  }
  return mesh;
}
