import { Spring } from '../camera/spring';
import type { Point } from '../camera/view';
import type { MuscleId } from '../data/muscles';
import type { Movement } from './movement';

/** in: he steps up to it (or away from it). play: the movement itself. back: he steps back for another go. */
export type Phase = 'in' | 'play' | 'back';

/** One movement while he does it. The player (player.ts) moves it on. */
export interface Performance {
  readonly movement: Movement;
  phase: Phase;
  /** how far along he is in the phases "in" and "back", 0 to 1 */
  progress: number;
  /** seconds into the movement. Below zero he waits a moment before he begins */
  time: number;
  /** how fast that goes on: 1 forwards, below zero backwards */
  speed: number;
  /** how fast time really went for him in the last picture: also when he is pulled along by hand */
  flow: number;
  /** the moment of the recording he is at */
  moment: number;
  /** how often he has done it */
  round: number;
  /** he has got as far as the movement itself, not only stepped up to it */
  hasPlayed: boolean;
  /** the moment he steps back from, when he stopped somewhere else than usual */
  backFrom: number | null;

  // ---- light
  /** 0 to 1 while the light goes down on him because he was called away, or null */
  fall: number | null;
  /** the same between two takes */
  cut: number | null;

  // ---- sound (see lift-cues.ts)
  /** every sound up to this second has been played, or null at the start of a round */
  heardUpTo: number | null;
  /** the same on the way up to it, in seconds before he begins */
  approachedUpTo: number | null;
  /** lifts he has done, counted for the sound: each one is a little quieter */
  reps: number;
  /** the equipment has been heard as it appeared */
  hasArrived: boolean;

  // ---- the camera, carried along with him (see camera-carry.ts)
  carry: Spring;
  /** the muscle it holds on to while he walks away from the lift */
  heldMuscle: MuscleId | null;
  carriedFrom: Point;
  /** seconds since the camera began to follow something else, and how long it takes to get there */
  carriedSince: number;
  carriedFor: number | null;
}

export const beginPerformance = (movement: Movement): Performance => ({
  movement,
  phase: 'in',
  progress: 0,
  time: 0,
  speed: 0,
  flow: 1,
  moment: movement.data.ready,
  round: 0,
  hasPlayed: false,
  backFrom: null,
  fall: null,
  cut: null,
  heardUpTo: null,
  approachedUpTo: null,
  reps: -1,
  hasArrived: false,
  carry: new Spring([0, 0, 0]),
  heldMuscle: null,
  carriedFrom: [0, 0, 0],
  carriedSince: 9,
  carriedFor: null,
});
