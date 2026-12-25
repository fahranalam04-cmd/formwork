// The pool: he swims on the spot, and the water, the ropes and the tiles go past him.
import * as THREE from 'three';
import { readCurve } from '../../maths/keyframes';
import { clamp01, smoothest } from '../../maths/numbers';
import type { Uniform } from '../../scene/room';
import { Ground } from '../ground';
import { MovingGround } from '../moving-ground';
import { paint } from '../paint';
import type { Behaviour, Place, PlaceMoment, PlacePlan } from '../place';
import { Puffs } from '../puffs';
import noise from '../shaders/noise.glsl?raw';
import reveal from '../shaders/reveal.glsl?raw';
import waterFragment from '../shaders/water.frag.glsl?raw';
import worldVertex from '../shaders/world.vert.glsl?raw';
import { mesh } from '../solids';
import { Spray } from '../spray';

/** The height of the water, the width of a lane, and the centimetres after which the pool looks the same again. */
const WATER = 99;
const LANE = 142;
const EVERY = 200;

export const swimming: PlacePlan = {
  build(place) {
    const passing = (place.movingGround = new MovingGround(EVERY, place.run, place.data.speed));
    passing.group.add(layTiles(place), ...hangRopes(place));
    place.add(passing.group);
    place.behaviour = new Swimming(place);
    place.light([0, WATER, 30], 420, 0.95);
    place.far.value = 1500;
    place.shots = {
      ready: {
        yaw: -54,
        pitch: 21,
        mustSee: [
          [0, WATER + 34, 128],
          [0, WATER - 24, 128],
          [40, WATER + 20, 60],
          [-60, WATER, 40],
          [0, WATER + 10, -128],
          [30, WATER - 10, -120],
        ],
      },
    };
    place.size = 2700;
    place.hidesStudioFloor = true;
  },
};

function layTiles(place: Place): THREE.Mesh {
  const floor = new Ground(place, { kind: 'smooth', colour: [0.04, 0.072, 0.098], size: 2600 });
  for (const lane of [-2, 0, 2]) {
    floor.line(lane * LANE, -2600, lane * LANE, 2600, 24, 0.55);
  }
  for (let i = -13; i <= 13; i++) {
    floor.line(-1300, i * EVERY, 1300, i * EVERY, 1.4, 0.34);
  }
  for (let i = -11; i <= 11; i += 2) {
    floor.line(i * LANE, -2600, i * LANE, 2600, 1.4, 0.34);
  }
  return floor.build();
}

/** The ropes between the lanes: floats on a line, five light ones and five dark ones in turn. */
function hangRopes(place: Place): THREE.InstancedMesh[] {
  const float = new THREE.CylinderGeometry(5.4, 5.4, 7.6, 12).rotateX(Math.PI / 2);
  const tones = [paint(place, '#8796a6', 0.6, 0), paint(place, '#2b4663', 0.6, 0)];
  const count = 5200 / 10;
  const ropes: THREE.InstancedMesh[] = [];
  for (const lane of [-3, -1, 1, 3]) {
    tones.forEach((material, tone) => {
      const at = Array.from({ length: count }, (_, i) => i)
        .filter(i => Math.floor(i / 5) % 2 === tone)
        .map(i => new THREE.Matrix4().makeTranslation(lane * LANE, WATER - 0.5, i * 10 - 2600));
      const rope = new THREE.InstancedMesh(float, material, at.length);
      at.forEach((place, i) => rope.setMatrixAt(i, place));
      rope.frustumCulled = false;
      ropes.push(rope);
    });
  }
  return ropes;
}

/** What his hands and feet do to the water. */
class Swimming implements Behaviour {
  /** where each hand and foot went in last: x, z, seconds ago, how strong. Hands first, as in the shader. */
  private readonly splashes = Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 9, 0));
  private readonly swims: Uniform<number> = { value: 0 };
  private readonly foam: Puffs;
  private readonly spray = new Spray(900, WATER - 1);
  private readonly lastSpot: Record<string, number[]> = {};

  constructor(private readonly place: Place) {
    this.foam = new Puffs(place, 160, [0.74, 0.86, 0.98]);
    place.add(this.makeWater(), this.foam.mesh, this.spray.mesh);
  }

  private makeWater(): THREE.Mesh {
    const { place } = this;
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uReach: place.reach,
        uFar: place.far,
        uRun: place.run,
        uTime: place.time,
        uSplash: { value: this.splashes },
        uSwims: this.swims,
      },
      vertexShader: worldVertex,
      fragmentShader: `${reveal}\n${noise}\n${waterFragment}`,
    });
    const water = mesh(new THREE.PlaneGeometry(5200, 5200).rotateX(-Math.PI / 2), material);
    water.position.y = WATER;
    water.renderOrder = 3;
    return water;
  }

  step({ seconds, moment }: PlaceMoment): void {
    const { place } = this;
    this.swims.value = clamp01((place.shown - 0.35) / 0.6);
    const pace = smoothest(place.movingGround?.pace ?? 0);
    const drift = seconds > 0 ? -(place.data.speed ?? 0) * pace : 0;
    for (const splash of this.splashes) {
      splash.z += seconds;
      splash.y += drift * seconds;
      splash.w *= Math.exp(-seconds * 0.5);
    }
    if (seconds > 0) {
      Object.entries(place.data.touch ?? {}).forEach(([limb, { at }], i) => {
        const spot = readCurve(at, moment);
        const last = this.lastSpot[limb];
        this.lastSpot[limb] = spot;
        if (last) {
          this.moveLimb(i, limb.startsWith('h'), last, spot, seconds);
        }
      });
    }
    this.foam.step(seconds, [0, 0, drift * 0.55], 150, 0.5);
    this.spray.step(seconds, drift * 0.5);
  }

  private moveLimb(i: number, isHand: boolean, last: number[], spot: number[], seconds: number): void {
    const [x, y, z] = spot;
    const speed = (y - last[1]) / seconds;
    const goesIn = last[1] > WATER + 1 && y <= WATER + 1 && speed < -20;
    // a hand only splashes going in ahead of him, not skimming past his ribs
    if (goesIn && (!isHand || z > 45)) {
      this.splashes[i].set(x, z, 0, isHand ? 1 : 0.8);
      if (isHand) {
        const crown = { out: 74, rise: 235, push: [0, 55] as [number, number], width: 7, size: 0.95 };
        this.spray.throw([x, WATER, z], 120, { ...crown, spread: 0.07 });
        const spill = { out: 34, rise: 150, push: [0, 120] as [number, number], width: 6, size: 0.6 };
        this.spray.throw([x, WATER, z + 6], 60, { ...spill, spread: 0.1 });
      } else {
        const kick = { out: 66, rise: 270, push: [0, -70] as [number, number], width: 9, size: 1 };
        this.spray.throw([x, WATER, z], 130, { ...kick, spread: 0.1 });
      }
    } else if (isHand && y > WATER + 1 && y < WATER + 40 && Math.random() < seconds * 46) {
      // drops running off the hand he takes forward
      const drip = { out: 8, rise: 0, push: [0, 20] as [number, number], width: 3, size: 0.55, spread: 0 };
      this.spray.throw([x, y - 3, z], 1, drip);
    } else if (!isHand && Math.abs(y - WATER) < 9 && Math.random() < seconds * 60) {
      // the water the feet keep white
      const churn = { out: 38, rise: 130, push: [0, -60] as [number, number], width: 7, size: 0.6 };
      this.spray.throw([x, WATER, z], 6, { ...churn, spread: 0.03 });
    }
  }
}
