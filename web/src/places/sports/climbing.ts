// A wall to climb: it leans over him, and slides past as he goes up. In its own directions x is sideways, y is up the
// wall and -z is out towards him.
import * as THREE from 'three';
import type { WallData } from '../../data/types';
import { radians } from '../../maths/numbers';
import type { Uniform } from '../../scene/room';
import { patchMaterial } from '../../scene/shader-patches';
import { type HoldShape, makeHold } from '../climbing-hold';
import { roundHim } from '../fit-view';
import { Ground } from '../ground';
import { shapeLater } from '../in-turns';
import { paint } from '../paint';
import type { Behaviour, Place, PlaceMoment, PlacePlan } from '../place';
import { Puffs } from '../puffs';
import belowMat from '../shaders/below-mat.frag.glsl?raw';
import noise from '../shaders/noise.glsl?raw';
import wallFragment from '../shaders/wall.frag.glsl?raw';
import wallVertex from '../shaders/wall.vert.glsl?raw';
import { mesh, type Spot, vector } from '../solids';

/** The wall is built this many times above itself, so that the holds never run out. */
const STACK = [-1, 0, 1, 2, 3];
/** Heights below are written for a wall that repeats after this many centimetres, and stretched to the real one. */
const DRAWN_FOR = 219;

/** Other people's routes, out to the sides: [x, height, half width, colour]. */
const OTHER_HOLDS: [number, number, number, 'blue' | 'purple' | 'pink'][] = [
  [62, 40, 8, 'blue'],
  [-58, 96, 7, 'purple'],
  [78, 122, 6.5, 'pink'],
  [-74, 8, 8, 'blue'],
  [54, 176, 7, 'purple'],
  [-52, 178, 6, 'blue'],
  [128, 60, 9, 'purple'],
  [-131, 140, 8, 'pink'],
  [142, 196, 7, 'blue'],
  [-150, 60, 7, 'purple'],
  [205, 20, 8, 'pink'],
  [-212, 100, 9, 'blue'],
  [236, 150, 8, 'purple'],
  [-246, 190, 7, 'purple'],
];

/** Big blocks in flat faces: corners, size, how far they stand out, where, turn, and how far the tip is to a side. */
const BLOCKS: {
  corners: number;
  size: number;
  out: number;
  x: number;
  y: number;
  turn: number;
  tip: number[];
}[] = [
  { corners: 4, size: 40, out: 16, x: -148, y: 0.24, turn: 0.5, tip: [6, 8] },
  { corners: 3, size: 44, out: 17, x: 152, y: 0.55, turn: 0.9, tip: [-4, -8] },
  { corners: 5, size: 36, out: 14, x: 226, y: 0.06, turn: 0.2, tip: [4, 10] },
  { corners: 3, size: 42, out: 16, x: -222, y: 0.72, turn: 2.2, tip: [8, -4] },
  { corners: 4, size: 32, out: 14, x: 300, y: 0.72, turn: 0.3, tip: [-6, 6] },
];

export const climbing: PlacePlan = {
  build(place) {
    const wall = place.data.wall!;
    place.behaviour = new ClimbingWall(place, wall);
    place.light([0, 150, wall.z - 60], 300, 0.95);
    place.far.value = 900;
    place.shots = { ready: { yaw: -142, pitch: 1, mustSee: roundHim(238, 0, 24, 58) } };
    place.size = 1300;
    place.hidesStudioFloor = true;
  },
};

class ClimbingWall implements Behaviour {
  private readonly wall = new THREE.Group();
  /** what slides down as he goes up; it jumps back by whole repeats without anyone seeing it */
  private readonly sliding = new THREE.Group();
  /** centimetres after which the wall looks the same again */
  private readonly repeat: number;
  /** his own holds, in the wall's directions */
  private readonly holds: { isHand: boolean; isLeft: boolean; at: Spot }[];
  /** the height of the mat in the room: it sinks away below him */
  private readonly matHeight: Uniform<number> = { value: 0 };
  private readonly mat: THREE.Mesh;
  private readonly chalk: Puffs;
  private readonly lean: { sin: number; cos: number };
  private rounds = 0;
  private lastTime: number | null = null;

