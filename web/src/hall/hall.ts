// The training hall every lift happens in: concrete walls cast in panels, washed by one line of light, with real
// equipment along them. There is one room for all lifts. It is drawn outward from him like every other place, and the
// walls between him and the camera are left out.
import * as THREE from 'three';
import type { MovementData } from '../data/types';
import { clamp01, smoothest } from '../maths/numbers';
import { Ground } from '../places/ground';
import { inTurns, shapeLater } from '../places/in-turns';
import noise from '../places/shaders/noise.glsl?raw';
import reveal from '../places/shaders/reveal.glsl?raw';
import type { Uniform } from '../scene/room';
import type { Studio } from '../scene/studio';
import equipmentFragment from './shaders/equipment.frag.glsl?raw';
import equipmentVertex from './shaders/equipment.vert.glsl?raw';
import lightOnWall from './shaders/light-on-wall.glsl?raw';
import wallFragment from './shaders/wall.frag.glsl?raw';
import wallVertex from './shaders/wall.vert.glsl?raw';
import { buildWallEquipment, type WallName, WALLS } from './wall-equipment';

/** From the middle to each wall. When he walks, the long walls stand closer. */
export const HALF_HALL = 480;
export const HALF_LANE = 330;
const HEIGHT = 500;
/** The equipment along a long wall repeats after this much. */
const REPEATS = 960;
/** Seconds for the hall to arrive, and to go. */
const ARRIVES = 2.1;
const GOES = 0.85;
const QUARTER = Math.PI / 2;

interface Wall {
  group: THREE.Group;
  /** three times the same, for a wall that goes by */
  equipment: THREE.Mesh[];
  /** how far the wall has gone by */
  run: Uniform<number>;
  /** which way it goes by when he walks: 1 or -1, and 0 for an end wall */
  along: number;
}

export interface HallMoment {
  isOn: boolean;
  /** the lift he does, or nothing for the pulldown, which has no floor of its own */
  lift: MovementData | null;
  /** where it is seen from, in degrees */
  yaw: number;
  isStill: boolean;
  /** how far in front of the middle he is */
  z: number;
  /** how far he has walked */
  walked: number;
}

/** Which wall he has behind him: the equipment that belongs to the lift. */
function wallFor(lift: MovementData | null): WallName {
  const kinds = new Set(lift?.gear?.map(({ kind }) => kind));
  const has = (...some: string[]): boolean => some.some(kind => kinds.has(kind));
  if (!lift || has('cable', 'machine', 'pull', 'lever')) {
    return 'towers';
  }
  if (has('barbell')) {
    return 'rig';
  }
  return has('frame', 'dumbbell', 'bench') ? 'dumbbells' : 'bars';
}

export class Hall {
  readonly group = new THREE.Group();
  /** how much of it is there, 0 to 1 */
  shown = 0;
  private readonly room = new THREE.Group();
  /** none until it has been built */
  private walls: Wall[] = [];
  private building: Promise<void> | null = null;
  private readonly floor: THREE.Mesh;
  private readonly reach: Uniform<number> = { value: 0 };
  /** how far to the sides the walls are lit */
  private readonly wide: Uniform<number> = { value: 640 };
  private isWalk = false;
  /** he is at the pulldown: the hall brings its own floor */
  private isAlone = false;

  constructor(private readonly studio: Studio) {
    this.group.visible = false;
    this.group.add(this.room);
    const floor = new Ground(
      {
        reach: this.reach,
        far: { value: 780 },
        middle: { value: new THREE.Vector2() },
        run: { value: 0 },
        landing: { value: new THREE.Vector4() },
      },
      { kind: 'gym', colour: [0.034, 0.038, 0.045], size: 1100 },
    );
    this.floor = floor.build();
    this.group.add(this.floor);
    studio.notInMirror.push(this.group);
  }

  /** Builds the walls the first time a lift asks for them, a little at a time. The front page does without. */
  build(): Promise<void> {
    this.building ??= (async () => {
      this.walls = await inTurns(() => this.buildWalls());
      await this.studio.prepare(this.group);
    })();
    return this.building;
  }

