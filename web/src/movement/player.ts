// Moves him. Once for every picture it decides at which second of his movement he is, and puts him, what he holds, the
// ball and the place there. The three phases are explained in performance.ts.
import type { App } from '../app';
import { approach, clamp, clamp01, mix, smoothest } from '../maths/numbers';
import { LOOK } from '../scene/look';
import { CUTS, FALLS, FULL_DARK, wayDownFrom } from './darkness';
import { PAUSE_BEFORE, STEP_BACK } from './movement';
import { beginPerformance, type Performance } from './performance';
import { type Shown, Staging } from './staging';

/** After stepping up to it he begins at this second: a short breath. */
const BREATH_BEFORE = -0.35;
/** After the end he, and the camera, stay for this long. */
const BREATH_AFTER = 0.45;
/** How fast he goes back out of a lift. */
const REWIND = 2.4;
/** Seconds the camera takes to settle after the dark. */
const SETTLES = 1.25;

export class Player {
  private readonly staging: Staging;

  constructor(private readonly app: App) {
    this.staging = new Staging(app);
  }

  /** Moves everything on. True while something moves. */
  step(seconds: number): boolean {
    this.easeSpeed(seconds);
    const { state, movements, pulldown, workoutPage } = this.app;
    const { workout } = state;
    if (pulldown.fall) {
      pulldown.fall += seconds / FALLS;
      if (pulldown.fall >= 1) {
        this.clearStage();
      } else {
        state.dusk = pulldown.fall;
      }
      return true;
    }
    const isStillInPulldown = state.readiness > 0;
    if (!state.performance && workout && !workout.isPulldown && !isStillInPulldown) {
      const movement = movements.isReady(workout.id) && movements.get(workout.id);
      if (!movement) {
        return false; // still loading
      }
      state.performance = beginPerformance(movement);
      workout.hasBegun = true;
      workoutPage.say('');
    }
    if (state.performance) {
      this.perform(state.performance, seconds);
      return true;
    }
    return pulldown.step(seconds);
  }

  /** Pause and half speed: he slows down and picks up again instead of stopping dead. */
  private easeSpeed(seconds: number): void {
    const { state, playerControls } = this.app;
    const { workout } = state;
    if (!workout) {
      return;
    }
    const isHeld = workout.paused || workout.seek !== null;
    const goal = isHeld ? 0 : playerControls.isSlow ? 0.5 : 1;
    workout.speed = mix(workout.speed, goal, approach(seconds, 11));
    if (Math.abs(workout.speed - goal) < 0.003) {
      workout.speed = goal;
    }
  }

  private isStaying({ fall, movement }: Performance): boolean {
    return fall !== null || this.app.state.workout?.id === movement.id;
  }

  private perform(performance: Performance, seconds: number): void {
    const { state, reducedMotion } = this.app;
    const { movement } = performance;
    if (performance.fall !== null) {
      performance.fall += seconds / FALLS;
      if (performance.fall >= 1) {
        this.clearStage();
        return;
      }
      state.dusk = performance.fall;
      seconds *= 1 - 0.8 * performance.fall; // he slows down while the light falls away
    } else if (performance.cut !== null) {
      performance.cut += seconds / CUTS;
      state.dusk = Math.min(1, performance.cut);
      if (performance.cut >= 1) {
        this.startNextTake(performance);
      }
    }
    if (reducedMotion) {
      // no movement at all: he stands in the moment that matters
      if (!this.isStaying(performance)) {
        this.staging.standStill();
        return;
      }
      performance.phase = 'play';
      performance.progress = 1;
      performance.time = movement.hit;
    }
    const shown = this.playPhase(performance, seconds);
    if (shown) {
      this.staging.show(performance, shown, this.isStaying(performance), seconds);
    }
  }

  /** Null when he has left and stands. */
  private playPhase(performance: Performance, seconds: number): Shown | null {
    switch (performance.phase) {
      case 'in':
        return this.stepUp(performance, seconds);
      case 'play':
        return this.play(performance, seconds);
      case 'back':
        return this.stepBack(performance, seconds);
    }
  }

  /** While he is pulled along the strip, the way up to it goes three times as fast. */
  private get pace(): number {
    const { workout } = this.app.state;
    return !workout ? 1 : workout.seek !== null ? 3 : workout.speed;
  }

  // ---- in: he steps up to it, or away from it

