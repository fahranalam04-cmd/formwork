// Fine light: dust in the studio light, and motes that slide along the fibres of the chosen muscle. Nothing here is
// thrown about at random: every mote has a path, and the paths are the body's own.
import * as THREE from 'three';
import type { View } from '../camera/view';
import type { MuscleId, Side } from '../data/muscles';
import { parseJson, readFile } from '../data/packs';
import type { Figure } from '../figure/figure';
import { approach, clamp, clamp01, mix, smoothest } from '../maths/numbers';
import { seededRandom } from '../maths/random';
import type { Studio } from '../scene/studio';
import { Dust } from './dust';
import { Fibres, type Flow } from './fibres';
import { ADDED_LIGHT } from './glow';
import headFragment from './shaders/head.frag.glsl?raw';
import headVertex from './shaders/head.vert.glsl?raw';
import spot from './shaders/spot.glsl?raw';
import tailFragment from './shaders/tail.frag.glsl?raw';
import tailVertex from './shaders/tail.vert.glsl?raw';

/** How many motes there are on a muscle, and how many points are in each tail. */
const MOTES = 96;
const TAIL = 12;
/** Seconds for one wave of light to cross the muscle. */
const WAVE = 2.7;
/** How far apart the points of a tail are, as a part of the whole fibre. */
const TAIL_STEP = 0.024;
/** On flat plates long bright tails would read as scratches. */
const TAIL_BRIGHTNESS = 0.22;
/** Too dark to be seen on any screen. */
const UNSEEN = 0.002;
/** How bright each point of a tail is: less and less towards its end. */
const THINNER = Array.from({ length: TAIL }, (_, k) => TAIL_BRIGHTNESS * (1 - k / (TAIL - 1)) ** 1.4);

interface Mote {
  path: number | null;
  /** it is on its way over from another muscle: from where, and how far along, 0 to 1 */
  from: THREE.Vector3;
  arrived: number;
  now: THREE.Vector3;
  tail: THREE.Vector3[];
  brightness: number;
  round: number | null;
  /** how much the skin under it faces the camera, 0 to 1 */
  facing: number;
  // what makes each one a little different
  delay: number;
  offset: number;
  size: number;
  aboveSkin: number;
  length: number;
  lane: number;
}

export interface MotesLook {
  /** how fast the light runs: 1 at rest, more on a pull, below zero when the weight goes back up */
  rate?: number;
  /** how bright it is, 0 to 1 */
  power?: number;
  /** how much light there is for the dust */
  room: number;
  side: number;
  /** 0: all of them. 1: only the few that show the way of the fibres while he trains */
  few?: number;
  view: Pick<View, 'at' | 'h'>;
}

export class Motes {
  readonly group = new THREE.Group();
  readonly heads: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  readonly tails: THREE.LineSegments<THREE.BufferGeometry, THREE.ShaderMaterial>;
  /** draws them once although there is nothing to see, so the graphics driver is ready for them */
  drawOnce = false;

  private readonly dust: Dust;
  private readonly motes: Mote[];
  private fibres: Fibres | null = null;
  private time = 0;
  private muscle: string | null = null;
  private power = 0;
  private phase = 0;
  /** which way the tails point: 1 or -1, and slowly over from one to the other */
  private lean = 1;
  private readonly skin: [number, number, number] = [0, 0, 0];

  constructor(
    private readonly studio: Studio,
    private readonly figure: Figure,
  ) {
    const random = seededRandom(11);
    this.dust = new Dust(random);
    this.motes = Array.from({ length: MOTES }, () => makeMote(random));
    this.heads = new THREE.Points(
      makeLine(MOTES, 2),
      new THREE.ShaderMaterial({
        ...ADDED_LIGHT,
        uniforms: { pixels: { value: 1 } },
        vertexShader: headVertex,
        fragmentShader: spot + headFragment,
      }),
    );
    this.tails = new THREE.LineSegments(
      makeLine(MOTES * (TAIL - 1) * 2, 1),
      new THREE.ShaderMaterial({ ...ADDED_LIGHT, vertexShader: tailVertex, fragmentShader: tailFragment }),
    );
    for (const part of [this.heads, this.tails]) {
      part.frustumCulled = false;
      part.renderOrder = 9;
    }
    this.group.add(this.dust.points, this.heads, this.tails);
    studio.scene.add(this.group);
  }

