// The gym: what he lifts, hangs from and stands on. A lift's file lists its equipment; each piece is built here, and
// drawn outward from him like every other place.
import * as THREE from 'three';
import type { MuscleId } from '../data/muscles';
import type { GearData, LiftView, MovementData } from '../data/types';
import { HALF_HALL, HALF_LANE } from '../hall/hall';
import { ease } from '../maths/numbers';
import type { MustSee } from '../places/fit-view';
import { Ground, SECOND_COLOUR } from '../places/ground';
import type { Behaviour, Place, PlaceMoment, PlacePlan } from '../places/place';
import { putWhereSaved } from '../places/worn';
import type { Uniform } from '../scene/room';
import { buildEquipment } from './builders';
import type { Equipment } from './equipment';
import { GymPaints } from './gym-paints';

/** A phone that shows his shins looks at nothing above this height. */
const LOWER_HALF = 112;

export const gym: PlacePlan = {
  build(place) {
    const { see, gear } = place.data as MovementData & { see: LiftView; gear: GearData[] };
    place.walls = { value: new THREE.Vector2(...(see.walk ? [HALF_LANE, 1e4] : [HALF_HALL, HALF_HALL])) };
    const floor = layFloor(place, see.walk !== undefined, gear);
    place.add(floor);
    place.behaviour = new Lifting(place, gear, see, floor);
    place.behaviour.step({ seconds: 0, time: null, moment: 0 });
    place.light([0, 95, 0], 190, 1.1);
    place.far.value = see.walk ? 1100 : 780;
    place.size = 620;
    chooseViews(place, see);
  },
};

function layFloor(place: Place, isWalking: boolean, gear: GearData[]): THREE.Mesh {
  const size = isWalking ? 5000 : 1100;
  const isHeavy = gear.some(({ kind }) => kind === 'barbell');
  const wood: [number, number, number] = [0.08, 0.066, 0.053];
  const lane: [number, number, number] = [0.026, 0.034, 0.044];
  const mat: [number, number, number] = [0.022, 0.044, 0.072];
  const ground = new Ground(place, {
    kind: 'gym',
    colour: [0.034, 0.038, 0.045],
    secondColour: isHeavy ? wood : isWalking ? lane : mat,
    size,
  });
  if (isHeavy) {
    ground
      .rect(-61, -92, 61, 92, SECOND_COLOUR)
      .line(-61, -92, -61, 92, 1.6, 1.9)
      .line(61, -92, 61, 92, 1.6, 1.9);
  }
  if (place.data.mat) {
    ground.rect(...place.data.mat, SECOND_COLOUR);
  }
  if (isWalking) {
    // a lane with a mark every metre, so that it can be seen going by
    ground.rect(-76, -size, 76, size, SECOND_COLOUR);
    ground.line(-76, -size, -76, size, 2, 1.9).line(76, -size, 76, size, 2, 1.9);
    for (let z = -size; z <= size; z += 100) {
      const isFifth = z % 500 === 0;
      ground.line(-76, z, 76, z, isFifth ? 2.4 : 1, isFifth ? 1.9 : 1.75);
    }
  }
  return ground.build();
}

/** Opened from a muscle, the camera stands where that muscle can be seen. */
function chooseViews(place: Place, see: LiftView): void {
  const [x0, x1, y0, y1, z0, z1] = see.box;
  const corners = (top: number): MustSee[] =>
    [x0, x1].flatMap(x => [y0, top].flatMap(y => [z0, z1].map((z): MustSee => [x, y, z])));
  const mustSee = see.fit?.ready ?? corners(y1);
  place.shots = { ready: { yaw: see.yaw, pitch: see.pitch, mustSee }, of: {} };
  for (const [muscle, side] of Object.entries(see.of ?? {})) {
    const [yaw, pitch = see.pitch] = [side].flat();
    place.shots.of![muscle as MuscleId] = { yaw, pitch, mustSee: see.fit?.[muscle] ?? mustSee };
  }
  place.lowerHalf = see.fit ? mustSee.filter(([, y]) => y < LOWER_HALF) : corners(Math.min(y1, LOWER_HALF));
}

/** Something that moves with him, from a moment on. */
interface Moving extends Equipment {
  gear: GearData;
  from: number;
}

class Lifting implements Behaviour {
  private readonly moving: Moving[] = [];
  /** a bar in the air forms as his hands close on it; one on the floor is there before him */
  private readonly inHand: THREE.Object3D[] = [];
  private readonly inHandReach: Uniform<number> = { value: 0 };
  private strides = 0;
  private lastPart: number | null = null;

  constructor(
    private readonly place: Place,
    gear: GearData[],
    private readonly see: LiftView,
    private readonly floor: THREE.Mesh,
  ) {
    const { data } = place;
    const paints = new GymPaints(place);
    let inHandPaints: GymPaints | null = null;
    for (const piece of gear) {
      const isInHand = this.formsInHand(piece);
      if (isInHand) {
        inHandPaints ??= new GymPaints({ reach: this.inHandReach, clear: place.clear });
      }
      const built = buildEquipment(piece, isInHand ? inHandPaints! : paints, data);
      if (!built) {
        continue;
      }
      if (isInHand) {
        this.inHand.push(built.group);
      }
      place.add(built.group);
      if (piece.path) {
        // dumbbells are in his hands from the start; a bar or a handle waits where he will take it
        const from = piece.wait ?? piece.from ?? (piece.kind === 'dumbbell' ? 0 : data.ready);
        this.moving.push({ ...built, gear: piece, from });
      }
    }
  }

  private formsInHand({ kind, from, path }: GearData): boolean {
    const { ready } = this.place.data;
    const isThereBefore = from !== undefined && from < ready;
    return kind === 'barbell' && !isThereBefore && path![from ?? ready][1] > 26;
  }

  step({ moment }: PlaceMoment): void {
    if (this.see.walk) {
      this.passLane(moment, this.see.walk);
    }
    if (this.inHand.length) {
      const formed = ease((moment / this.place.data.ready - 0.84) / 0.15);
      this.inHandReach.value = formed * 420;
      this.inHand.forEach(thing => (thing.visible = formed > 0));
    }
    for (const { group, follow, gear, from } of this.moving) {
      const at = Math.max(moment, from);
      if (follow) {
        follow(at);
      } else {
        putWhereSaved(group, gear.path!, at);
      }
    }
  }

  /** The lane goes by exactly as far as his standing foot has moved back, whatever the clock does. */
  private passLane(moment: number, stride: number): void {
    const part = Math.max(0, moment - this.place.data.ready) / this.see.keys!;
    if (this.lastPart !== null && Math.abs(part - this.lastPart) > 0.5) {
      this.strides += part < this.lastPart ? 1 : -1;
    }
    this.lastPart = part;
    const gone = ((((this.strides + part) * stride) % 4000) + 4000) % 4000;
    this.floor.position.z = -gone;
    this.place.middle.value.set(0, gone);
  }
}
