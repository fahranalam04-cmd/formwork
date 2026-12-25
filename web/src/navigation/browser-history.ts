// The browser's own Back button: it goes one step out at a time, and never off the page while something is open.
import type { App } from '../app';
import { MUSCLES } from '../data/muscles';
import { musclesOf } from '../data/sports';
import { type Address, readAddress, writeAddress } from './addresses';

const SITE_NAME = document.title;

export class BrowserHistory {
  private readonly site = document.documentElement.dataset.site;
  /** how many steps of ours the browser has: 0 the front page, 1 a muscle, 2 a lift */
  private steps: number = history.state?.depth ?? 0;
  /** the browser is on its way to another step, or we are following it there */
  private isMoving = false;

  constructor(private readonly app: App) {
    addEventListener('popstate', () => this.browserMoved());
  }

  /** What the address bar asks for. */
  get asked(): Address | null {
    const { site } = this;
    return readAddress(site ? location.pathname.slice(site.length) : location.hash.slice(2));
  }

  /** The front page goes into the browser's history first, so that Back leads there. */
  startFromFront(): void {
    history.replaceState(null, '', this.site ?? location.pathname + location.search);
  }

  /** A link to something we do not have opens the front page, so the address says that too. */
  dropUnknownAddress(): void {
    const front = this.write();
    if (!this.asked && location.href !== new URL(front, location.href).href) {
      history.replaceState(history.state, '', front);
    }
  }

  /** Brings the browser's steps, the address and the title up to date with what is open. */
  sync(): void {
    if (this.isMoving) {
      return;
    }
    const wanted = this.stepsWanted();
    if (wanted < this.steps) {
      this.isMoving = true;
      history.go(wanted - this.steps); // answers with "popstate"
      return;
    }
    try {
      while (this.steps < wanted) {
        this.steps++;
        const isPassing = this.steps < wanted; // the muscle on the way to a lift
        history.pushState({ depth: this.steps }, '', this.write(isPassing));
      }
      const address = this.write();
      if (location.href !== new URL(address, location.href).href) {
        history.replaceState({ depth: this.steps }, '', address);
      }
    } catch {
      // too many at once, or a frame without an address: some browsers refuse
    }
    this.writeTitle();
  }

  /** Straight to an address: a link somebody sent, or the browser's Forward. */
  follow(address: Address): void {
    const { state, content, musclePage, workoutPage } = this.app;
    if (state.workout) {
      workoutPage.leave();
    }
    if (address.kind === 'muscle') {
      musclePage.open({ part: address.id, side: 1 }, true);
      return;
    }
    if (address.kind === 'lift') {
      const lift = content.exercises[address.id];
      if (!state.open || !content.muscles[state.open.part].exercises.includes(address.id)) {
        const candidates = [...lift.main, ...lift.helps, ...MUSCLES];
        const part = candidates.find(m => content.muscles[m]?.exercises.includes(address.id)) ?? lift.main[0];
        musclePage.open({ part, side: 1 }, true);
      }
      workoutPage.openLift(address.id);
      return;
    }
    const muscles = musclesOf(content, address.id);
    const fromFront = !muscles.some(link => link.muscle === state.open?.part);
    if (fromFront) {
      musclePage.open({ part: muscles[0].muscle, side: 1 }, true);
    }
    workoutPage.openSport(address.id, { fromFront });
  }

  private stepsWanted(): number {
    const { workout, open, sheetOpen } = this.app.state;
    if (workout && !workout.fromFront) {
      return 2;
    }
    return open || sheetOpen ? 1 : 0;
  }

  private browserMoved(): void {
    const { state, workoutPage, musclePage, sheet } = this.app;
    const asked = this.asked;
    this.steps = history.state?.depth ?? 0;
    if (this.isMoving) {
      this.isMoving = false; // we asked for this move ourselves
    } else {
      this.isMoving = true;
      if (this.steps < this.stepsWanted()) {
        if (state.workout) {
          workoutPage.leave();
        }
        if (state.open && this.steps < 1) {
          musclePage.close();
        }
        if (state.sheetOpen) {
          sheet.show(false);
        }
      }
      if (asked && (this.steps > this.stepsWanted() || !history.state)) {
        this.follow(asked);
      }
      this.isMoving = false;
    }
    this.sync();
  }

  private write(onlyMuscle = false): string {
    const { workout, open } = this.app.state;
    let address: Address | null = open ? { kind: 'muscle', id: open.part } : null;
    if (workout && !onlyMuscle) {
      address = { kind: workout.isSport ? 'sport' : 'lift', id: workout.id } as Address;
    }
    return writeAddress(address, this.site, location.pathname + location.search);
  }

  private writeTitle(): void {
    const { state, content } = this.app;
    const { workout, open } = state;
    let name = open ? content.muscles[open.part].name : '';
    if (workout) {
      name = (workout.isSport ? content.sports : content.exercises)[workout.id].name;
    }
    document.title = name ? `${name} · ${SITE_NAME}` : SITE_NAME;
  }
}
