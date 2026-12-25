// Stopping him, slowing him down, and pulling him to any moment by hand.
import type { App } from '../app';
import { find } from './dom';

export class PlayerControls {
  /** half speed stays on from one movement to the next */
  isSlow = false;
  private isHolding = false;
  private timer = 0;

  constructor(private readonly app: App) {
    const { root, sound, loop } = app;
    const strip = find(root, '.pace');
    find(root, '.hold').addEventListener('click', () => this.pause());
    find(root, '.slow').addEventListener('click', () => {
      this.isSlow = !this.isSlow;
      sound.nameAppears(this.isSlow ? 'quads' : 'chest');
      this.update();
      loop.wake();
    });
    strip.addEventListener('pointerdown', () => {
      this.isHolding = true;
      clearTimeout(this.timer);
    });
    for (const event of ['pointerup', 'pointercancel']) {
      strip.addEventListener(event, () => {
        this.isHolding = false;
        this.letGoAfter(200);
      });
    }
    strip.addEventListener('input', event => {
      const { workout } = app.state;
      if (!workout) {
        return;
      }
      if (!this.isHolding && !workout.paused) {
        this.pause(true); // moved with the arrow keys: he stays where you put him
      }
      this.pullTo(Number((event.target as HTMLInputElement).value));
      if (!this.isHolding) {
        this.letGoAfter(280);
      }
    });
    addEventListener('keydown', event => {
      const isOnControl = event.target instanceof Element && event.target.closest('button, input, a, dialog');
      if (app.state.workout && event.code === 'Space' && !isOnControl) {
        event.preventDefault();
        this.pause();
      }
    });
  }

  /** Brings the buttons, and the line about the speed, up to date. */
  update(): void {
    const { root, state, workoutPage } = this.app;
    const { workout } = state;
    if (!workout) {
      return;
    }
    const hold = find(root, '.hold');
    hold.textContent = workout.paused ? 'Play' : 'Pause';
    hold.setAttribute('aria-pressed', String(workout.paused));
    find(root, '.slow').setAttribute('aria-pressed', String(this.isSlow));
    if (workout.isSport) {
      workoutPage.describeSport(workout, this.isSlow);
    }
  }

  private pause(on?: boolean): void {
    const { state, sound, loop } = this.app;
    const { workout } = state;
    if (!workout) {
      return;
    }
    workout.paused = on ?? !workout.paused;
    if (workout.paused) {
      sound.hush(0.25);
    }
    sound.nameAppears(workout.paused ? 'quads' : 'chest');
    this.update();
    loop.wake();
  }

  private pullTo(place: number): void {
    const { state, sound, loop } = this.app;
    if (!state.workout) {
      return;
    }
    if (state.workout.seek === null) {
      sound.hush(0.2);
    }
    state.workout.seek = place;
    loop.wake();
  }

  private letGoAfter(milliseconds: number): void {
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      const { state, loop } = this.app;
      if (state.workout && state.workout.seek !== null) {
        state.workout.seek = null;
        if (state.performance) {
          // the sounds between the old place and this one are not played after all
          state.performance.heardUpTo = state.performance.time;
        }
        loop.wake();
      }
    }, milliseconds);
  }
}
