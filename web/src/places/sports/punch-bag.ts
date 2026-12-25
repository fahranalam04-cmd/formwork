import * as THREE from 'three';
import type { MovementData } from '../../data/types';
import { readCurve } from '../../maths/keyframes';
import { clamp } from '../../maths/numbers';
import type { Place, PlaceMoment } from '../place';
import { Puffs } from '../puffs';
import { bar, copies, mesh } from '../solids';

/** The beam it hangs from, the middle of the bag, and its radius. */
export const BEAM = 330;
const RADIUS = 18;
const LENGTH = BEAM - 128;
/** The part of its height that can be hit. */
const LOWEST = 60;
const HIGHEST = 192;

export interface BagLook {
  leather: THREE.Material;
  band: THREE.Material;
  steel: THREE.Material;
}
export interface BagWeight {
  /** how strongly it swings back, and how soon it calms down */
  pull: number;
  calm: number;
  /** how much of the speed of a hit it takes on */
  push: number;
  /** how much dust comes off it */
  dust: number;
}

type Touching = NonNullable<MovementData['touch']>[string];

/** A punch bag on a chain: it gives way to whatever touches it, and swings back. */
export class PunchBag {
  /** which hand or foot is on it now */
  readonly isTouchedBy: Record<string, boolean> = {};
  private readonly group: THREE.Group;
  private readonly dust: Puffs;
  /** how far its middle is out of place, and how fast it moves */
  private readonly offset = new THREE.Vector2();
  private readonly velocity = new THREE.Vector2();
  private readonly lastSpot: Record<string, number[]> = {};
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly chain = new THREE.Vector3();

  constructor(
    private readonly place: Place,
    look: BagLook,
    private readonly weight: BagWeight,
  ) {
    const [x, z] = place.data.bag!;
    this.group = buildBag(look);
    this.group.position.set(x, BEAM, z);
    this.dust = new Puffs(place, 70, [0.62, 0.7, 0.8]);
    place.add(this.group, this.dust.mesh);
  }

  step({ seconds, time, moment }: PlaceMoment): void {
    const { offset, velocity, weight } = this;
    const h = Math.min(seconds, 0.05);
    if (h > 0) {
      // a heavy bag, held below: it is back before the next punch or kick lands
      velocity.x += (-weight.pull * offset.x - weight.calm * velocity.x) * h;
      velocity.y += (-weight.pull * offset.y - weight.calm * velocity.y) * h;
      offset.addScaledVector(velocity, h);
    }
    for (const [limb, touching] of Object.entries(this.place.data.touch ?? {})) {
      const spot = readCurve(touching.at, moment);
      const isInReach = time !== null && spot[1] >= LOWEST && spot[1] <= HIGHEST;
      this.isTouchedBy[limb] = isInReach && this.pushAway(limb, touching, spot, h);
      this.lastSpot[limb] = spot;
    }
    this.chain.set(offset.x, -LENGTH, offset.y).normalize().negate();
    this.group.quaternion.setFromUnitVectors(this.up, this.chain);
    this.dust.step(seconds, [0, 0, 0], 40, 0.8);
  }

  /** Moves the bag out of the way of a hand or foot. False when they do not touch. */
  private pushAway(limb: string, { r: size }: Touching, spot: number[], seconds: number): boolean {
    const [x, z] = this.place.data.bag!;
    const { offset, velocity, weight } = this;
    const down = (BEAM - spot[1]) / LENGTH; // the lower on the bag, the further it has swung there
    const dx = x + offset.x * down - spot[0];
    const dz = z + offset.y * down - spot[2];
    const distance = Math.hypot(dx, dz) || 1;
    const deep = RADIUS + size - distance;
    if (deep <= 0) {
      return false;
    }
    const [nx, nz] = [dx / distance, dz / distance];
    offset.x += (nx * deep) / down;
    offset.y += (nz * deep) / down;
    const last = this.lastSpot[limb];
    if (!this.isTouchedBy[limb] && last && seconds > 0) {
      const speed = clamp(((spot[0] - last[0]) * nx + (spot[2] - last[2]) * nz) / seconds, 0, 700);
      velocity.x += nx * speed * weight.push;
      velocity.y += nz * speed * weight.push;
      const from = [spot[0] + nx * size, spot[1], spot[2] + nz * size];
      this.dust.burst(from, [-nx * 40, 12, -nz * 40], weight.dust, 16, 0.5);
    }
    return true;
  }
}

/** Built hanging down from (0, 0, 0). */
function buildBag({ leather, band, steel }: BagLook): THREE.Group {
  const bag = new THREE.Group();
  const drum = (r0: number, r1: number, from: number, to: number, material: THREE.Material): void => {
    const piece = mesh(new THREE.CylinderGeometry(r1, r0, to - from, 16, 1), material);
    piece.position.y = (from + to) / 2 - BEAM;
    piece.castShadow = true;
    piece.receiveShadow = true;
    bag.add(piece);
  };
  drum(RADIUS * 0.93, RADIUS, 62, 66, leather);
  for (let i = 0; i < 4; i++) {
    drum(RADIUS, RADIUS, 66 + i * 30, 96 + i * 30, leather);
  }
  drum(RADIUS, RADIUS * 0.93, 186, 190, leather);
  for (const y of [70, 125, 180]) {
    drum(RADIUS + 0.35, RADIUS + 0.35, y - 2.4, y + 2.4, band);
  }
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * 2 * Math.PI + 0.5;
    const rim = [Math.sin(angle) * RADIUS * 0.8, 189 - BEAM, Math.cos(angle) * RADIUS * 0.8];
    bag.add(bar(rim, [0, 226 - BEAM, 0], 0.7, steel, 6));
  }
  // the chain: every other link is turned
  const links = Array.from({ length: Math.floor((BEAM - 228) / 3.4) }, (_, i) =>
    new THREE.Matrix4().compose(
      new THREE.Vector3(0, 228 + i * 3.4 - BEAM, 0),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, i % 2 ? Math.PI / 2 : 0, 0)),
      new THREE.Vector3(0.8, 1.15, 0.8),
    ),
  );
  bag.add(copies(new THREE.TorusGeometry(2.1, 0.5, 6, 14), steel, links));
  return bag;
}
