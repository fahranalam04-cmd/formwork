// The sounds of the page itself (data/sound.bin), and small corrections to how they are played.
import type { PartId } from '../data/muscles';
import { clamp } from '../maths/numbers';
import { SCORES } from './sport-scores';

/** Sounds there are several takes of ("tick_1", "tick_2", ...), so the same one is never heard twice running. */
const PAGE_TAKES: Record<string, number> = {
  lock_s: 4,
  lock_m: 4,
  lock_l: 4,
  foot: 2,
  chip: 5,
  fly: 4,
  tick: 6,
  glide: 3,
  down: 3,
  pull: 3,
  return: 3,
};
const LIFT_TAKES: Record<string, number> = {
  plates: 3,
  bar: 3,
  bell: 3,
  rig: 3,
  tread: 4,
  jump: 3,
  mat: 4,
  seat: 3,
  lever: 3,
  band: 2,
  wall: 2,
  still: 3,
};
const SINGLE = [
  'head',
  'wave',
  'rise',
  'breath',
  'enter',
  'choose',
  'back',
  'arrive',
  'depart',
  'grip',
  'switch',
  'bed', // a quiet tone under everything
  'room', // the echo of the room, for the mixing desk
];

/** How many takes there are of a sound. The ones of a sport are called "boxing/jab". */
export const TAKES: Record<string, number> = { ...PAGE_TAKES, ...LIFT_TAKES };
for (const [sport, { takes }] of Object.entries(SCORES)) {
  for (const [name, count] of Object.entries(takes)) {
    TAKES[`${sport}/${name}`] = count;
  }
}

export const allTakes = (takes: Record<string, number>): string[] =>
  Object.entries(takes).flatMap(([name, count]) =>
    Array.from({ length: count }, (_, i) => `${name}_${i + 1}`),
  );

/** Everything in sound.bin. */
export const PAGE_SOUNDS = [...SINGLE, ...allTakes(PAGE_TAKES), ...allTakes(LIFT_TAKES)];

/** How loud these sit next to the levels that are asked for: chosen by ear. */
const CHOSEN_GAIN: Record<string, number> = {
  enter: 5,
  tick: 3,
  choose: 4,
  back: 3,
  grip: 3.5,
  pull: 3.5,
  return: 3.5,
  down: 3.5,
  depart: 3.5,
  rise: -4,
  fly: -4,
};
/** The lifts were turned down together with the sports, so neither is louder than the other. */
const TURNED_DOWN = new Set([
  ...Object.keys(LIFT_TAKES),
  'arrive',
  'depart',
  'grip',
  'pull',
  'return',
  'down',
]);
/** Single sounds that may vary a little each time. */
const LOOSE = new Set(['grip', 'arrive', 'depart', 'enter']);

const varied = (most: number): number => (Math.random() * 2 - 1) * most;

/** A little different every time, but never so much that a tuned sound is out of tune. */
export function variedRate(name: string): number {
  if (!TAKES[name]) {
    return LOOSE.has(name) ? 1 + varied(0.01) : 1;
  }
  if (name === 'pull' || name === 'return') {
    return 1 + varied(0.006);
  }
  const isTuned = /^(lock_|foot)/.test(name) || name === 'tick';
  return 1 + varied(isTuned ? 0.003 : 0.022);
}

/** What is added to the level a sound is asked for with, in dB. */
export function addedGain(name: string): number {
  const variation = TAKES[name] ? varied(1) : LOOSE.has(name) ? varied(0.7) : 0;
  return (CHOSEN_GAIN[name] ?? 0) - (TURNED_DOWN.has(name) ? 1 : 0) + variation;
}

/** How high up on him each part is, in centimetres: a higher part sounds a little higher. */
const HEIGHTS: Partial<Record<PartId, number>> = {
  feet: 5,
  shins: 32,
  calves: 35,
  knees: 48,
  quads: 75,
  hamstrings: 68,
  adductors: 78,
  'outer-hip': 80,
  glutes: 91,
  'hip-bone': 96,
  spine: 91,
  'lower-back': 107,
  abs: 113,
  obliques: 112,
  lats: 121,
  serratus: 125,
  ribs: 125,
  'upper-back': 137,
  chest: 139,
  hands: 83,
  forearms: 104,
  biceps: 123,
  triceps: 123,
  'side-delt': 139,
  'rear-delt': 140,
  'front-delt': 140,
  collarbone: 146,
  cuff: 140,
  traps: 155,
  neck: 155,
  head: 168,
};
/** The notes A D E G A D, as speeds. No two of them can clash, and together they sound neither happy nor sad. */
const POINTING_NOTES = [0.749, 1, 1.122, 1.335, 1.498, 2];
const PRESSING_NOTES = [0.891, 0.944, 1, 1.06, 1.122, 1.189];

const noteFor = (notes: number[], height: number): number =>
  notes[clamp(Math.floor((height - 6) / 27.5), 0, notes.length - 1)];

export const pointingNote = (part: PartId): number => noteFor(POINTING_NOTES, HEIGHTS[part] ?? 90);
export const pressingNote = (part: PartId): number => noteFor(PRESSING_NOTES, HEIGHTS[part] ?? 60);
