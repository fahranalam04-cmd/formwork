// Every button and key of the page, and what it does. (The picture itself is in hand.ts, the strip under a movement
// in ui/player-controls.ts.)
import type { App } from '../app';
import { GYM_LIFTS } from '../data/lifts';
import type { MuscleId } from '../data/muscles';
import { musclesOf } from '../data/sports';
import type { Target } from '../state';
import { around, find, wait } from '../ui/dom';
import type { List } from '../ui/muscle-page';
import type { Tab } from '../ui/sheet';

/** Milliseconds: the second half of a double click must not press what has come up under the pointer. */
const DOUBLE_CLICK = 400;
/** Milliseconds the way in waits for its sounds. The ones that come later join in. */
const SOUND_PATIENCE = 2500;

export class Controls {
  /** the page itself moves the focus right now, so nothing should be pointed at */
  private isQuiet = false;
  /** Escape was pressed while the way in still waited for its sounds */
  private wantsToSkip = false;

  constructor(private readonly app: App) {
    this.wireNames();
    this.wireWorkouts();
    this.wireSteps();
    this.wireSheet();
    this.wireWayIn();
    addEventListener('keydown', event => this.press(event));
  }

  private onClick(selector: string, action: () => void): void {
    find(this.app.root, selector).addEventListener('click', action);
  }

  focusQuietly(element: HTMLElement | null): void {
    this.isQuiet = true;
    element?.focus({ preventScroll: true });
    this.isQuiet = false;
  }

  /** The list of muscles: pointing at a name is the same as pointing at the muscle. */
  private wireNames(): void {
    const { root, wayIn, stillMouse, pointing, musclePage } = this.app;
    const list = find(root, '.index');
    for (const name of list.querySelectorAll<HTMLElement>('button')) {
      const target: Target = { part: name.dataset.m as MuscleId, side: 1, fromList: true };
      name.addEventListener('pointerenter', event => {
        if (event.pointerType !== 'touch' && !stillMouse.isIgnored && !wayIn.isRunning) {
          pointing.pointAt(target);
        }
      });
      name.addEventListener('focus', () => {
        if (!this.isQuiet && name.matches(':focus-visible')) {
          pointing.pointAt(target);
        }
      });
      name.addEventListener('click', event => {
        musclePage.open(target);
        const isByKeyboard = !event.detail && event.isTrusted;
        if (isByKeyboard) {
          find(root, '.tag .name').focus({ preventScroll: true });
        }
      });
    }
    list.addEventListener('pointerleave', () => pointing.pointAt(null));
    list.addEventListener('focusout', event => {
      if (!list.contains(event.relatedTarget as Node | null)) {
        pointing.pointAt(null);
      }
    });
  }

  /** Buttons that open a lift or a sport, or light another muscle of it. They come and go, so the page listens. */
  private wireWorkouts(): void {
    const { root, state, content, sound, movements, musclePage, workoutPage } = this.app;
    root.addEventListener('click', event => {
      const byKeyboard = event.detail === 0;
      const lift = around(event, '[data-lift]');
      const sport = around(event, '[data-play]');
      const light = around(event, '[data-light]');
      if (lift) {
        workoutPage.openLift(lift.dataset.lift!, { button: lift, byKeyboard });
      }
      if (light && state.workout?.isSport && light.dataset.light !== state.workout.main) {
        const muscle = light.dataset.light as MuscleId;
        workoutPage.light(muscle);
        sound.nameAppears(muscle);
      }
      if (sport) {
        const id = sport.dataset.play!;
        const fromFront = !!sport.closest('.plays');
        if (fromFront) {
          musclePage.open({ part: musclesOf(content, id)[0].muscle, side: 1 }, true);
        }
        workoutPage.openSport(id, { button: sport, byKeyboard, fromFront });
      }
    });
    // the pointer is on a button: that movement is probably next, so it is fetched already
    root.addEventListener('pointerover', event => {
      const { play, lift } = around(event, '[data-play],[data-lift]')?.dataset ?? {};
      const id = play ?? (lift && GYM_LIFTS.has(lift) ? lift : undefined);
      if (id && event.pointerType !== 'touch' && !state.workout) {
        movements.fetch(id);
      }
    });
    this.onClick('.unlift', () => workoutPage.leave());
  }

  private wireSteps(): void {
    const { root, camera, musclePage, workoutPage, sound } = this.app;
    this.onClick('.back', () => musclePage.close());
    for (const button of root.querySelectorAll<HTMLElement>('.kinds button')) {
      button.addEventListener('click', () => {
        musclePage.chooseList(button.dataset.list as List);
        sound.nameAppears(button.dataset.list === 'sports' ? 'chest' : 'quads');
      });
    }
    this.onClick('.prev', () => musclePage.step(-1));
    this.onClick('.next', () => musclePage.step(1));
    this.onClick('.turn', () => {
      camera.front.yaw += 180;
    });
    // these buttons come back where "Back to lats" was
    find(root, '.step').addEventListener(
      'click',
      event => {
        const isWithMouse = event.detail > 0;
        if (isWithMouse && performance.now() - workoutPage.closedAt < DOUBLE_CLICK) {
          event.stopPropagation();
        }
      },
      true,
    );
  }

  private wireSheet(): void {
    const { root, state, sheet, sound } = this.app;
    for (const button of root.querySelectorAll<HTMLElement>('.tabs button')) {
      button.addEventListener('click', () => {
        sheet.chooseTab(button.dataset.tab as Tab);
        sound.nameAppears(button.dataset.tab === 'sports' ? 'chest' : 'quads');
      });
    }
    this.onClick('.watch', () => {
      sheet.show(true);
      sound.nameAppears('chest');
    });
    this.onClick('.shutlist', () => sheet.show(false));
    root.addEventListener('click', event => {
      if (state.sheetOpen && event.target === root) {
        sheet.show(false);
      }
    });
  }

  private wireWayIn(): void {
    const { root, wayIn, sound } = this.app;
    const withSound = find(root, '.go');
    // whoever comes near the button will probably press it, so the sounds are already on their way
    withSound.addEventListener('pointerenter', () => sound.load().catch(() => null), { once: true });
    withSound.addEventListener('click', () => void this.enterWithSound(withSound));
    this.onClick('.hush', () => wayIn.enter(false));
    this.onClick('.skip', () => wayIn.skip());
  }

  /** The first plates should not land in silence, but a slow connection should not hold him up for long either. */
  private async enterWithSound(button: HTMLElement): Promise<void> {
    const { wayIn, sound } = this.app;
    const slow = setTimeout(() => (button.textContent = 'Loading the sound'), 150);
    this.wantsToSkip = false;
    const hasFailed = await Promise.race([sound.wake().then(desk => !desk), wait(SOUND_PATIENCE)]);
    clearTimeout(slow);
    wayIn.enter(!hasFailed); // without its sounds he still comes together
    if (this.wantsToSkip) {
      wayIn.skip();
    }
  }

  private press({ key }: KeyboardEvent): void {
    const { state, wayIn, sheet, musclePage } = this.app;
    if (key === 'Escape' && wayIn.isRunning) {
      this.wantsToSkip = true;
      wayIn.skip();
    } else if (key === 'Escape' && state.sheetOpen) {
      sheet.show(false);
    } else if (key === 'Escape') {
      musclePage.close(); // which closes a lift first, if one is open
    } else if (state.open && !state.workout) {
      if (key === 'ArrowRight') {
        musclePage.step(1);
      } else if (key === 'ArrowLeft') {
        musclePage.step(-1);
      }
    }
  }
}