  constructor(
    private readonly place: Place,
    private readonly data: WallData,
  ) {
    const angle = radians(data.lean);
    this.lean = { sin: Math.sin(angle), cos: Math.cos(angle) };
    this.repeat = (data.rise * 3) / (data.rounds ?? 1);
    this.wall.position.z = data.z;
    this.wall.rotation.x = -angle;
    this.wall.add(this.sliding, this.makeBoard());
    place.add(this.wall);
    // the holds were saved where his hands and feet are, so they are moved a little under them
    this.holds = data.holds.map(([name, ...at]) => {
      const [x, y, z] = this.ontoWall(at);
      const isHand = name.startsWith('h');
      const under = isHand ? [x, y + 2.9, z - 8] : [x, y - 3.4, z - 1];
      return { isHand, isLeft: name === 'handL', at: under };
    });
    this.addHolds();
    this.addBlocks();
    this.mat = this.makeMat();
    this.chalk = new Puffs(place);
    place.add(this.mat, this.chalk.mesh);
  }

  /** From the room's directions into the wall's. */
  private ontoWall([x, y, z]: Spot): [number, number, number] {
    const { sin, cos } = this.lean;
    const depth = z - this.data.z;
    return [x, y * cos - depth * sin, y * sin + depth * cos];
  }

  private wallPaint(...look: Parameters<typeof paint> extends [unknown, ...infer Rest] ? Rest : never) {
    const material = paint(this.place, ...look);
    patchMaterial(material, 'above the mat', { fragment: belowMat, uniforms: { uFloor: this.matHeight } });
    return material;
  }

  private makeBoard(): THREE.Mesh {
    const material = this.wallPaint('#323c48', 0.8, 0, { envMapIntensity: 0.5 });
    patchMaterial(material, 'climbing wall', {
      vertex: wallVertex,
      fragment: `//! after <common>\n${noise}\n${wallFragment}`,
      uniforms: { uRun: this.place.run, uPanel: { value: this.repeat / 2 } },
    });
    const board = mesh(new THREE.PlaneGeometry(2600, 1500).rotateY(Math.PI), material);
    board.position.y = 460;
    board.receiveShadow = true;
    return board;
  }

  private addHolds(): void {
    const plastic = (colour: string, glow: string, strength: number): THREE.Material =>
      this.wallPaint(colour, 0.62, 0, { emissive: new THREE.Color(glow), emissiveIntensity: strength });
    const own = plastic('#2f9e78', '#1c7a5a', 0.55);
    const others = {
      purple: plastic('#6a4f9c', '#2c1f4a', 0.7),
      blue: plastic('#2f5f9e', '#16304f', 0.7),
      pink: plastic('#96476f', '#43203a', 0.7),
    };
    // a hold that comes again further up is the same shape
    const known = new Map<string, THREE.BufferGeometry>();
    const add = (shape: HoldShape, material: THREE.Material, at: Spot, turn: number): void => {
      const key = JSON.stringify(shape);
      const hold = shapeLater(mesh(new THREE.BufferGeometry(), material), () => {
        const geometry = known.get(key) ?? makeHold(shape);
        known.set(key, geometry);
        return geometry;
      });
      this.fasten(hold, at, turn);
    };
    for (const round of STACK) {
      for (const { isHand, isLeft, at } of this.holds) {
        const shape = {
          seed: (isHand ? 1 : 4.1) + at[0] * 0.13,
          halfWidth: isHand ? 9 : 6.5,
          depth: Math.max(3, -at[2]),
          height: isHand ? 9.5 : 6,
          lip: isHand ? 1.75 : 1.5,
        };
        add(shape, own, [at[0], at[1] + round * this.data.rise, at[2]], isLeft ? 0.06 : -0.05);
      }
    }
    for (const round of STACK) {
      OTHER_HOLDS.forEach(([x, y, halfWidth, colour], i) => {
        const shape = { seed: 7 + i, halfWidth, depth: 8, height: 8.5, lip: 1.75 };
        const height = (y / DRAWN_FOR + round) * this.repeat;
        add(shape, others[colour], [x, height, -7.4], Math.sin(i * 5) * 0.5);
      });
    }
  }

