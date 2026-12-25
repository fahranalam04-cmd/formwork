// The page of one muscle: what it does, the sports that use it, and the lifts that train it.
import type { App } from '../app';
import { GYM_LIFTS } from '../data/lifts';
import { isMuscle, MUSCLES, type MuscleId } from '../data/muscles';
import { isSport } from '../data/sports';
import { PULLDOWN } from '../movement/pulldown-times';
import type { Target } from '../state';
import { find } from './dom';
import { SMALL } from './page-size';

/** More than six would not fit beside him. */
const LIFTS_SHOWN = 6;

/** On a small screen one of them shows at a time. */
export type List = 'lifts' | 'sports';

export class MusclePage {
  constructor(private readonly app: App) {
    addEventListener('resize', () => this.tuckSports());
  }

  open(target: Target, quietly = false): void {
    const { root, state, content, sheet, pointing, workoutPage, sound, studio, label, history } = this.app;
    const { part } = target;
    if (!isMuscle(part)) {
      return;
    }
    sheet.show(false, true);
    pointing.cancelTimer();
    if (state.workout) {
      workoutPage.leave();
    }
    if (!quietly) {
      sound.choose(state.pointer ? state.pointer[0] / studio.width : 0.75, part);
    }
    state.open = { part, side: target.face || target.side || 1 };
    state.spin = 0;
    state.pointed = null;
    state.closeUp = null;
    find(root, '.more').scrollTop = 0;
    label.keepLine();
    label.show(state.open);
    root.classList.add('open');
    root.classList.remove('hot');
    find(root, '.sports').innerHTML = this.sportsList(part);
    find(root, '.moves').innerHTML = this.liftsList(part);
    if (content.muscles[part].exercises.includes(PULLDOWN)) {
      this.app.pulldown.fetch();
    }
    find(root, '.count').textContent = `${MUSCLES.indexOf(part) + 1} of ${MUSCLES.length}`;
    this.tuckSports();
    history.sync();
  }

  /** Back to the whole of him. `focusSport`: the button on the front page he came from. */
  close(quietly = false, focusSport?: string): void {
    const { root, state, workoutPage, sound, label, pointing, history } = this.app;
    if (!state.open) {
      return;
    }
    if (state.workout) {
      workoutPage.leave();
      return;
    }
    const { part } = state.open;
    if (!quietly) {
      sound.back();
    }
    state.open = null;
    root.classList.remove('open');
    label.hide();
    pointing.readAgain();
    pointing.pointAt(null);
    history.sync();
    this.focusOnFront(focusSport ? `.plays [data-play="${focusSport}"]` : `.index [data-m="${part}"]`);
  }

  /** The muscle after this one (1) or before it (-1). */
  step(direction: 1 | -1): void {
    const { root, state } = this.app;
    if (!state.open) {
      return;
    }
    const wasInLists = find(root, '.more').contains(document.activeElement);
    const place = MUSCLES.indexOf(state.open.part) + direction + MUSCLES.length;
    this.open({ part: MUSCLES[place % MUSCLES.length], side: 1 });
    if (wasInLists) {
      // the list the keyboard was in has just been written again
      find(root, direction > 0 ? '.next' : '.prev').focus({ preventScroll: true });
    }
  }

  chooseList(list: List): void {
    const { root } = this.app;
    find(root, '.side').dataset.list = list;
    find(root, '.more').scrollTop = 0;
    root.querySelectorAll<HTMLElement>('.kinds button').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.list === list));
    });
  }

  private sportsList(part: MuscleId): string {
    const { content } = this.app;
    const items = content.muscles[part].sports.filter(isSport).map(sport => {
      const link = content.links.find(l => l.muscle === part && l.sport === sport);
      const words = `<b>${content.sports[sport].name}</b><span>${link?.why ?? ''}</span>`;
      const canBePlayed = link?.shown !== false;
      return canBePlayed ? `<li><button data-play="${sport}">${words}</button></li>` : `<li>${words}</li>`;
    });
    return items.join('') || '<li><span>No good evidence found yet for one sport over another.</span></li>';
  }

  private liftsList(part: MuscleId): string {
    const { content } = this.app;
    const items = content.muscles[part].exercises.slice(0, LIFTS_SHOWN).map(lift => {
      const { name, gear } = content.exercises[lift];
      const words = `<b>${name}</b><span>${gear}</span>`;
      const canBeShown = lift === PULLDOWN || GYM_LIFTS.has(lift);
      return canBeShown ? `<li><button data-lift="${lift}">${words}</button></li>` : `<li>${words}</li>`;
    });
    return items.join('');
  }

  /**
   * Sports that do not fit the window stand by name in one last line, so none is ever cut off. A phone scrolls
   * instead.
   */
  private tuckSports(): void {
    const { root, state } = this.app;
    const sports = [...root.querySelectorAll('.sports li')];
    sports.forEach(sport => sport.classList.remove('also'));
    if (!state.open || SMALL.matches) {
      return;
    }
    const list = find(root, '.sports');
    const box = find(root, '.more');
    const isTooLong = (): boolean =>
      list.getBoundingClientRect().bottom > box.getBoundingClientRect().bottom + 0.5;
    for (let i = sports.length - 1; i > 0 && isTooLong(); i--) {
      sports[i].classList.add('also');
    }
  }

  /** Puts the keyboard back on the button he came from. */
  private focusOnFront(selector: string): void {
    const { root, state, reducedMotion, controls, wayIn } = this.app;
    const wait = reducedMotion ? 0 : 240; // the list is on screen again by then; before that it takes no focus
    setTimeout(() => {
      const active = document.activeElement;
      const isElsewhere = active && active !== document.body && !find(root, '.side').contains(active);
      if (state.open || wayIn.isRunning || isElsewhere) {
        return;
      }
      controls.focusQuietly(root.querySelector<HTMLElement>(selector));
    }, wait);
  }
}