  async load(): Promise<void> {
    const [flow, points] = await Promise.all([
      readFile('data/man.bin', 'flow.json'),
      readFile('data/man.bin', 'flow.bin'),
    ]);
    this.fibres = new Fibres(parseJson<Flow>(flow), new Uint32Array(points), this.figure);
  }

  /**
   * Chooses the muscle the light runs along. The motes already in the air slide across to it; if there were none,
   * they start at the root of its fibres.
   */
  follow(muscle: MuscleId | null, side: Side = 0): void {
    const key = muscle && muscle + side;
    if (key === this.muscle || !this.fibres) {
      return;
    }
    const wereFlying = this.muscle !== null && this.power > 0.15;
    const { of } = this.fibres.flow;
    const left = of[`${muscle}+`] ?? [];
    const right = of[`${muscle}-`] ?? [];
    const paths = side > 0 ? left : side < 0 ? right : [...left, ...right];
    this.muscle = paths.length ? key : null;
    if (!paths.length) {
      return;
    }
    this.phase = wereFlying ? 0.22 : -0.06;
    this.motes.forEach((mote, i) => {
      if (mote.path !== null && wereFlying) {
        mote.from.copy(mote.now);
        mote.arrived = 0;
      } else {
        mote.arrived = 1;
        mote.round = null;
      }
      mote.path = paths[Math.floor(((i + mote.lane) / MOTES) * paths.length) % paths.length];
    });
  }

  /** Moves everything on. True while there is light on a muscle. */
  step(seconds: number, { rate = 1, power = 1, room, side, few = 0, view }: MotesLook): boolean {
    const { camera, renderer, height } = this.studio;
    const lens = Math.tan((camera.fov * Math.PI) / 360);
    const pixels = (height * renderer.getPixelRatio()) / (2 * lens);
    this.time += seconds;
    this.phase += (seconds / WAVE) * rate;
    const distance = view.h / 2 / lens;
    this.dust.set({ time: this.time, strength: room, centre: view.at, distance, pixels, side });
    this.heads.material.uniforms.pixels.value = pixels;
    this.power = mix(this.power, this.muscle ? power : 0, approach(seconds, this.muscle ? 7 : 5));

    const isLit = this.power > 0.004;
    this.heads.visible = isLit || this.drawOnce;
    this.tails.visible = isLit || this.drawOnce;
    this.drawOnce = false;
    if (!isLit) {
      if (!this.muscle) {
        this.motes.forEach(mote => (mote.path = null));
      }
      return false;
    }
    const scale = clamp(view.h / 80, 0.75, 1.7);
    this.motes.forEach((mote, i) => {
      const thinned = i % 5 < 2 ? 1 - 0.35 * few : 1 - few;
      // most of them are out while he trains. Those only need to know where they are, not where their tail is
      this.moveMote(mote, seconds, rate, thinned < UNSEEN ? 1 : TAIL);
      const brightness = mote.brightness * this.power * mote.facing * thinned;
      this.writeMote(mote, i, brightness, mote.size * scale * (1 - 0.3 * few));
    });
    for (const part of [this.heads, this.tails]) {
      part.geometry.attributes.position.needsUpdate = true;
      part.geometry.attributes.look.needsUpdate = true;
    }
    return true;
  }

  private moveMote(mote: Mote, seconds: number, rate: number, points: number): void {
    const run = this.phase + mote.offset;
    const round = Math.floor(run);
    const along = run - round;
    let brightness = 0;
    if (mote.path !== null) {
      const hasNotStarted = run < 0 && this.phase < 0.5;
      brightness = hasNotStarted ? 0 : Math.pow(Math.max(0, Math.sin(Math.PI * clamp01(along))), 0.7);
      mote.arrived = Math.min(1, mote.arrived + seconds / (0.62 + 0.3 * mote.delay));
      this.lean = mix(this.lean, Math.sign(rate) || 1, approach(seconds, 0.05));
      if (mote.arrived < 1) {
        brightness = Math.max(brightness, 0.6 * Math.sin(Math.PI * smoothest(mote.arrived)));
      }
      for (let k = 0; k < points; k++) {
        const point = mote.tail[k];
        this.placeOnFibre(mote.path, along - k * TAIL_STEP * mote.length * this.lean, mote.aboveSkin, point);
        if (k === 0) {
          mote.facing = this.facingCamera(point);
        }
        if (mote.arrived < 1) {
          this.flyOver(point, mote.from, smoothest(mote.arrived - k * 0.014));
        }
      }
      mote.now.copy(mote.tail[0]);
    }
    const isNewRound = mote.round !== round;
    mote.brightness = isNewRound ? 0 : mix(mote.brightness, brightness, approach(seconds, 16));
    mote.round = round;
  }

