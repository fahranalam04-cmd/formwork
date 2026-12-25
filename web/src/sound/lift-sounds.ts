// What a lift sounds like. The way up to him, his hands and the moments all come from the lift itself (the cues in its
// file); here is how each of them is played.
import type { SoundRequest } from './sound-player';

/** How heavy a lift is, 0 to 1. The lighter it is, the quieter, higher and shorter it lands. */
const WEIGHTS: Record<string, number> = {
  deadlift: 1,
  'back-squat': 1,
  'romanian-deadlift': 0.8,
  'barbell-row': 0.65,
  'hip-thrust': 0.5,
  'overhead-press': 0.4,
  'barbell-curl': 0.15,
  'farmer-carry': 1,
  'suitcase-carry': 0.9,
  shrug: 0.85,
  'dumbbell-row': 0.75,
  'dumbbell-bench-press': 0.6,
  'incline-dumbbell-press': 0.55,
  'hammer-curl': 0.45,
  'dumbbell-curl': 0.4,
  'lateral-raise': 0.25,
  'front-raise': 0.15,
  'reverse-fly': 0.15,
  'wrist-curl': 0.05,
  'reverse-wrist-curl': 0,
  'seated-cable-row': 1,
  'machine-shoulder-press': 0.85,
  'leg-extension': 0.8,
  'seated-leg-curl': 0.75,
  'adduction-machine': 0.7,
  'cable-woodchop': 0.6,
  'straight-arm-pulldown': 0.5,
  'cable-fly': 0.45,
  'face-pull': 0.35,
  'overhead-cable-extension': 0.35,
  'pallof-press': 0.3,
  'single-arm-pushdown': 0.2,
  'cable-lateral-raise': 0,
  'seated-calf-raise': 0.9,
};
export const weightOf = (lift: string): number => WEIGHTS[lift] ?? 1;

/** Something touches something: which sound, and how much of it goes into the room. */
const TOUCHES: Record<string, { name: string; send: number }> = {
  plates: { name: 'plates', send: -14 },
  bar: { name: 'bar', send: -16 },
  bell: { name: 'bell', send: -17 },
  rig: { name: 'rig', send: -15 },
  step: { name: 'tread', send: -18 },
  jump: { name: 'jump', send: -15 },
  mat: { name: 'mat', send: -20 },
  seat: { name: 'seat', send: -18 },
  lever: { name: 'lever', send: -17 },
  band: { name: 'band', send: -20 },
  wall: { name: 'wall', send: -16 },
  still: { name: 'still', send: -15 },
};
/** These sound different when the weight is lighter. */
const HAS_WEIGHT = new Set(['bar', 'bell', 'lever']);

export interface Touch {
  /** what touches: a key of the list above */
  what: string;
  lift: string;
  /** how many times he has done it already: each one is a little quieter */
  reps: number;
  /** how strong, 0 to 1 */
  level: number;
  /** he is putting everything back */
  isLeaving: boolean;
  /** where on the page, 0 left to 1 right */
  x: number;
}

export const isTouch = (what: string): boolean => what in TOUCHES;
export const nameOfTouch = (what: string): string => TOUCHES[what].name;

export function playTouch({ what, lift, reps, level, isLeaving, x }: Touch): SoundRequest {
  const lightness = HAS_WEIGHT.has(what) ? 1 - weightOf(lift) : 0;
  const isCarrying = what === 'step' && lift.endsWith('-carry');
  const quieter = isLeaving ? 0 : Math.min(8, reps * (isCarrying ? 0.5 : 2));
  let rate = 1;
  if (isCarrying) {
    rate = 0.9;
  } else if (lift === 'pogo-hop' && what === 'jump') {
    rate = 1.12;
  } else if (lift === 'heel-walk') {
    rate = 1.1;
  }
  return {
    gain: 20 * Math.log10(Math.min(1, level)) - quieter - 7 * lightness + (isCarrying ? 2 : 0),
    rate: (1 + 0.24 * lightness) * rate,
    pan: (x - 0.5) * 0.5,
    send: TOUCHES[what].send,
  };
}
