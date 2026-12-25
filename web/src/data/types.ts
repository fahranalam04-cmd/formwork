// The shape of everything the page reads: the words (content.json) and the movements (data/moves).
import type { Point } from '../camera/view';
import type { MustSee } from '../places/fit-view';
import type { MuscleId } from './muscles';

// ---- the words

export interface MuscleWords {
  name: string;
  where: string;
  /** what it does, in one sentence */
  does: string;
  tease: string[];
  exercises: string[];
  sports: string[];
}

export interface ExerciseWords {
  name: string;
  gear: string;
  main: MuscleId[];
  helps: MuscleId[];
  /** the steps, in order */
  how: string[];
  cue: string;
  mistake: string;
  note?: string;
}

export interface SportWords {
  name: string;
  moment: string;
}

export type Strength = 'strong' | 'some' | 'limited';

/** Why a muscle matters in a sport, and the study that says so. */
export interface Link {
  muscle: MuscleId;
  sport: string;
  why: string;
  kind: string;
  strength: Strength;
  source: string;
  /** false: he does not show this one, so it is written but cannot be pressed */
  shown?: boolean;
}

export interface Content {
  muscles: Record<MuscleId, MuscleWords>;
  exercises: Record<string, ExerciseWords>;
  sports: Record<string, SportWords>;
  links: Link[];
}

// ---- the movements

/** x, y, z and a turn (a quaternion), for something that is worn or held. */
export type Placed = [x: number, y: number, z: number, qx: number, qy: number, qz: number, qw: number];

/** A sound that belongs to a moment: [what, how strong, true when it is only heard as he leaves]. */
export type CueSound = [what: string, level: number, leaving?: boolean];
/** In a lift the second value is a CueSound, in a sport it is a name. */
export type Cue = [at: number, sound: CueSound] | [at: number, name: string];

export interface BallData {
  kind: string;
  /** the second it is hit, thrown or let go */
  at: number;
  point: Point;
  /** its radius */
  r?: number;
  /** how fast it comes in and goes out, in centimetres a second */
  in?: Point;
  out?: Point;
  /** how much the air slows it, and how strong gravity is (1 is real; less, so he, ball and goal stay in view) */
  drag?: number;
  fall?: number;
  /** it can be seen from this many seconds before the hit, until this many seconds after it */
  lead?: number;
  gone?: number;
  spin?: number;
  /** where it is in his hand in every moment, until the second he tosses it up */
  carry?: Point[];
  toss?: number;
}

/** One thing a lift needs. Each kind has more measures of its own, written beside the code in gym/ that builds it. */
export interface GearData {
  kind: string;
  model?: string;
  /** it moves a stack of weights */
  stack?: boolean;
  /** where it is in every moment, if it moves */
  path?: Placed[];
  /** it stays where it is until this moment */
  wait?: number;
  from?: number;
}

/** How a lift is looked at. */
export interface LiftView {
  box: number[];
  yaw: number;
  pitch: number;
  /** from which side a muscle is seen best: [yaw, pitch] */
  of?: Record<string, number | [yaw: number, pitch: number]>;
  /** which part of him fills the picture: "legs", "waist", ... */
  crop?: string;
  /** the angle of a long bar to the camera */
  bar?: number;
  /** extra light for a muscle that faces the floor */
  glow?: number;
  /** a lift for one side: L, R, or LR when he changes sides half way */
  one?: 'L' | 'R' | 'LR';
  /** what must be in the picture, by muscle; "ready" is the usual view */
  fit?: Record<string, MustSee[]>;
  /** he walks: how far one stride takes him, in centimetres, and how many moments it lasts */
  walk?: number;
  keys?: number;
}

export interface SportView {
  at: Point;
  yaw: number;
  pitch: number;
  h: number;
}

/** The climbing wall. */
export interface WallData {
  z: number;
  /** how far it leans over him, in degrees */
  lean: number;
  /** how far up he gets in one round, and how many rounds it takes until the holds repeat */
  rise: number;
  rounds?: number;
  /** "handL" and so on, and where */
  holds: [name: string, x: number, y: number, z: number][];
  /** when a hand takes a hold: second, which hold, and how many rounds further up */
  grabs: [at: number, hold: number, laps: number][];
}

/** The other man in a scene: how he moves, on the recording's own clock. */
export interface CastData {
  keys: number;
  shades: number[];
  real: number[];
  wear: Record<string, Placed[]>;
}

/** One movement, as data/moves/<id>.json has it. Times are seconds, places are centimetres. */
export interface MovementData {
  /** how many moments were saved, and which of them have their shading saved */
  keys: number;
  shades: number[];
  corners: number;
  plates: number;
  /** a lift in the gym, not a sport */
  gym?: boolean;
  /** the moment he stands ready, and the one where the movement is over */
  ready: number;
  finish: number;
  /** for every 1/60 second: which moment he is at */
  warp: number[];
  /** where his hips are in every moment */
  hips: Point[];
  /** the named phases on the strip under the words */
  beats: [at: number, name: string][];
  /** which written step belongs to which time */
  lines?: [at: number, step: number][];
  /** it goes round and round without stepping back */
  loop?: boolean;
  /** seconds to step up to it, and to step back for another go */
  stepin?: number;
  again?: number;
  cues?: Cue[];
  /** a lift: how it is looked at, and what it needs */
  see?: LiftView;
  gear?: GearData[];
  /** he does the other side as well */
  sides?: boolean;
  mat?: [x0: number, z0: number, x1: number, z1: number];
  air?: boolean;
  /** a sport: how it is looked at, on a wide screen and on a phone */
  view?: SportView;
  tall?: SportView;
  /** how much of his running the camera follows, 0 to 1 */
  follow?: number;
  tool?: string;
  hold?: number[][];
  ball?: BallData;
  /** the second of the blow, in a sport without a ball */
  mark?: number;
  /** the other man: the name of his movement, and where and when he stands */
  cast?: string;
  men?: { at: number; x: number; z: number; turn: number }[];
  wear?: Record<string, Placed[]>;
  /** the recording's own seconds for every moment */
  real?: number[];
  bag?: [number, number];
  touch?: Record<string, { r: number; at: Point[] }>;
  wall?: WallData;
  oval?: Placed[];
  go?: number[];
  step?: number;
  speed?: number;
  enter?: number;
}
