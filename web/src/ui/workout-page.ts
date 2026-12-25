// The page of one lift or one sport: opening it, what is written there, and going back.
import type { App } from '../app';
import { GYM_LIFTS } from '../data/lifts';
import type { MuscleId } from '../data/muscles';
import { HONEST_NOTES, isSport, MOMENTS, musclesOf, SHOWN_SPEED } from '../data/sports';
import { PULLDOWN } from '../movement/pulldown-times';
import type { Workout } from '../state';
import { find } from './dom';

interface OpeningOptions {
  /** the button that was pressed: its name slides up and becomes the title */
  button?: HTMLElement | null;
  /** it was pressed with the keyboard, so the next focus has to be visible */
  byKeyboard?: boolean;
  /** opened from the list on the front page */
  fromFront?: boolean;
}

/** Milliseconds before the page says that a movement is still loading. */
const PATIENCE = 1200;

export class WorkoutPage {
  /** when the last workout was closed (see input/controls.ts) */
  closedAt = -1e9;

  constructor(private readonly app: App) {}

  openLift(id: string, { button, byKeyboard }: OpeningOptions = {}): void {
    const { root, state, content, movements, pulldown, strip } = this.app;
    const isPulldown = id === PULLDOWN;
    if (state.workout || !state.open || !(isPulldown || GYM_LIFTS.has(id))) {
      return;
    }
    if (isPulldown) {
      pulldown.fetch();
    } else {
      movements.fetch(id);
    }
    const words = content.exercises[id];
    const buttonBox = button?.querySelector('b')?.getBoundingClientRect();
    const { part } = state.open;
    const all = [...words.main, ...words.helps];
    const main = all.includes(part) ? part : words.main[0];
    const helps = all.filter(m => m !== main);
    state.workout = makeWorkout({ id, isPulldown, main, helps, own: words.main, speed: this.startSpeed });
    if (isPulldown) {
      strip.showPulldown();
    } else {
      strip.show(id);
    }
    this.app.sound.choose(0.75);
    state.spin = 0;
    pulldown.restart();
    root.classList.add('lifting');
    find(root, '.lift .name').textContent = words.name;
    find(root, '.lift .does').textContent = words.note ? `${words.cue} ${words.note}` : words.cue;
    find(root, '.lift ol').innerHTML = words.how.map(step => `<li>${step}</li>`).join('');
    this.nameBack(content.muscles[part].name.toLowerCase());
    this.markStep(0);
    this.finishOpening(id, buttonBox, byKeyboard);
  }

  openSport(id: string, { button, byKeyboard, fromFront = false }: OpeningOptions = {}): void {
    const { root, state, content, movements, sound, strip } = this.app;
    if (state.workout || !state.open || !isSport(id)) {
      return;
    }
    movements.fetch(id);
    const links = musclesOf(content, id);
    const buttonBox = button?.querySelector('b')?.getBoundingClientRect();
    const { part } = state.open;
    const muscles = links.map(link => link.muscle);
    const main = muscles.includes(part) ? part : muscles[0];
    const helps = muscles.filter(m => m !== main);
    state.workout = makeWorkout({ id, isSport: true, fromFront, main, helps, speed: this.startSpeed });
    sound.choose(0.75);
    sound.enterPlace(id);
    state.spin = 0;
    root.classList.add('lifting', 'playing');
    find(root, '.lift .name').textContent = content.sports[id].name;
    find(root, '.lift .does').textContent = '';
    find(root, '.lift ol').innerHTML = links
      .map(({ muscle, why }) => {
        const name = content.muscles[muscle].name;
        return `<li><button data-light="${muscle}"><b>${name}</b><span>${why}</span></button></li>`;
      })
      .join('');
    this.light(main);
    this.nameBack(fromFront ? 'the body' : content.muscles[part].name.toLowerCase());
    strip.show(id);
    this.finishOpening(id, buttonBox, byKeyboard);
  }

  /** Where Back leads. A narrow page has no room for that and only says "Back". */
  private nameBack(to: string): void {
    find(this.app.root, '.unlift').innerHTML = `Back<span class="wide"> to ${to}</span>`;
  }

  private get startSpeed(): number {
    return this.app.playerControls.isSlow ? 0.5 : 1;
  }

  private finishOpening(id: string, buttonBox: DOMRect | undefined, byKeyboard = false): void {
    const { root, history, playerControls, reducedMotion, loop } = this.app;
    this.expect(id);
    history.sync();
    if (buttonBox && !reducedMotion) {
      growIntoTitle(find(root, '.lift .name'), buttonBox);
    }
    playerControls.update();
    find(root, '.hold').focus({ preventScroll: true, focusVisible: byKeyboard } as FocusOptions);
    loop.wake();
  }