  private buildWalls(): Wall[] {
    const shared = { uReach: this.reach, power: { value: 1.3 }, wide: this.wide };
    const defines = { LINE_HEIGHT: '354.', WALL_TOP: `${HEIGHT}.` };
    const equipmentMaterial = new THREE.ShaderMaterial({
      defines,
      uniforms: shared,
      vertexShader: equipmentVertex,
      fragmentShader: reveal + lightOnWall + equipmentFragment,
    });
    return WALLS.map(({ colour, build }, i) => {
      const run = { value: 0 };
      const concrete = new THREE.ShaderMaterial({
        defines,
        uniforms: { ...shared, uRun: run, lowColour: { value: new THREE.Vector3(...colour) } },
        vertexShader: wallVertex,
        fragmentShader: reveal + noise + lightOnWall + wallFragment,
      });
      const sheet = new THREE.PlaneGeometry(HALF_HALL * 6, HEIGHT).translate(0, HEIGHT / 2, 0);
      const flat = new THREE.Mesh(sheet, concrete);
      const equipment = [0, 1, 2].map(() => new THREE.Mesh(undefined, equipmentMaterial));
      shapeLater(equipment[0], () => {
        const geometry = buildWallEquipment(build);
        equipment[1].geometry = equipment[2].geometry = geometry;
        return geometry;
      });
      const group = new THREE.Group();
      for (const part of [flat, ...equipment]) {
        part.frustumCulled = false;
        group.add(part);
      }
      equipment[1].visible = equipment[2].visible = false;
      group.rotation.y = i * QUARTER;
      this.room.add(group);
      return { group, equipment, run, along: 0 };
    });
  }

  step(seconds: number, now: HallMoment): void {
    const { isOn, lift, isStill, walked } = now;
    if (isOn && this.shown < 0.03) {
      this.arrange(lift, now.yaw);
    }
    const change = Math.max(0, seconds) * (isOn ? 1 / ARRIVES : -1 / GOES);
    this.shown = isStill ? Number(isOn) : clamp01(this.shown + change);
    this.group.visible = this.shown > 0;
    if (!this.group.visible) {
      return;
    }
    const grown = smoothest(this.shown);
    this.reach.value = (this.isWalk ? 2400 : 990) * grown ** (isOn ? 1.7 : 2.2);
    if (this.isAlone) {
      this.studio.floor.material.uniforms.rings.value = 1 - smoothest(this.shown / 0.45);
    }
    this.group.position.z = this.isAlone ? now.z : 0;
    this.walls.forEach(wall => this.showWall(wall, walked));
  }

  /** While nothing of the hall can be seen: turns the right wall behind him, and puts all four in their places. */
  private arrange(lift: MovementData | null, yaw: number): void {
    const behind = Math.round(yaw / 90);
    const wanted = WALLS.findIndex(({ name }) => name === wallFor(lift));
    this.room.rotation.y = (behind - wanted) * QUARTER;
    this.isWalk = !!lift?.see?.walk;
    this.isAlone = !lift;
    this.floor.visible = !lift;
    this.wide.value = this.isWalk ? 1300 : 640;
    const distance = this.isWalk ? HALF_LANE : HALF_HALL;
    this.walls.forEach((wall, i) => {
      wall.along = Math.round(-Math.sin(this.room.rotation.y + i * QUARTER));
      wall.group.position.set(-Math.sin(i * QUARTER) * distance, 0, -Math.cos(i * QUARTER) * distance);
      if (!this.isWalk) {
        wall.run.value = 0;
        wall.equipment.forEach((part, copy) => {
          part.visible = copy === 0;
          part.position.x = 0;
        });
      }
    });
    this.group.updateMatrixWorld(true);
  }

  private showWall({ group, equipment, run, along }: Wall, walked: number): void {
    if (this.isWalk) {
      if (!along) {
        group.visible = false; // a walk has no end wall
        return;
      }
      // the long walls go by with the floor
      run.value = walked * along;
      const gone = (((-walked * along) % REPEATS) + REPEATS * 1.5) % REPEATS;
      equipment.forEach((part, copy) => {
        part.visible = true;
        part.position.x = gone - REPEATS / 2 + (copy - 1) * REPEATS;
      });
    }
    // only walls that have the camera well in front of them
    const at = group.getWorldPosition(new THREE.Vector3());
    const facing = new THREE.Vector3(0, 0, 1).transformDirection(group.matrixWorld);
    const { position } = this.studio.camera;
    group.visible = (position.x - at.x) * facing.x + (position.z - at.z) * facing.z > 30;
  }
}
