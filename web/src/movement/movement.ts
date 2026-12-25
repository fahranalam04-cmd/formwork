// One lift or one sport as it was saved: which pose belongs to which second, what he holds, and the ball.
import * as THREE from 'three';
import type { Point } from '../camera/view';
import { parseJson, readFile } from '../data/packs';
import type { CastData, MovementData } from '../data/types';
import type { PoseDelivery } from '../figure/pose-store';
import type { Keyframe } from '../maths/keyframes';
import { clamp, mix } from '../maths/numbers';
import type { Place } from '../places/place';
import { BallInPlay } from '../sports/ball-in-play';
import { SwingTrail } from '../sports/swing-trail';
import { ToolInHand } from '../sports/tool-in-hand';

/** Seconds to step into a movement, to step back for another go, and to wait before it: where its file says nothing. */
export const STEP_IN = 1.7;
export const STEP_BACK = 1.5;
export const PAUSE_BEFORE = 0.7;

/** The movement is saved this many times a second. */
const RATE = 60;

export interface MovementFiles {
  data: MovementData;
  cast: CastData | null;
}

export async function loadMovementFiles(id: string): Promise<MovementFiles> {
  const read = async <T>(name: string): Promise<T> =>
    parseJson<T>(await readFile(`data/moves/${name}.bin`, 'json'));
  const data = await read<MovementData>(id);
  return { data, cast: data.cast ? await read<CastData>(data.cast) : null };
}

export class Movement {
  /** what he holds and hits. (What stands around him is in the place.) */
  readonly group = new THREE.Group();
  /** every saved moment, and the ones that have their shading saved */
  readonly poses: Keyframe[];
  readonly shades: Keyframe[];
  /** everything that has to be loaded before he can begin: his poses, and those of the other man */
  readonly poseNames: string[];
  readonly tool: ToolInHand | null;
  readonly ball: BallInPlay | null;
  readonly trail = new SwingTrail();
  /** where it happens */
  place: Place | null = null;
  /** its poses on their way, or null when they have not been asked for or were let go again */
  delivery: PoseDelivery | null = null;
  /** the graphics chip has everything but the poses */
  isPrepared = false;

  /** seconds */
  readonly length: number;
  /** where the last named part ends: a lift ends with a breath that is not part of it */
  readonly end: number;
  /** the second the ball is hit, or the blow lands */
  readonly hit: number;

  constructor(
    readonly id: string,
    readonly data: MovementData,
    readonly cast: CastData | null,
    camera: () => THREE.Camera,
  ) {
    const { keys, shades, tool, hold, ball, lines, warp } = data;
    const nameOf = (moment: number): string => `${id}#${moment}`;
    this.poses = Array.from({ length: keys }, (_, i) => [i, nameOf(i)]);
    this.shades = shades.map(i => [i, nameOf(i)]);
    const others = Array.from({ length: cast?.keys ?? 0 }, (_, i) => `${data.cast}#${i}`);
    this.poseNames = [...this.poses.map(([, name]) => name), ...others];
    this.length = (warp.length - 1) / RATE;
    this.end = lines?.at(-1)?.[0] ?? this.length;
    this.hit = ball?.at ?? data.mark ?? this.length * 0.5;

    this.tool = tool && hold ? new ToolInHand(tool, hold) : null;
    this.ball = ball ? new BallInPlay(ball, camera) : null;
    this.group.visible = false;
    for (const thing of [this.tool?.group, this.ball?.mesh]) {
      thing?.traverse(part => {
        part.castShadow = true;
        part.receiveShadow = true;
        part.frustumCulled = false;
      });
      if (thing) {
        this.group.add(thing);
      }
    }
    this.group.add(this.trail.mesh);
  }

  /** Everything of it that is in the room. */
  get things(): THREE.Object3D[] {
    return this.place ? [this.group, this.place.group] : [this.group];
  }

  /** The moment of the recording that belongs to a second: he is slower and faster than the clock, as he really was. */
  momentAt(seconds: number): number {
    const { warp } = this.data;
    const at = clamp(seconds * RATE, 0, warp.length - 1);
    const i = Math.min(warp.length - 2, Math.floor(at));
    return mix(warp[i], warp[i + 1], at - i);
  }

  /** Where his hips are in the room. */
  hipsAt(moment: number): Point {
    const { hips } = this.data;
    const i = clamp(Math.floor(moment), 0, hips.length - 2);
    return hips[i].map((v, axis) => mix(v, hips[i + 1][axis], moment - i)) as Point;
  }

  /** The second at which there is nothing left to see: he is done, and the ball is down. */
  get allSeen(): number {
    return Math.max(this.length, this.place?.endsAt(this.length) ?? 0);
  }

  /** How long he takes to step up to it. */
  get stepIn(): number {
    return this.data.stepin ?? STEP_IN;
  }

  /** How long he takes from standing ready back to standing still. */
  get stepOut(): number {
    return this.data.gym ? clamp(this.stepIn * 0.6, 1, 2.4) : this.stepIn / 1.25;
  }

  /**
   * He ends metres away from where he began. If he walked back he would run backwards, facing the net. The light goes
   * down instead, as between two takes of a film, and comes up with him where he started.
   */
  get endsFarAway(): boolean {
    const { gym, loop, hips, finish, ready } = this.data;
    const way = Math.hypot(hips[finish][0] - hips[ready][0], hips[finish][2] - hips[ready][2]);
    return !gym && !loop && way > 150;
  }

  /** He sits, lies, hangs or walks in it: from there he could not simply stand still. */
  get isFarFromStanding(): boolean {
    const { gym, hips, ready, beats } = this.data;
    const isWalk = beats.some(([, name]) => name.startsWith('Walk'));
    const way = Math.hypot(...hips[0].map((v, axis) => v - hips[ready][axis]));
    return !gym || isWalk || way > 20;
  }
}
