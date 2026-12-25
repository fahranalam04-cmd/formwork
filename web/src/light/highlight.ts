// Which muscles are lit, and how strongly. Nothing switches: every light comes up and goes down in its own time.
import type { App } from '../app';
import {
  MUSCLES,
  type MuscleId,
  NAMED_ONLY,
  ONE_IN_THE_MIDDLE,
  type PartId,
  type Side,
} from '../data/muscles';
import { approach, ease, mix, smoothest } from '../maths/numbers';
import { LOOK } from '../scene/look';

/** Seconds for the chosen muscle to come up, and to go down. */
const COMES = 0.62;
const GOES = 0.34;
/** Closer to its goal than this counts as there. */
const THERE = 0.004;
/** How hard a muscle works that is only pointed at. */
const RESTING = 0.93;

export class Highlight {
  /** how lit each part is now: up to 1 for the chosen one, below 0 for one that helps */
  private readonly amount = new Map<PartId, number>(
    [...MUSCLES, ...(Object.keys(NAMED_ONLY) as PartId[])].map(part => [part, 0]),
  );
  /** some light is still on its way */
  isChanging = false;

  constructor(private readonly app: App) {}

  /** The part that is lit now, if there is one. */
  get chosen(): PartId | null {
    const { workout, open, pointed, closeUp } = this.app.state;
    return workout?.main ?? open?.part ?? pointed?.part ?? closeUp?.part ?? null;
  }

  get side(): Side {
    const { chosen } = this;
    const { workout, open, pointed, closeUp } = this.app.state;
    if (workout || !chosen || ONE_IN_THE_MIDDLE.has(chosen)) {
      return 0;
    }
    return (open ?? pointed ?? closeUp)?.side ?? 0;
  }

  /** All dark at once. */
  reset(): void {
    this.amount.forEach((_, part) => this.amount.set(part, 0));
  }

  step(seconds: number): void {
    const { state, figure } = this.app;
    const { chosen } = this;
    const strengths: Record<string, number> = {};
    let most = 0;
    this.isChanging = false;
    for (const [part, before] of this.amount) {
      const now = this.move(before, this.goalFor(part, chosen), seconds);
      this.amount.set(part, now);
      if (now) {
        strengths[part] = now > 0 && now < 1 ? ease(now) : now;
      }
      if (part === chosen || !state.workout) {
        most = Math.max(most, Math.min(1, Math.abs(now) * 1.5));
      }
    }
    this.stepEffort(seconds);
    this.stepHalves(seconds);
    figure.choose(strengths, most * mix(0.85, 0.5, smoothest(state.readiness)), state.halves);
  }

  private move(before: number, goal: number, seconds: number): number {
    let now: number;
    if (goal > 0 && before >= 0) {
      now = Math.min(goal, before + seconds / COMES);
    } else if (before > 0) {
      now = Math.max(0, before - seconds / GOES);
    } else {
      now = mix(before, goal, approach(seconds, goal ? 13 : 8));
    }
    if (Math.abs(now - goal) < THERE) {
      return goal;
    }
    this.isChanging = true;
    return now;
  }

  private goalFor(part: PartId, chosen: PartId | null): number {
    if (part === chosen) {
      return NAMED_ONLY[part] ? -0.8 : 1;
    }
    const { workout, readiness, effort } = this.app.state;
    if (!workout?.helps.includes(part as MuscleId)) {
      return 0;
    }
    // what helps never outshines what he came for
    const isOwn = workout.own.includes(part as MuscleId);
    const strength = workout.isSport
      ? mix(0.16, 0.32, effort)
      : isOwn
        ? mix(0.3, 0.5, effort)
        : mix(0.2, 0.4, effort);
    return -strength * smoothest((readiness - 0.7) / 0.3);
  }

  /** How bright the lit muscle glows with the work it does. */
  private stepEffort(seconds: number): void {
    const { state, figure, reducedMotion } = this.app;
    const { workout, performance, readiness, effort } = state;
    const { uniforms } = figure;
    const isSport = workout?.isSport ? 1 : 0;
    const share = reducedMotion ? 1 : approach(seconds, 5);
    uniforms.uSport.value = mix(uniforms.uSport.value, isSport, share);
    if (Math.abs(isSport - uniforms.uSport.value) < THERE) {
      uniforms.uSport.value = isSport;
    }
    uniforms.uCalm.value = smoothest(readiness);
    let goal = RESTING;
    if (performance) {
      const [least, more] = performance.movement.data.gym ? [0.42, 0.58] : [0.84, 0.16];
      goal = mix(RESTING, least + more * (workout?.work ?? 0.3), smoothest(readiness));
    } else if (readiness > 0) {
      goal = mix(RESTING, 0.2 + 0.8 * effort, smoothest((readiness - 0.8) / 0.2));
    }
    uniforms.uEffort.value = mix(uniforms.uEffort.value, goal, reducedMotion ? 1 : approach(seconds, 10));
  }

  /** A lift for one arm or leg lights only that side of him, and the other one when he changes over. */
  private stepHalves(seconds: number): void {
    const { state, figure, reducedMotion } = this.app;
    const { workout, performance } = state;
    const isPlayed = performance && performance.phase !== 'back' && performance.movement.id === workout?.id;
    const data = isPlayed ? performance.movement.data : null;
    let only = data?.see?.one ?? null;
    if (only === 'LR' && data && performance) {
      const along = (performance.moment - data.ready) / (data.keys - 1 - data.ready);
      only = performance.phase === 'play' ? (along < 0.5 ? 'L' : 'R') : null;
    }
    if (!workout?.isPulldown) {
      // a muscle that faces the floor gets light of its own
      const glow = LOOK.glow + (data?.see?.glow ?? 0) * 0.6;
      const { uGlow } = figure.uniforms;
      uGlow.value = mix(uGlow.value, glow, reducedMotion ? 1 : approach(seconds, 4));
    }
    const share = reducedMotion ? 1 : approach(seconds, 5);
    (['L', 'R'] as const).forEach((side, i) => {
      const half = mix(state.halves[i], !only || only === side ? 1 : 0, share);
      const whole = Math.round(half);
      state.halves[i] = Math.abs(half - whole) < THERE ? whole : half;
    });
  }
}
