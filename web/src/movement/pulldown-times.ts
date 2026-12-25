// The lat pulldown is the one lift with a machine that he sits down into. It was the first one, and it is played in
// its own way: two rows of saved poses (sitting down, and pulling) instead of one movement.
import type { View } from '../camera/view';
import type { Keyframe } from '../maths/keyframes';
import { smoothest } from '../maths/numbers';

export const PULLDOWN = 'lat-pulldown';

/** How far behind his feet the seat stands, so he can sit back without stepping. */
export const SEAT = -37;

/** Seconds to sit down into it, and to stand back up. */
export const INTO_PULLDOWN = 3;
export const OUT_OF_PULLDOWN = 2.2;

/** Seconds for each part of one pull. */
export const PULL = { down: 1.25, hold: 0.4, back: 2.1, rest: 0.75 };

export const PULLDOWN_VIEWS: Record<'wide' | 'phone', View> = {
  wide: { at: [0, 138, -4], yaw: 191, pitch: 5, h: 168 },
  phone: { at: [0, 135, -4], yaw: 191, pitch: 5, h: 296 },
};

const TENTHS = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
const pose = (number: number): string => `pulldown_keys#${number}`;

/** From standing to seated, and from arms long to bar down: eleven poses each. */
export const SITTING: Keyframe[] = TENTHS.map((at, i) => [at, pose(i)]);
export const PULLING: Keyframe[] = TENTHS.map((at, i) => [at, pose(11 + i)]);
/** The ones that have their shading saved. */
export const SITTING_SHADES = [0, 3, 6, 10].map(i => SITTING[i]);
export const PULLING_SHADES = [0, 2, 4, 6, 8, 10].map(i => PULLING[i]);

export const PULLDOWN_POSES = [...SITTING, ...PULLING].map(([, name]) => name);

/** His hands on the bar for each tenth of the pull (data/figure/poses.json has them as "pulldown_0.3"). */
export const GRIP_NAMES = TENTHS.map(tenth => `pulldown_${tenth}`);

/** One pull with the rest after it, in seconds. */
export const PULL_ROUND = PULL.down + PULL.hold + PULL.back + PULL.rest;
const MOVING = PULL_ROUND - PULL.rest;

export type PullPhase = 'pull' | 'hold' | 'return' | 'down';

export interface PullMoment {
  phase: PullPhase;
  /** how far down the bar is, 0 to 1 */
  pull: number;
  /** how far along the strip under the words, 0 to 1 (the rest is not on it) */
  along: number;
}

/** Where the bar is, so many seconds into a round. */
export function pullAt(time: number): PullMoment {
  const along = Math.min(1, time / MOVING);
  if (time < PULL.down) {
    return { phase: 'pull', pull: smoothest(time / PULL.down), along };
  }
  const held = time - PULL.down;
  if (held < PULL.hold) {
    return { phase: 'hold', pull: 1, along };
  }
  const pull = 1 - smoothest((held - PULL.hold) / PULL.back);
  return { phase: time < MOVING - 0.02 ? 'return' : 'down', pull, along };
}

/** The clock time in the same round that belongs to a place on the strip. */
export function timeOnStrip(place: number, clock: number): number {
  const rounds = Math.max(0, Math.floor(clock / PULL_ROUND));
  return place * MOVING + rounds * PULL_ROUND;
}
