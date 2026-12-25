// The mouse or a finger on the picture itself: pointing, pressing a muscle, and turning him.
import type { App } from '../app';
import { GRIP, targetOf } from './pointing';

/** Pixels before a press counts as turning him, and degrees he turns for each pixel. */
const TURN_STARTS = 6;
const DEGREES_PER_PIXEL = 0.35;

export class Hand {
  /** where the button went down, and how he was turned then */
  private down: { x: number; yaw: number } | null = null;
  private readonly canvas: HTMLCanvasElement;

  constructor(private readonly app: App) {
    this.canvas = app.studio.renderer.domElement;
    const { canvas } = this;
    canvas.addEventListener('pointermove', event => this.move(event));
    canvas.addEventListener('pointerdown', event => this.press(event));
    canvas.addEventListener('pointerup', event => this.release(event));
    canvas.addEventListener('pointercancel', event => this.release(event));
    canvas.addEventListener('pointerleave', event => this.leave(event));
  }

  private placeOf(event: PointerEvent): [x: number, y: number] {
    const box = this.canvas.getBoundingClientRect();
    return [event.clientX - box.left, event.clientY - box.top];
  }

  private press(event: PointerEvent): void {
    const { state, camera, pointing } = this.app;
    const [x] = this.placeOf(event);
    this.down = { x, yaw: state.open ? state.spin : camera.front.yaw };
    pointing.isPressed = true;
    this.canvas.setPointerCapture(event.pointerId);
  }

  private move(event: PointerEvent): void {
    const { state, studio, pointing, loop } = this.app;
    const [x, y] = this.placeOf(event);
    const isTouch = event.pointerType === 'touch';
    pointing.isOver = true;
    if (!isTouch) {
      state.mouse = [x / studio.width, y / studio.height];
    }
    if (this.down) {
      this.turn(x - this.down.x, this.down.yaw);
    } else if (!isTouch) {
      state.pointer = [x, y];
      loop.wake();
    }
  }

  private turn(distance: number, from: number): void {
    const { root, state, camera, pointing, label } = this.app;
    if (!state.dragging && Math.abs(distance) > TURN_STARTS) {
      state.dragging = true;
      root.classList.add('drag');
      pointing.cancelTimer();
      state.pointed = state.closeUp = null;
      if (!state.open) {
        label.hide();
      }
    }
    if (!state.dragging) {
      return;
    }
    const yaw = from - distance * DEGREES_PER_PIXEL;
    if (state.open) {
      state.spin = yaw;
    } else {
      camera.front.yaw = yaw;
    }
  }

  private release(event: PointerEvent): void {
    const { root, state, pointing } = this.app;
    if (!this.down) {
      return;
    }
    const wasTurning = state.dragging;
    this.down = null;
    pointing.isPressed = false;
    state.dragging = false;
    root.classList.remove('drag');
    if (wasTurning || event.type === 'pointercancel') {
      state.pointer = null;
    } else if (!state.workout && !state.readiness) {
      this.pick(this.placeOf(event), event.pointerType === 'touch');
    }
  }

  /** He was pressed, or the dark beside him. */
  private pick([x, y]: [number, number], isTouch: boolean): void {
    const { state, picker, pointing, musclePage } = this.app;
    const isOnWords = pointing.isOnWords(x);
    const parts = isOnWords ? [] : picker.near(x, y, GRIP + 4);
    const nearest = parts.length ? targetOf(parts[0]) : null;
    if (state.open) {
      const { part } = state.open;
      if (isOnWords) {
        return;
      }
      if (!nearest) {
        musclePage.close();
      } else if (!parts.some(found => found.part === part)) {
        musclePage.open(nearest);
      }
      return;
    }
    const named = state.pointed ?? state.closeUp;
    const isOnNamed = named && parts.some(found => found.part === named.part);
    state.pointer = [x, y];
    pointing.hasRead([x, y]);
    if (isTouch && !(nearest && isOnNamed)) {
      pointing.pointAt(nearest); // a finger names a muscle first, and opens it the second time
    } else if (isOnNamed) {
      musclePage.open(named);
    } else if (nearest) {
      musclePage.open(nearest);
    }
  }

  private leave(event: PointerEvent): void {
    const { state, pointing } = this.app;
    if (event.pointerType === 'touch') {
      return; // a finger always leaves; the muscle should stay
    }
    pointing.isOver = false;
    state.pointer = null;
    pointing.readAgain();
    if (!this.down && !state.open && !state.pointed?.fromList) {
      pointing.pointAt(null);
    }
  }
}
