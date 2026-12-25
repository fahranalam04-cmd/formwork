// The sounds of the way in: every plate that locks onto him is heard, from the feet up, on a beat that quickens.
import type { PartId } from '../data/muscles';
import { clamp } from '../maths/numbers';
import type { Landing } from '../way-in/pieces';
import type { SoundRequest } from './sound-player';

/** How heavy each part is when it lands. Everything else is a small one. */
const LOCKS: Partial<Record<PartId, string>> = {
  feet: 'foot',
  quads: 'lock_l',
  lats: 'lock_l',
  'upper-back': 'lock_l',
  chest: 'lock_l',
  glutes: 'lock_l',
  traps: 'lock_l',
  shins: 'lock_m',
  calves: 'lock_m',
  hamstrings: 'lock_m',
  adductors: 'lock_m',
  'outer-hip': 'lock_m',
  'hip-bone': 'lock_m',
  'lower-back': 'lock_m',
  obliques: 'lock_m',
  abs: 'lock_m',
  forearms: 'lock_m',
  biceps: 'lock_m',
  triceps: 'lock_m',
  neck: 'lock_m',
  head: 'head',
};
/** Two slabs that land together share one weight: the second is struck lighter, or the low end turns to mud. */
const LIGHTER: Record<string, string> = { lock_l: 'lock_m', lock_m: 'lock_s' };
const LEVELS: Record<string, number> = { foot: 0, lock_l: -3, lock_m: -6, lock_s: -10 };
/** The slabs go down as he goes up, from E to a low A, so that the head comes home on D. */
const DOWN = { big: [1.335, 1.122, 1, 0.891, 0.749], small: [1.335, 1.122, 1, 1, 0.891, 0.749] };

export interface PlannedSound {
  name: string;
  /** seconds after Enter */
  at: number;
  how: SoundRequest;
}

/** Everything that will be heard, from the moment Enter is pressed. `headAt`: when his head lands. */
export function planWayIn(landings: Landing[], headAt: number): PlannedSound[] {
  const plan: PlannedSound[] = [];
  const add = (name: string, how: SoundRequest, at: number): void => {
    plan.push({ name, how, at });
  };
  add('enter', { gain: -4, send: -12 }, 0);
  add('rise', { gain: -6, send: -20 }, 0.02);
  let lastHeavy = -1;
  for (const landing of landings) {
    const { part, at } = landing;
    if (part === 'spine') {
      continue; // it lands together with the hip bone
    }
    let name = LOCKS[part] ?? 'lock_s';
    if (name === 'head') {
      // the breath comes over a quarter of a second early: the head must come out of nothing
      add('breath', { gain: -7, send: -22 }, headAt - 0.8);
      add('head', { gain: 0, send: -9 }, headAt);
      add('wave', { gain: -2, send: -10 }, headAt + 0.6);
      continue;
    }
    if (LIGHTER[name]) {
      if (at - lastHeavy < 0.16) {
        name = LIGHTER[name];
      } else {
        lastHeavy = at;
      }
    }
    addLock(add, landing, name);
  }
  return plan;
}

function addLock(
  add: (name: string, how: SoundRequest, at: number) => void,
  { at, side, height, lands }: Landing,
  name: string,
): void {
  const isFoot = name === 'foot';
  const isBig = isFoot || name === 'lock_l';
  const pan = side * (isFoot ? 0.32 : 0.5);
  // every lock a little stronger, and deeper, than the last
  const stronger = isFoot ? 0 : -6 + 7.5 * clamp((at - 1.6) / 3.48, 0, 1);
  const notes = isBig ? DOWN.big : DOWN.small;
  const step = Math.floor((at - 1.5) / 0.72 + (isBig ? 0 : Math.trunc(height) % 2));
  const how = {
    gain: LEVELS[name] - (side ? 1.5 : 0) + stronger,
    pan,
    send: isBig ? -13 : -16,
    rate: isFoot ? 1 : notes[clamp(step, 0, notes.length - 1)],
  };
  add(name, how, at);
  if (isBig) {
    add('fly', { gain: -5, pan: pan * 1.5, send: -14 }, at - 0.52);
  }
  // the smaller plates that come after the first one
  lands.slice(1, 4).forEach((time, i) => {
    if (time - at > 0.012) {
      const around = pan + (Math.random() * 2 - 1) * 0.12;
      add('chip', { gain: -12 - i * 1.5, pan: around, send: -14 }, time);
    }
  });
}
