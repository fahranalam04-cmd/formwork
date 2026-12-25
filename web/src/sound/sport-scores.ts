// What each sport sounds like. Nothing is shared between two sports unless the thing itself is the same. The files
// are real recordings, in data/sound/<sport>.bin.
import type { SportId } from '../data/sports';

/** One sound: its name, how much louder or quieter (in dB), and how many seconds after the moment it comes. */
type Note = [name: string, gain?: number, late?: number];

interface ExtraNote {
  /** only in the first round */
  once?: boolean;
  /** how much of it goes into the room, in dB */
  send?: number;
}

export interface SportScore {
  /** how loud the place itself is, in dB: one long quiet recording */
  place: number;
  /** how much of every sound goes into the room, in dB */
  send: number;
  /** how many versions there are of each sound */
  takes: Record<string, number>;
  /**
   * How much quieter a sound is from the second round on (-99: not again). A crowd that goes wild for the same goal
   * every few seconds gives the recording away.
   */
  later?: Record<string, number>;
  /** what each moment of the movement plays. "hit 2" is the second hit of a round */
  on: Record<string, Note[]>;
  /** what has a moment of its own, in seconds into the round. Before -0.35 it belongs to the way up to him */
  at?: [seconds: number, name: string, gain?: number, extra?: ExtraNote][];
}

/** Every sound of a sport is this much quieter: a blow is the loudest of them and stays well under his head landing. */
export const SPORTS_GAIN = -6.7;
/** The place it is played in lies 20 to 23 dB under the blow: a little of it, always there, never in front. */
export const PLACES_GAIN = -5.5;

export const SCORES: Record<SportId, SportScore> = {
  gridiron: {
    place: -11.5,
    send: -24,
    takes: { crash: 3, cleat: 3, fall: 2, roar: 2 },
    later: { roar: -6 },
    // no breath after the tackle: together they sounded like a grunt
    on: { pads: [['crash', -1.5]], fall: [['fall']], step: [['cleat']] },
    at: [[1.55, 'roar', -12.5]],
  },
  boxing: {
    place: -9,
    send: -18,
    takes: { bell: 1, jab: 3, cross: 3, breath: 3, chain: 2, step: 2 },
    on: {
      hit: [['jab'], ['breath', -5, -0.07]],
      'hit 2': [['cross'], ['breath', -4, -0.08], ['chain', 0, 0.16]],
      step: [['step']],
    },
    at: [[-1.5, 'bell', -3, { once: true, send: -12 }]],
  },
  baseball: {
    place: -9,
    send: -20,
    takes: { bat: 3, air: 3, roar: 2, step: 2 },
    later: { roar: -6 },
    on: { hit: [['bat'], ['air', -1, -0.18], ['roar', -11, 0.35]], step: [['step']], bounce: [], land: [] },
  },
  golf: {
    place: -13,
    send: -22,
    takes: { air: 3, drive: 3, turf: 3, clap: 1 },
    later: { clap: -99 },
    on: {
      hit: [
        ['drive', 1],
        ['air', -1, -0.19],
      ],
      land: [['turf', 3]],
      bounce: [['turf', 3]],
    },
    at: [[4.65, 'clap', -7]],
  },
  basketball: {
    place: -10,
    send: -16,
    takes: { ball: 3, squeak: 3, hand: 3, net: 2, land: 2 },
    on: {
      release: [['hand', -6]],
      step: [['land'], ['squeak', -4, 0.03]],
      swish: [['net']],
      net: [['net']],
      bounce: [['ball', -1]],
    },
    at: [
      [0.03, 'hand'],
      [0.1, 'squeak'],
    ],
  },
  volleyball: {
    place: -11.5,
    send: -16,
    takes: { spike: 3, floor: 2, squeak: 2, step: 2 },
    on: {
      'step 1': [['step'], ['squeak', -1, 0.03]],
      step: [['step']],
      hit: [['spike', -2]],
      bounce: [['floor']],
      land: [['floor']],
    },
  },
  'martial-arts': {
    place: -8,
    send: -17,
    takes: { kick: 4, breath: 4, foot: 3 },
    on: {
      hit: [['kick'], ['breath', -4, -0.06]],
      'hit 4': [
        ['kick', 1],
        ['breath', -3.5, -0.07],
      ],
      shout: [],
      step: [['foot']],
    },
  },
  tennis: {
    place: -7,
    send: -20,
    takes: { serve: 3, court: 3, out: 2, step: 2 },
    on: { hit: [['serve'], ['out', -3, -0.04]], step: [['step']], bounce: [['court']], net: [] },
  },
  badminton: {
    place: -11,
    send: -17,
    takes: { smash: 3, squeak: 3, step: 2, drop: 3 },
    on: {
      hit: [['smash']],
      step: [['step']],
      'step 1': [['step'], ['squeak']],
      'step 3': [['step'], ['squeak', -2, 0.02]],
      land: [['drop', 8]],
      bounce: [],
    },
  },
  football: {
    place: -10.5,
    send: -22,
    takes: { boot: 3, net: 2, goal: 2, step: 2, roll: 3 },
    later: { goal: -6 },
    on: {
      hit: [['boot']],
      step: [['step']],
      net: [['net'], ['goal', -14, 0.1]],
      bounce: [['roll', 2]],
      land: [['roll', 2]],
    },
  },
  swimming: {
    place: -11,
    send: -18,
    takes: { stroke: 3, air: 2 },
    on: {
      hit: [['stroke', 2]],
      breath: [['air', -4, 0.12]], // once his face is out of the water
    },
  },
  climbing: {
    place: -10.5,
    send: -15,
    takes: { hold: 3, air: 2, toe: 2 },
    on: { hold: [['hold'], ['air', -4, 0.28]], toe: [['toe']] },
  },
  running: {
    place: -13,
    send: -24,
    takes: { step: 4, in: 2, out: 2 },
    on: { step: [['step']], 'step 1': [['step'], ['in', -3, 0.1]], 'step 2': [['step'], ['out', -3, 0.06]] },
  },
};

/** What a movement or a ball says about its sounds: [seconds into the round, what happens, how strong, 0 to 1]. */
export type SportCue = readonly [at: number, what: string, level?: number];

/** One sound of a round. */
export interface ScoredSound {
  at: number;
  name: string;
  gain: number;
  level?: number;
  /** it comes from the ball, not from him */
  isBall?: boolean;
  once?: boolean;
  send?: number;
}

/** Every sound of one round of a sport. */
export function scoreRound(sport: SportId, hisCues: SportCue[], ballCues: SportCue[]): ScoredSound[] {
  const score = SCORES[sport];
  const sounds: ScoredSound[] = [];
  const count: Record<string, number> = {};
  const add = (cues: SportCue[], isBall: boolean): void => {
    for (const [at, what, level] of cues) {
      count[what] = (count[what] ?? 0) + 1;
      for (const [name, gain = 0, late = 0] of score.on[`${what} ${count[what]}`] ?? score.on[what] ?? []) {
        sounds.push({ at: at + late, name, gain, level, isBall });
      }
    }
  };
  add(hisCues, false);
  add(ballCues, true);
  for (const [at, name, gain = 0, extra] of score.at ?? []) {
    sounds.push({ at, name, gain, ...extra });
  }
  return sounds;
}