  /**
   * Where a path runs right now, on the body as it is posed right now. `along` is 0 to 1 along the fibre, `above`
   * how far off the skin. Also remembers which way the skin faces there.
   */
  private placeOnFibre(path: number, along: number, above: number, out: THREE.Vector3): void {
    const { skin } = this;
    const spot = this.fibres!.at(path, along); // a mote only has a path once they are loaded
    const length = Math.sqrt(spot[3] * spot[3] + spot[4] * spot[4] + spot[5] * spot[5]) || 1;
    skin[0] = spot[3] / length;
    skin[1] = spot[4] / length;
    skin[2] = spot[5] / length;
    out.set(spot[0] + skin[0] * above, spot[1] + skin[1] * above, spot[2] + skin[2] * above);
  }

  /** Where the skin turns away from the camera the motes would pile up into a ragged edge, so they go out there. */
  private facingCamera(point: THREE.Vector3): number {
    const { position } = this.studio.camera;
    const [x, y, z] = [position.x - point.x, position.y - point.y, position.z - point.z];
    const facing = (this.skin[0] * x + this.skin[1] * y + this.skin[2] * z) / (Math.hypot(x, y, z) || 1);
    return clamp01((facing - 0.12) / 0.4);
  }

  /** On the way from one muscle to the next a mote goes round the outside of him, never through him. */
  private flyOver(point: THREE.Vector3, from: THREE.Vector3, t: number): void {
    if (t >= 1) {
      return;
    }
    const outwards = Math.sin(Math.PI * t) * Math.min(16, from.distanceTo(point) * 0.16);
    const middle = this.figure.mesh.position.z;
    const x = mix(from.x, point.x, t);
    const y = mix(from.y, point.y, t);
    const z = mix(from.z, point.z, t) - middle;
    const length = Math.hypot(x, z) || 1;
    point.set(x + (x / length) * outwards, y, z + (z / length) * outwards + middle);
  }

  private writeMote(mote: Mote, i: number, brightness: number, size: number): void {
    const heads = this.heads.geometry.attributes;
    mote.now.toArray(heads.position.array, i * 3);
    heads.look.array[i * 2] = brightness * 1.3;
    heads.look.array[i * 2 + 1] = size;

    const { position, look } = this.tails.geometry.attributes;
    const first = i * (TAIL - 1) * 2;
    for (let end = 0; end < (TAIL - 1) * 2; end++) {
      const k = (end + 1) >> 1; // every bit of tail is a line between two points: 0 1, 1 2, 2 3 and so on
      mote.tail[k].toArray(position.array, (first + end) * 3);
      look.array[first + end] = brightness * THINNER[k];
    }
  }
}

function makeMote(random: () => number): Mote {
  return {
    path: null,
    from: new THREE.Vector3(),
    now: new THREE.Vector3(),
    tail: Array.from({ length: TAIL }, () => new THREE.Vector3()),
    arrived: 1,
    brightness: 0,
    round: null,
    facing: 1,
    delay: random(),
    offset: (random() + random() + random() - 1.5) * 0.3,
    size: 0.26 + random() * 0.26,
    aboveSkin: 0.3 + random() * 0.55,
    length: 0.5 + random() * 0.8,
    lane: random(),
  };
}

/** Room for a number of points, each with a place and `values` numbers about how it looks. */
function makeLine(points: number, values: number): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(points * 3), 3));
  geometry.setAttribute('look', new THREE.BufferAttribute(new Float32Array(points * values), values));
  return geometry;
}
