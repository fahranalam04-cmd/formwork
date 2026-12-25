// What is heard while he moves. The cues are saved in the movement itself: at which second his foot comes down, the
// plates touch the floor, the ball is hit.
import type { App } from '../app';
import type { CueSound } from '../data/types';
import type { SportCue } from '../sound/sport-scores';
import type { Movement } from './movement';
import type { Performance } from './performance';

/** What a lift needs decides what is heard as he takes hold of it. */
export interface Voice {
  /** a machine on a cable or with a stack of weights: it runs, and settles */
  hasStack: boolean;
  /** a weight in his hands: it is only taken hold of */
  isInHand: boolean;
  /** something that stands in the room, and is heard when it appears */
  isBig: boolean;
}

/** The sounds of the step up to a sport end this long before he begins. */
const BEFORE_BEGIN = 0.35;

export class Cues {
  private readonly voices = new Map<Movement, Voice>();

  constructor(private readonly app: App) {}

  voiceOf(movement: Movement): Voice {
    let voice = this.voices.get(movement);
    if (!voice) {
      const gear = movement.data.gear ?? [];
      voice = {
        hasStack: gear.some(piece => piece.kind === 'cable' || !!piece.stack),
        isInHand:
          gear.some(({ kind }) => kind === 'barbell' || kind === 'dumbbell') &&
          !gear.some(({ wait }) => wait),
        isBig: gear.some(({ kind }) => !['dumbbell', 'mat', 'step'].includes(kind)),
      };
      this.voices.set(movement, voice);
    }
    return voice;
  }

  // ---- a lift

  /** What he passed since the last picture, while he lifts. */
  playLift(performance: Performance, before: number, now: number): void {
    let from = before;
    if (performance.heardUpTo === null || performance.heardUpTo > before + 0.5) {
      performance.reps++; // he has started again from the top
      from = -0.001;
    }
    performance.heardUpTo = now;
    for (const [at, sound, isLeaving] of this.liftCues(performance.movement)) {
      if (!isLeaving && at >= 0 && from < at && now >= at) {
        this.playCue(performance, sound);
      }
    }
  }

  /** The same on the way up to it. When he leaves he walks the same way backwards, and other sounds belong to that. */
  approachLift(performance: Performance): void {
    const { movement, progress } = performance;
    const now = (progress - 1) * movement.stepIn;
    const before = performance.approachedUpTo ?? now;
    performance.approachedUpTo = now;
    for (const [at, sound, isLeaving] of this.liftCues(movement)) {
      const isPassed = isLeaving ? before >= at && now < at : at < 0 && before < at && now >= at;
      if (isPassed) {
        this.playCue(performance, sound);
      }
    }
  }

  private liftCues({ data }: Movement): [at: number, sound: CueSound, isLeaving: boolean][] {
    return (data.cues ?? []).map(([at, sound]) => [at, sound as CueSound, !!(sound as CueSound)[2]]);
  }

  private playCue(performance: Performance, [what, level, isLeaving = false]: CueSound): void {
    const { state, sound } = this.app;
    const { movement, moment, reps } = performance;
    const isStaying = state.workout?.id === movement.id;
    if (!isLeaving && !isStaying && /^(pull|return|grip)$/.test(what)) {
      return; // he is letting go of it
    }
    const x = this.placeOnPage(movement.hipsAt(moment));
    sound.liftCue({ what, lift: movement.id, reps: Math.max(0, reps), x, level, isLeaving });
  }

  // ---- a sport

  playSport(performance: Performance, before: number, now: number): void {
    const { movement, round, moment } = performance;
    for (const sound of this.sportRound(movement)) {
      if (before < sound.at && now >= sound.at && !(sound.once && round)) {
        const { place, hit } = movement;
        const at = sound.isBall && place ? place.ballAt(sound.at - hit) : movement.hipsAt(moment);
        this.app.sound.playScored(sound, movement.id, this.placeOnPage(at), round);
      }
    }
  }

  approachSport(performance: Performance): void {
    const { movement, progress, round, moment } = performance;
    const now = (progress - 1) * movement.stepIn - BEFORE_BEGIN;
    const before = performance.approachedUpTo ?? now;
    performance.approachedUpTo = now;
    if (round) {
      return;
    }
    for (const sound of this.sportRound(movement)) {
      if (sound.at < -BEFORE_BEGIN && before < sound.at && now >= sound.at) {
        this.app.sound.playScored(sound, movement.id, this.placeOnPage(movement.hipsAt(moment)), round);
      }
    }
  }

  private sportRound({ id, data, place }: Movement): ReturnType<App['sound']['roundOf']> {
    return this.app.sound.roundOf(id, data.cues as SportCue[] | undefined, place?.sounds);
  }

  /** 0 left to 1 right. */
  private placeOnPage(point: ArrayLike<number>): number {
    const { studio } = this.app;
    return studio.toPage(point)[0] / studio.width;
  }
}
