// Decides where the camera should be, and takes it there.
import type { App } from '../app';
import { clamp, shortestTurn } from '../maths/numbers';
import { INTO_PULLDOWN, OUT_OF_PULLDOWN, PULLDOWN_VIEWS } from '../movement/pulldown-times';
import { closenessOf, packView, Slide, YAW } from './slide';
import { Spring } from './spring';
import type { View } from './view';

/** Where the camera wants to be. `seconds`: how long to take, when the place knows better. */
export type Goal = View & { seconds?: number };

export class CameraControl {
  /** The whole of him, as the front page shows it. Turning him by hand changes its yaw. */
  readonly front: Required<Omit<View, 'light'>> = {
    at: [0, 90, 0],
    yaw: -12,
    pitch: 7,
    h: 200,
    shift: [-0.17, 0],
  };
  readonly slide = new Slide(packView(this.front));
  /** the small sway that follows the mouse */
  readonly sway = new Spring([0, 0]);
  /** how long the next move takes, when the light has just been out */
  settleTime = 0;
  private lastGoal = '';

  constructor(private readonly app: App) {}

  /** The next call of steer() starts a new move, even to the same place. */
  forgetGoal(): void {
    this.lastGoal = 'none';
  }
  /** The next call of steer() goes straight there. */
  startAfresh(): void {
    this.lastGoal = '';
  }
  jumpTo(view: View): void {
    this.slide.jump(packView(view));
  }

  goal(): Goal {
    const { state, framing } = this.app;
    const { open, closeUp, phone, spin, workout } = state;
    let goal: Goal = closeUp?.view ?? this.front;
    if (open) {
      const view = framing.muscle(open.part, open.side, phone ? 1.75 : 1.1);
      goal = { ...view, ...(phone && { shift: [0, 0.26] }), yaw: view.yaw + spin };
    }
    if (!workout) {
      return goal;
    }
    const view = this.workoutView();
    return view ? { ...view, yaw: view.yaw + spin, shift: this.workoutShift() } : goal;
  }

  /** Where he stands on the page during a lift or a sport: beside the words, or above them on a phone. */
  workoutShift(): [number, number] {
    const { phone, focus } = this.app.state;
    return phone ? [0, 0.24] : [focus[0] - 0.05, 0];
  }

  private workoutView(): Goal | null {
    const { state, movements, studio } = this.app;
    const { workout, performance, phone } = state;
    if (!workout) {
      return null;
    }
    if (workout.isPulldown) {
      return phone ? PULLDOWN_VIEWS.phone : PULLDOWN_VIEWS.wide;
    }
    const movement = movements.get(workout.id);
    if (!movement) {
      return null; // still loading: stay where we are
    }
    if (movement.place) {
      movement.place.muscle = workout.main; // a lift is seen from the side its muscle is on
      const isPlaying = performance?.movement === movement && performance.phase === 'play';
      const time = isPlaying ? performance.time : null;
      const aspect = studio.width / studio.height;
      return movement.place.view(time, { phone, aspect, shift: this.workoutShift() });
    }
    return (phone ? movement.data.tall : movement.data.view) ?? null;
  }

  /** A new place to be starts one new slide; a hand on the figure is followed closely. */
  steer(): void {
    const { state, player, sound, reducedMotion } = this.app;
    if (player.isDarkening) {
      return;
    }
    const goal = this.goal();
    const shift = goal.shift ?? [0, 0];
    const key = [...goal.at, goal.yaw, goal.pitch ?? 0, goal.h, ...shift].map(v => v.toFixed(2)).join();
    if (key === this.lastGoal) {
      return;
    }
    const isFirst = !this.lastGoal;
    this.lastGoal = key;
    const { slide } = this;
    const from = slide.now[YAW];
    const to = packView({ ...goal, yaw: from + shortestTurn(goal.yaw - from) }); // the short way round
    if (isFirst || reducedMotion) {
      slide.jump(to);
      return;
    }
    const distance = Math.hypot(to[0] - slide.now[0], to[1] - slide.now[1], to[2] - slide.now[2]);
    const turn = Math.abs(to[YAW] - from);
    const seconds = this.slideTime(goal, distance, turn);
    const isQuiet = !state.dragging && !state.workout && !state.readiness;
    // a long way at close range: ease out a little on the way over
    const closest = Math.min(goal.h, closenessOf(slide.now));
    slide.go(to, seconds, isQuiet ? clamp((distance / closest - 0.55) * 16, 0, 16) : 0);
    if (isQuiet) {
      const zoom = Math.abs(to[5] - slide.now[5]);
      sound.cameraMoves(seconds, distance / 90 + turn / 110 + zoom / 90);
    }
    this.settleTime = 0;
  }

  private slideTime(goal: Goal, distance: number, turn: number): number {
    const { state, player } = this.app;
    const { workout, performance } = state;
    if (state.dragging) {
      return 0.2;
    }
    if (this.settleTime) {
      return this.settleTime;
    }
    if (workout) {
      return workout.isPulldown ? INTO_PULLDOWN * 0.94 : (goal.seconds ?? 1.9);
    }
    if (state.readiness > 0) {
      // on his way out: arrive when he does
      if (!performance?.movement.data.gym) {
        return OUT_OF_PULLDOWN;
      }
      return (state.open && performance.carriedFor) || clamp(player.secondsToStand(), 0.9, 3);
    }
    return clamp(0.78 + distance / 260 + turn / 270, 0.8, 1.5);
  }
}