  private stepUp(performance: Performance, seconds: number): Shown | null {
    const { sound, cues } = this.app;
    const { movement } = performance;
    const { data } = movement;
    const isStaying = this.isStaying(performance);
    const goal = isStaying ? 1 / movement.stepIn : -1 / movement.stepOut;
    performance.speed = mix(performance.speed, goal, approach(seconds, 9));
    performance.progress = clamp01(performance.progress + performance.speed * seconds * this.pace);
    const { progress } = performance;
    performance.moment = smoothest(progress) * data.ready;
    const shown: Shown = {
      moment: performance.moment,
      time: null,
      tool: smoothest((progress - 0.3) / 0.55),
      ball: smoothest((progress - 0.55) / 0.35),
      lastBall: 0,
    };
    const voice = cues.voiceOf(movement);
    if (data.gym) {
      cues.approachLift(performance);
      if (isStaying && !performance.hasArrived && progress > 0.02) {
        performance.hasArrived = true;
        if (voice.isBig) {
          sound.liftSound('arrive', voice.hasStack ? 0 : 1);
        }
      }
    } else if (isStaying && performance.fall === null) {
      cues.approachSport(performance);
    }
    if (progress >= 1 && isStaying) {
      this.startPlaying(performance, BREATH_BEFORE);
      if (data.gym && (voice.hasStack || voice.isInHand)) {
        sound.liftSound('grip');
      }
    } else if (progress <= 0 && !isStaying) {
      this.staging.standStill();
      return null;
    }
    return shown;
  }

  private startPlaying(performance: Performance, from: number): void {
    performance.phase = 'play';
    performance.time = from;
    performance.speed = 1;
  }

  /** He has gone back to the beginning of the movement: now he walks off. */
  private startLeaving(performance: Performance): void {
    performance.phase = 'in';
    performance.progress = 1;
    performance.speed = 0;
  }

  // ---- play: the movement itself

  private play(performance: Performance, seconds: number): Shown {
    const { state, strip, workoutPage } = this.app;
    const { movement } = performance;
    const { data, length } = movement;
    const isStaying = this.isStaying(performance);
    const before = performance.time;
    this.moveTime(performance, seconds, isStaying);
    performance.flow = seconds ? (performance.time - before) / seconds : 0;
    const time = clamp(performance.time, 0, length);
    let moment = data.ready + movement.momentAt(time);
    if (data.loop) {
      moment = Math.min(moment, data.keys - 1);
    } else if (performance.time > length) {
      moment = this.afterTheEnd(performance, moment);
    }
    performance.moment = moment;
    this.playSounds(performance, before);
    this.endRound(performance, isStaying);
    if (isStaying) {
      if (!state.workout || state.workout.id === movement.id) {
        strip.moveTo(movement, time);
      }
      if (data.lines) {
        workoutPage.markStep(data.lines.findLast(([from]) => from <= time)![1]);
      }
    }
    return { moment, time, tool: 1, ball: 1, lastBall: 0 };
  }

  private moveTime(performance: Performance, seconds: number, isStaying: boolean): void {
    const { state, strip, reducedMotion } = this.app;
    const { movement } = performance;
    const { workout } = state;
    performance.speed = mix(
      performance.speed,
      isStaying ? 1 : this.leavingSpeed(performance),
      approach(seconds, 8),
    );
    if (workout && workout.seek !== null && performance.fall === null) {
      // he is pulled along the strip by hand
      const goal = Math.min(strip.timeAt(movement, workout.seek), movement.length - 0.001);
      performance.time = reducedMotion ? goal : mix(performance.time, goal, approach(seconds, 18));
      performance.speed = 0;
      performance.heardUpTo = performance.time;
    } else if (!reducedMotion) {
      performance.time += performance.speed * seconds * (workout?.speed ?? 1);
    }
  }

  /** He leaves a lift by whichever end of it is nearer. (Out of a sport he never walks: the light goes down.) */
  private leavingSpeed({ time, movement }: Performance): number {
    return time < movement.length / 2 ? -REWIND : REWIND;
  }

  /** He watches the ball land and lets go of the movement slowly: he is never frozen. */
  private afterTheEnd(performance: Performance, moment: number): number {
    const { movement } = performance;
    const { keys } = movement.data;
    const since = performance.time - movement.length;
    if (movement.endsFarAway) {
      return moment - 0.22 * (1 - Math.cos(since * 1.9));
    }
    const all = movement.allSeen + BREATH_AFTER - movement.length;
    const loosened = mix(moment, keys - 1, 0.4 * Math.min(1, all / 2) * smoothest(since / all));
    performance.backFrom = loosened;
    return loosened;
  }

