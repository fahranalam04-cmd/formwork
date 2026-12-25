// Pointing at him: which muscle is under the pointer, naming it, and moving in on it once the pointer rests.
import type { App } from '../app';
import { sideOf } from '../camera/framing';
import type { Found } from '../figure/picker';
import type { Target } from '../state';

/** Milliseconds a pointer must rest before the camera follows it: the first time, and when it is already close. */
const REST_FIRST = 130;
const REST_NEXT = 110;
/** Milliseconds before the camera goes back after the pointer has left him. */
const REST_LEAVE = 320;
/** Pixels the pointer must move before the picture is read again. */
const STEP = 6;
/** Pixels past an edge before the next muscle takes over. */
export const GRIP = 8;

/** What was found under the pointer, as something to point at. */
export const targetOf = ({ part, side }: Found): Target => ({
  part,
  side: sideOf(part, side),
  face: side || 1,
});
const isSame = (a: Found, b: Found): boolean =>
  a.part === b.part && (!a.side || !b.side || a.side === b.side);

export class Pointing {
  private timer = 0;
  /** where the picture was read last, in pixels */
  private lastRead: [number, number] | null = null;
  private isReading = false;
  private wasMoving = false;
  /** the pointer is on the picture */
  isOver = false;
  /** a button is down on the picture */
  isPressed = false;

  constructor(private readonly app: App) {}

  cancelTimer(): void {
    clearTimeout(this.timer);
  }

  /** Look again, even if the pointer has not moved. */
  readAgain(): void {
    this.lastRead = null;
  }
  hasRead(place: [number, number]): void {
    this.lastRead = place;
  }

  /** When the camera comes to rest and nothing is named yet, what is under a still pointer is read once more. */
  cameraMoves(isMoving: boolean): void {
    const { pointed, closeUp } = this.app.state;
    if (this.wasMoving && !isMoving && !pointed && !closeUp) {
      this.readAgain();
    }
    this.wasMoving = isMoving;
  }

  /** The dark half of the page, where the words are: nothing there can be pointed at. */
  isOnWords(x: number): boolean {
    return !this.app.state.phone && x > this.app.studio.width * 0.51;
  }

  /** Points at a part, or at nothing. */
  pointAt(target: Target | null): void {
    const { state, framing, label, loop } = this.app;
    const { pointed } = state;
    if (state.open || (!target && !pointed)) {
      return;
    }
    if (target && pointed && target.part === pointed.part && target.side === pointed.side) {
      if (!!target.fromList === !!pointed.fromList) {
        return;
      }
    }
    this.cancelTimer();
    if (!target) {
      state.pointed = null;
      this.timer = window.setTimeout(
        () => {
          state.closeUp = null;
          label.hide();
        },
        state.closeUp ? REST_LEAVE : 120,
      );
      return;
    }
    const now: Target = { ...target };
    if (now.fromList) {
      now.view = framing.muscle(now.part, 1, 1.3);
    }
    state.pointed = now;
    label.show(now);
    // working out a view is the costly part: it waits until the pointer rests
    this.timer = window.setTimeout(
      async () => {
        if (state.pointed !== now) {
          return;
        }
        if (!now.view) {
          const view = await framing.moveIn(now);
          if (state.pointed !== now) {
            return;
          }
          now.view = view;
          void label.findDot(now);
        }
        state.closeUp = now;
        loop.wake();
      },
      state.closeUp ? REST_NEXT : REST_FIRST,
    );
  }

  /**
   * Reads what is under the pointer in the picture as it is on screen now, but only when the pointer has moved: a
   * name must not change just because the camera is moving under a still pointer.
   */
  look(): void {
    const { state, picker, loop } = this.app;
    const { pointer } = state;
    if (!pointer || state.open || this.isPressed || !this.isOver || state.readiness > 0 || this.isReading) {
      return;
    }
    const [x, y] = pointer;
    const last = this.lastRead;
    if (last && Math.hypot(x - last[0], y - last[1]) < (state.pointed && state.closeUp ? STEP : 1)) {
      return;
    }
    this.lastRead = [x, y];
    if (this.isOnWords(x)) {
      this.found([]);
      return;
    }
    this.isReading = true;
    void picker.nearSoon(x, y, GRIP).then(parts => {
      this.isReading = false;
      if (state.pointer && !state.open && !this.isPressed && this.isOver && !state.readiness) {
        this.found(parts);
      }
      loop.wake();
    });
  }

  private found(parts: Found[]): void {
    const { state, label } = this.app;
    const { closeUp, pointed } = state;
    const nearest: Found | undefined = parts[0];
    if (closeUp && parts.some(part => isSame(closeUp, part))) {
      // still on it, or only just past its edge
      if (pointed !== closeUp && (!pointed || isSame(closeUp, nearest))) {
        this.cancelTimer();
        state.pointed = closeUp;
        label.show(closeUp);
      }
      return;
    }
    if (pointed && !pointed.fromList && nearest && isSame(pointed, nearest)) {
      return;
    }
    this.pointAt(nearest ? targetOf(nearest) : null);
  }
}
