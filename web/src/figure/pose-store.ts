// Saved poses: fetched and worked out beside the page by poses.worker.ts, then handed to the graphics chip one at a
// time, so that loading a movement never makes the picture stutter.
import * as THREE from 'three';
import { SITE } from '../data/download';
import type { Studio } from '../scene/studio';
import porterFragment from './shaders/porter.frag.glsl?raw';
import porterVertex from './shaders/porter.vert.glsl?raw';

export interface SavedPose {
  /** where every point is, and which way it faces (four small numbers each, the last one unused) */
  points: Float32Array;
  normals: Int8Array;
  /** the same data as the graphics chip wants it */
  position: THREE.BufferAttribute;
  normal: THREE.BufferAttribute;
  shade?: THREE.BufferAttribute;
}

/** What the page asks of the worker, and what comes back. */
export interface PoseRequest {
  site: string;
  /** "back-squat#4" is moment 4 of a movement */
  name: string;
}
export type PoseAnswer =
  | { name: string; error: string }
  | { name: string; error?: undefined; points: Float32Array; normals: Int8Array; shade: Uint8Array | null };

/** A row of poses on their way. */
export interface PoseDelivery {
  /** settles when all of them have been worked out; fails when one could not be loaded */
  wait: Promise<unknown>;
  /** hands one more to the graphics chip. False when there is none waiting right now */
  handOverOne(): boolean;
  done(): boolean;
}

/** Poses that are ready to be shown, by name. */
export type SavedPoses = ReadonlyMap<string, SavedPose>;

/** A pose the worker still has to be asked for. */
interface Errand {
  name: string;
  resolve: (answer: PoseArrived) => void;
  reject: (error: Error) => void;
}
type PoseArrived = Extract<PoseAnswer, { points: Float32Array }>;

/** The worker has this many to do at a time. The others wait here, where they can still be called off. */
const UNDERWAY = 3;

export class PoseStore {
  readonly saved = new Map<string, SavedPose>();
  /** the next one is at the front */
  private errands: Errand[] = [];
  private underway = 0;
  private worker: Worker | null = null;
  private readonly porter: ReturnType<typeof makePorter>;
  private readonly noShade: THREE.BufferAttribute;

  constructor(
    private readonly studio: Studio,
    pointCount: number,
  ) {
    this.porter = makePorter();
    this.noShade = new THREE.BufferAttribute(new Uint8Array(pointCount * 2), 2, true);
  }

  /** The porter's first trip is the slow one: make it while the page is still black. */
  warmUp(): void {
    this.carry({
      position: new THREE.BufferAttribute(new Float32Array(3 * 3), 3),
      normal: new THREE.BufferAttribute(new Int8Array(3 * 4), 4, true),
      shade: new THREE.BufferAttribute(new Uint8Array(3 * 2), 2, true),
    });
  }

  /** What was asked for last comes first: that is what he is about to do. */
  fetch(names: string[]): PoseDelivery {
    const ready: [name: string, pose: SavedPose][] = [];
    const errands: Errand[] = [];
    const wait = Promise.all(
      names
        .filter(name => !this.saved.has(name))
        .map(async name => {
          const answer = await new Promise<PoseArrived>((resolve, reject) => {
            errands.push({ name, resolve, reject });
          });
          const pose: SavedPose = {
            points: answer.points,
            normals: answer.normals,
            position: new THREE.BufferAttribute(answer.points, 3),
            normal: new THREE.BufferAttribute(answer.normals, 4, true),
          };
          if (answer.shade) {
            pose.shade = new THREE.BufferAttribute(answer.shade, 2, true);
          }
          ready.push([name, pose]);
        }),
    );
    this.errands.unshift(...errands);
    this.runErrands();
    return {
      wait,
      handOverOne: () => {
        const next = ready.shift();
        if (!next) {
          return false;
        }
        const [name, pose] = next;
        this.carry(pose);
        this.saved.set(name, pose);
        return true;
      },
      done: () => names.every(name => this.saved.has(name)),
    };
  }

  /** These are needed before all others after all. */
  hurry(names: string[]): void {
    const isUrgent = ({ name }: Errand): boolean => names.includes(name);
    this.errands = [...this.errands.filter(isUrgent), ...this.errands.filter(errand => !isUrgent(errand))];
  }

  /** Lets go of poses that are no longer needed, on the graphics chip too. The ones not yet begun are called off. */
  forget(names: string[]): void {
    this.errands = this.errands.filter(({ name }) => !names.includes(name));
    const { geometry } = this.porter;
    for (const name of names) {
      const pose = this.saved.get(name);
      if (!pose) {
        continue;
      }
      geometry.setAttribute('position', pose.position);
      geometry.setAttribute('aN', pose.normal);
      if (pose.shade) {
        geometry.setAttribute('aA', pose.shade);
      }
      geometry.dispose(); // three.js frees whatever the geometry holds at this moment
      this.saved.delete(name);
    }
  }

  private runErrands(): void {
    while (this.underway < UNDERWAY && this.errands.length) {
      const { name, resolve, reject } = this.errands.shift()!;
      this.underway++;
      void this.ask(name)
        .then(resolve, reject)
        .finally(() => {
          this.underway--;
          this.runErrands();
        });
    }
  }

  private ask(name: string): Promise<PoseArrived> {
    const worker = (this.worker ??= new Worker(new URL('./poses.worker.ts', import.meta.url), {
      type: 'module',
    }));
    return new Promise((resolve, reject) => {
      const listen = ({ data }: MessageEvent<PoseAnswer>): void => {
        if (data.name !== name) {
          return;
        }
        worker.removeEventListener('message', listen);
        if (data.error === undefined) {
          resolve(data);
        } else {
          reject(new Error(data.error));
        }
      };
      worker.addEventListener('message', listen);
      worker.postMessage({ site: SITE, name } satisfies PoseRequest);
    });
  }

  /** Data only travels to the graphics chip when something is drawn with it, so one speck is, where nobody sees. */
  private carry(pose: Pick<SavedPose, 'position' | 'normal' | 'shade'>): void {
    const { geometry, scene, target } = this.porter;
    const { renderer, camera } = this.studio;
    geometry.setAttribute('position', pose.position);
    geometry.setAttribute('aN', pose.normal);
    geometry.setAttribute('aA', pose.shade ?? this.noShade);
    const shadowsDue = renderer.shadowMap.needsUpdate;
    renderer.shadowMap.needsUpdate = false;
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.shadowMap.needsUpdate = shadowsDue;
  }
}

function makePorter(): {
  geometry: THREE.BufferGeometry;
  scene: THREE.Scene;
  target: THREE.WebGLRenderTarget;
} {
  const geometry = new THREE.BufferGeometry();
  geometry.setDrawRange(0, 3);
  const speck = new THREE.Mesh(
    geometry,
    new THREE.ShaderMaterial({ vertexShader: porterVertex, fragmentShader: porterFragment }),
  );
  speck.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(speck);
  return { geometry, scene, target: new THREE.WebGLRenderTarget(1, 1) };
}