  private addBlocks(): void {
    const wood = (colour: string): THREE.Material =>
      this.wallPaint(colour, 0.7, 0.04, {
        side: THREE.DoubleSide,
        flatShading: true,
        emissive: new THREE.Color('#141b24'),
        emissiveIntensity: 0.7,
      });
    const [light, dark] = [wood('#5c4631'), wood('#493726')];
    for (const round of STACK) {
      BLOCKS.forEach(({ corners, size, out, x, y, turn, tip }, i) => {
        const corner = (n: number): number[] => {
          const angle = (n / corners) * 2 * Math.PI + turn;
          return [Math.sin(angle) * size, Math.cos(angle) * size, 0];
        };
        const position: number[] = [];
        for (let n = 0; n < corners; n++) {
          position.push(...corner(n), ...corner(n + 1), tip[0], tip[1], -out);
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
        geometry.computeVertexNormals();
        const isDark = i === 1 || i === 4;
        this.fasten(mesh(geometry, isDark ? dark : light), [x, (y + round) * this.repeat, 0], 0);
      });
    }
  }

  private fasten(thing: THREE.Mesh, at: Spot, turn: number): void {
    thing.position.copy(vector(at));
    thing.rotation.z = turn;
    thing.castShadow = true;
    thing.receiveShadow = true;
    this.sliding.add(thing);
  }

  private makeMat(): THREE.Mesh {
    const ground = new Ground(this.place, { kind: 'smooth', colour: [0.034, 0.044, 0.06], size: 1600 });
    const { z } = this.data;
    for (let i = -4; i <= 4; i++) {
      ground.line(i * 200 + 100, -1400, i * 200 + 100, z, 1.6, 0.55);
    }
    for (let i = 0; i < 5; i++) {
      ground.line(-1400, z - 6 - i * 200, 1400, z - 6 - i * 200, 1.6, 0.55);
    }
    return ground.build();
  }

  restart(): void {
    this.rounds = 0;
    this.lastTime = null;
  }

  step({ seconds, time }: PlaceMoment): void {
    const { rise } = this.data;
    const { sin, cos } = this.lean;
    const length = this.place.movementLength;
    if (time !== null) {
      this.countRounds(time, length);
      if (seconds > 0) {
        this.puffChalk(time, length);
      }
      this.lastTime = time;
    }
    const climbed = rise * (this.rounds + (this.lastTime ?? 0) / length);
    this.place.run.value = climbed % (this.repeat * 32);
    this.sliding.position.y = -(((climbed % this.repeat) + this.repeat) % this.repeat);
    this.matHeight.value = -climbed * cos;
    this.mat.position.set(0, -climbed * cos, climbed * sin);
    this.mat.visible = climbed * cos < 700;
    // the chalk stays with the wall it came from
    const speed = time === null ? 0 : rise / length;
    this.chalk.step(seconds, [0, -speed * cos, speed * sin], 14);
  }

  /** The recording starts again after each round: then he is one round further up (or down, played backwards). */
  private countRounds(time: number, length: number): void {
    const back = (this.lastTime ?? time) - time;
    if (back > length * 0.6) {
      this.rounds++;
    } else if (back < -length * 0.6) {
      this.rounds--;
    }
  }

  private puffChalk(time: number, length: number): void {
    const last = this.lastTime;
    if (last === null || time <= last) {
      return;
    }
    const { rise, grabs } = this.data;
    for (const [at, hold, laps] of grabs) {
      if (last < at && time >= at) {
        const [x, y, z] = this.holds[hold].at;
        const spot = this.wall.localToWorld(vector([x, y + rise * laps - (rise * time) / length, z - 2]));
        this.chalk.burst(this.place.group.worldToLocal(spot).toArray(), [0, 6, -30], 26, 9);
      }
    }
  }
}
