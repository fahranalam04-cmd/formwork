// The paths along the fibres of every muscle, on his body as it is posed right now. Each path has a few stations, and
// a station is the middle of a few points of the skin.
import { curveWeights } from '../maths/keyframes';
import { clamp01 } from '../maths/numbers';

/** flow.json. (flow.bin has the numbers of the points, in the same order.) */
export interface Flow {
  /** every path has this many stations, and every station is the middle of this many points of the body */
  bins: number;
  per: number;
  /** which paths belong to "biceps+" (his left) and "biceps-" (his right) */
  of: Record<string, number[]>;
}

/** What is asked of the body. */
export interface Skin {
  /** another number whenever he has moved */
  poseNumber: number;
  /** a point and which way the skin faces there: six numbers, used again for the next question */
  pointNow(point: number): ArrayLike<number>;
}

/** A place and a direction. */
const VALUES = 6;

export class Fibres {
  // Ninety-six motes with twelve points each ask for the same stations again and again. So a station is worked out
  // the first time it is asked for, and again only after he has moved.
  private readonly stations: Float32Array;
  private readonly madeFor: Uint32Array;
  private readonly spot = new Float64Array(VALUES);

  constructor(
    readonly flow: Flow,
    private readonly points: Uint32Array,
    private readonly skin: Skin,
  ) {
    const count = points.length / flow.per;
    this.stations = new Float32Array(count * VALUES);
    this.madeFor = new Uint32Array(count);
  }

  /** A path at one place, 0 to 1 along it. The answer is used again for the next question. */
  at(path: number, along: number): Float64Array {
    const { spot, stations } = this;
    const { bins } = this.flow;
    const place = clamp01(along) * (bins - 1);
    const i = Math.min(Math.floor(place), bins - 2);
    const [w0, w1, w2, w3] = curveWeights(place - i);
    const first = path * bins;
    const a = this.station(first + Math.max(i - 1, 0));
    const b = this.station(first + i);
    const c = this.station(first + i + 1);
    const d = this.station(first + Math.min(i + 2, bins - 1));
    for (let k = 0; k < VALUES; k++) {
      spot[k] = stations[a + k] * w0 + stations[b + k] * w1 + stations[c + k] * w2 + stations[d + k] * w3;
    }
    return spot;
  }

  /** Where a station begins in the list, worked out if he has moved since. */
  private station(number: number): number {
    const { stations, madeFor, points, skin } = this;
    const { per } = this.flow;
    const from = number * VALUES;
    if (madeFor[number] !== skin.poseNumber) {
      madeFor[number] = skin.poseNumber;
      stations.fill(0, from, from + VALUES);
      for (let i = 0; i < per; i++) {
        const point = skin.pointNow(points[number * per + i]);
        for (let k = 0; k < VALUES; k++) {
          stations[from + k] += point[k] / per;
        }
      }
    }
    return from;
  }
}
