// Puts him, what he holds, the ball and the place where they belong at one moment of a movement. Which moment that is
// gets decided in player.ts.
import type { App } from '../app';
import { clamp01, smoothest } from '../maths/numbers';
import { LOOK } from '../scene/look';
import type { Performance } from './performance';

/** What one picture shows: he and the place at a moment, and how much of each thing is there, 0 to 1. */
export interface Shown {
  moment: number;
  /** seconds into the movement, or null while he gets ready or steps back */
  time: number | null;
  tool: number;
  ball: number;
  /** the ball of the round before, which goes away while he steps back */
  lastBall: number;
}

export class Staging {
  constructor(private readonly app: App) {}

  /** Everything goes where it belongs at this moment. */
  show(performance: Performance, shown: Shown, isStaying: boolean, seconds: number): void {
    const { state, figure, poses, carry, studio, reducedMotion } = this.app;
    const { movement, phase, progress } = performance;
    const { data, place, tool, ball, trail } = movement;
    const { moment } = shown;
    const isPlaying = phase === 'play';
    state.readiness = phase === 'in' ? Math.max(0.002, progress) : 1;
    if (isPlaying) {
      performance.hasPlayed = true;
    } else {
      performance.flow = isStaying ? (state.workout?.speed ?? 1) : 1;
    }

    movement.group.visible = true;
    figure.pose(poses.saved, movement.poses, movement.shades, moment);
    if (tool) {
      tool.shown.value = shown.tool;
      tool.moveTo(moment);
    }
    const time = isPlaying && performance.time > 0 ? performance.time : null;
    const ballTime = time ?? shown.time;
    ball?.step({ time: ballTime, moment, shown: shown.ball, lastBall: shown.lastBall }, place);
    if (place) {
      place.flowRate = performance.flow;
      const isLeavingLift = !!data.gym && performance.hasPlayed;
      const isNotGoneYet = phase !== 'in' || progress * movement.stepOut > 0.95;
      const isOn = isStaying || (isLeavingLift && isNotGoneYet);
      place.step(seconds, isOn, { time, moment, isStill: reducedMotion });
    }
    if (tool && shown.time !== null && performance.time > 0 && !reducedMotion) {
      trail.draw(at => tool.edgesAt(data.ready + movement.momentAt(at)), shown.time);
    } else {
      trail.hide();
    }

    carry.step(performance, seconds);
    this.lightMuscle(performance, shown);
    studio.lights.rig.position.z = studio.floor.position.z = 0;
  }

  /** How hard the lit muscle works right now. */
  private lightMuscle({ movement }: Performance, { moment, time }: Shown): void {
    const { state, figure } = this.app;
    const { workout } = state;
    const { data, hit } = movement;
    if (workout) {
      workout.flowRate = 0.9;
      if (data.gym) {
        const along = clamp01((moment - data.ready) / (data.keys - 1 - data.ready));
        workout.work = 0.35 + 0.65 * (data.sides ? Math.abs(Math.sin(2 * Math.PI * along)) : along);
      } else if (data.loop) {
        workout.work = 0.75;
      } else {
        workout.work = time === null ? 0.3 : Math.exp(-(((time - hit) / 0.38) ** 2));
      }
    }
    state.effort = 0;
    // a muscle that faces the floor gets none of the light from above
    figure.uniforms.uGlow.value = LOOK.glow + (data.see?.glow ?? 0) * smoothest(state.readiness);
  }

  /** He has walked off and stands: nothing of it is left. */
  standStill(): void {
    const { state, figure } = this.app;
    this.clearPlace();
    figure.stand();
    state.carried = [0, 0, 0];
    state.readiness = 0;
    state.performance = null;
  }

  private clearPlace(): void {
    const movement = this.app.state.performance?.movement;
    if (movement) {
      movement.group.visible = false;
      movement.place?.step(9, false, { time: null, moment: 0 });
    }
  }
}
