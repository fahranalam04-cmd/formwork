import type { App } from '../app';

/** Pixels it has to move to count as moved. */
const MOVED = 4;

/**
 * A mouse left lying where the Enter button was says nothing about what somebody wants to see. The page listens to
 * it only once it moves.
 */
export class StillMouse {
  private last: [x: number, y: number] | null = null;
  /** where it was left lying, or null when it is listened to */
  private lying: [x: number, y: number] | null = null;

  constructor(app: App) {
    // "true": before anything else on the page hears about it
    addEventListener('pointermove', event => this.moved(event, app.root), true);
  }

  get isIgnored(): boolean {
    return this.lying !== null;
  }

  ignoreUntilMoved(): void {
    this.lying = this.last;
  }

  private moved(event: PointerEvent, root: HTMLElement): void {
    this.last = [event.clientX, event.clientY];
    if (!this.lying) {
      return;
    }
    if (Math.hypot(event.clientX - this.lying[0], event.clientY - this.lying[1]) < MOVED) {
      event.stopImmediatePropagation();
      return;
    }
    this.lying = null;
    // it was already on this name, so the browser will not say "enter" again
    const name = event.target instanceof Element && event.target.closest('.index button');
    if (name && root.contains(name)) {
      name.dispatchEvent(new PointerEvent('pointerenter', { pointerType: event.pointerType }));
    }
  }
}