  /** Back out of it, at any moment. */
  leave(): void {
    const { root, state, reducedMotion, player, pulldown, sound, cues, strip } = this.app;
    const { workout, performance } = state;
    if (!workout) {
      return;
    }
    const { id, isSport: wasSport, isPulldown, fromFront } = workout;
    const isFarFromStanding = isPulldown
      ? state.readiness > 0
      : performance?.movement.id === id && performance.movement.isFarFromStanding;
    const goesDark = !reducedMotion && isFarFromStanding;
    if (goesDark) {
      player.darken(isPulldown);
      root.classList.add('clearing');
    }
    if (goesDark || wasSport) {
      sound.hush(0.45);
    }
    if (isPulldown) {
      sound.liftSound('leave', 0, pulldown.pull);
    } else if (performance?.movement.data.gym && cues.voiceOf(performance.movement).isBig) {
      sound.liftSound('leave');
    }
    sound.back();
    sound.enterPlace(null);
    this.closedAt = window.performance.now();
    state.workout = null;
    state.spin = 0;
    root.classList.remove('lifting', 'playing');
    if (!isPulldown) {
      setTimeout(() => {
        if (!state.workout) {
          strip.showPulldown(); // by now it has faded out
        }
      }, 350);
    }
    if (fromFront) {
      this.app.musclePage.close(true, id);
      return;
    }
    const cameFrom = wasSport ? `.sports [data-play="${id}"]` : `.moves [data-lift="${id}"]`;
    root.querySelector<HTMLElement>(cameFrom)?.focus({ preventScroll: true });
    this.app.history.sync();
  }

  /** Lights another muscle of the sport that is open. */
  light(muscle: MuscleId): void {
    const { root, state, content, loop } = this.app;
    const { workout } = state;
    if (!workout?.isSport) {
      return;
    }
    workout.main = muscle;
    workout.helps = musclesOf(content, workout.id)
      .map(link => link.muscle)
      .filter(other => other !== muscle);
    root.querySelectorAll<HTMLElement>('.lift [data-light]').forEach(button => {
      const isLit = button.dataset.light === muscle;
      button.parentElement?.classList.toggle('on', isLit);
      button.setAttribute('aria-pressed', String(isLit));
    });
    loop.wake();
  }

  /** Marks the written step he is doing. */
  markStep(step: number): void {
    this.app.root.querySelectorAll('.lift li').forEach((item, i) => item.classList.toggle('on', i === step));
  }

  /** What is shown of a sport and how fast, with where it comes from. */
  describeSport(workout: Workout, isSlow: boolean): void {
    const { root, content } = this.app;
    if (!isSport(workout.id)) {
      return;
    }
    const percent = SHOWN_SPEED[workout.id] * (isSlow ? 0.5 : 1);
    const speed = percent === 100 ? 'full' : `${Math.round(percent)}%`;
    const moment = MOMENTS[workout.id] ?? content.sports[workout.id].moment;
    const note = HONEST_NOTES[workout.id] ?? '';
    find(root, '.lift .does').textContent = `${moment}, shown at ${speed} speed.${note}`;
  }

  // ---- when a movement does not come

  say(message: string): void {
    find(this.app.root, '.stall').textContent = message;
  }

  /** Says so when a movement takes long to load. */
  private expect(id: string): void {
    const { root, state } = this.app;
    this.say('');
    setTimeout(() => {
      const { workout } = state;
      if (workout?.id === id && !workout.hasBegun && !find(root, '.stall').textContent) {
        this.say('Loading the movement.');
      }
    }, PATIENCE);
  }

  didNotLoad(id: string, error: Error): void {
    const { state } = this.app;
    console.warn('no movement:', id, error.message);
    const isPlayingIt = state.performance?.movement.id === id;
    if (state.workout?.id === id && !isPlayingIt) {
      this.say('This movement did not load. Go back and open it again.');
    }
  }
}

function makeWorkout(given: Pick<Workout, 'id' | 'main' | 'helps'> & Partial<Workout>): Workout {
  return {
    isSport: false,
    isPulldown: false,
    fromFront: false,
    own: [],
    hasBegun: false,
    paused: false,
    seek: null,
    speed: 1,
    flowRate: 1,
    work: 0.3,
    ...given,
  };
}

/** The name that was pressed slides up and becomes the title. */
function growIntoTitle(title: HTMLElement, from: DOMRect): void {
  const to = title.getBoundingClientRect();
  const [x, y] = [from.left - to.left, from.top - to.top];
  title.animate(
    [
      { transform: `translate(${x}px,${y}px) scale(${from.height / to.height})`, opacity: 1 },
      { transform: 'none', opacity: 1 },
    ],
    { duration: 1050, easing: 'cubic-bezier(.65,0,.2,1)', fill: 'backwards' },
  );
}