  private playSounds(performance: Performance, before: number): void {
    const { cues, reducedMotion } = this.app;
    if (reducedMotion || performance.speed <= 0 || performance.fall !== null) {
      return;
    }
    if (performance.movement.data.gym) {
      cues.playLift(performance, before, performance.time);
    } else {
      cues.playSport(performance, before, performance.time);
    }
  }

  private endRound(performance: Performance, isStaying: boolean): void {
    const { movement, time, speed } = performance;
    const { gym, loop } = movement.data;
    const { length } = movement;
    if (speed < 0 && time <= 0) {
      this.startLeaving(performance);
      return;
    }
    if (loop) {
      if (time >= (gym && !isStaying ? movement.end : length)) {
        if (isStaying) {
          performance.time -= length;
        } else {
          this.startLeaving(performance);
        }
        return;
      }
    } else if (isStaying && !this.app.reducedMotion && movement.endsFarAway) {
      if (time > movement.allSeen) {
        performance.cut ??= 0;
      }
      return;
    }
    if (time > (isStaying ? movement.allSeen + BREATH_AFTER : length)) {
      performance.phase = 'back';
      performance.progress = 0;
      performance.round++;
    }
  }

  // ---- back: he steps back for another go

  private stepBack(performance: Performance, seconds: number): Shown {
    const { movement } = performance;
    const { data, place } = movement;
    const isStaying = this.isStaying(performance);
    performance.progress += (seconds / (data.again ?? STEP_BACK)) * (isStaying ? this.pace : 1.5);
    const { progress } = performance;
    let moment = mix(performance.backFrom ?? data.finish, data.keys - 1, smoothest(progress));
    if (progress >= 1) {
      moment = data.ready;
      if (isStaying) {
        this.startPlaying(performance, -PAUSE_BEFORE);
      } else {
        this.startLeaving(performance);
      }
    }
    performance.moment = moment;
    return {
      moment,
      time: null,
      tool: 1,
      ball: smoothest((progress - 0.55) / 0.4),
      lastBall: place?.flight ? 1 - smoothest(progress / 0.4) : 0,
    };
  }

  // ---- in the dark

  /** The light is going down on him, or something is being changed while it is down. */
  get isDarkening(): boolean {
    const { performance } = this.app.state;
    return this.app.pulldown.fall > 0 || (!!performance && (performance.fall ?? performance.cut) !== null);
  }

  /** He is called away from something he cannot simply stand up from. */
  darken(isPulldown: boolean): void {
    const { state, pulldown } = this.app;
    const from = this.isDarkening ? Math.min(1, state.dusk) : wayDownFrom(state.dusk);
    if (isPulldown) {
      pulldown.fall ||= Math.max(1e-6, from);
    } else if (state.performance) {
      state.performance.fall ??= from;
    }
  }

  /** Between two takes: he is back where he started, and the place is as it was. */
  private startNextTake(performance: Performance): void {
    const { state, camera, carry, studio } = this.app;
    this.startPlaying(performance, -PAUSE_BEFORE);
    performance.round++;
    performance.cut = null;
    performance.heardUpTo = null;
    carry.startWithHim(performance);
    performance.movement.place?.retake();
    state.dusk = FULL_DARK;
    camera.jumpTo(camera.goal());
    camera.forgetGoal();
    studio.redrawShadows();
  }

  /** All the light is gone: the place is cleared, he stands, and the camera is already nearly where it will be. */
  private clearStage(): void {
    const { root, state, camera, studio, pulldown, highlight, figure } = this.app;
    if (state.performance) {
      this.staging.standStill();
    } else {
      pulldown.clear();
    }
    state.halves = [1, 1];
    highlight.reset();
    figure.uniforms.uSport.value = 0;
    figure.uniforms.uGlow.value = LOOK.glow;
    state.spin = 0;
    state.dusk = FULL_DARK;
    const goal = camera.goal();
    camera.jumpTo({ ...goal, yaw: goal.yaw + 7, h: goal.h * 1.09 });
    camera.forgetGoal();
    camera.settleTime = SETTLES;
    studio.redrawShadows();
    root.classList.remove('clearing');
  }

  /** Seconds until he stands, if he leaves a lift now. */
  secondsToStand(): number {
    const { performance } = this.app.state;
    if (!performance) {
      return 0;
    }
    const { movement, phase, time, progress } = performance;
    let toBeginning = 0;
    if (phase === 'play') {
      const left = time < movement.length / 2 ? time : movement.end - time;
      toBeginning = Math.max(0, left) / REWIND;
    } else if (phase === 'back') {
      toBeginning = 0.5;
    }
    return toBeginning + (phase === 'in' ? progress : 1) * movement.stepOut;
  }
}
