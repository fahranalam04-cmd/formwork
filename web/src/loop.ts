// Asks the browser for the next picture, and decides how often. What happens in a picture is in picture.ts.
import type { App } from './app';
import { clamp } from './maths/numbers';
import { drawPicture } from './picture';

/** Milliseconds between two pictures: more than about 80 a second would only warm the machine. */
const FASTEST = 12;
/** While nothing moves but the dust, a picture this often is enough. */
const RESTING = 30;
/** The longest step in seconds: after a hiccup he goes on where he was, instead of jumping ahead. */
const LONGEST_STEP = 0.05;

/** A machine that needs longer than this for a picture gets fewer pixels to draw. */
const TOO_SLOW = 26;
const FEWEST_PIXELS = 0.7;
const FEWER = 0.82;
const MEASURED = 50;

export class Loop {
  private hasStarted = false;
  private isQueued = false;
  private isOnScreen = true;
  /** when the last picture was drawn, or 0 after a break */
  private last = 0;
  private pause = 0;
  private durations: number[] = [];
  /** the checks and the films turn the clock by hand */
  private filmClock: number | null = null;

  constructor(private readonly app: App) {
    new IntersectionObserver(([page]) => {
      this.isOnScreen = page.isIntersecting;
      if (this.isOnScreen) {
        this.last = 0;
        requestAnimationFrame(now => this.tick(now));
      }
    }).observe(app.root);
    document.addEventListener('visibilitychange', () => {
      this.last = 0;
      this.wake();
    });
  }

  /** The page's own clock, in milliseconds. */
  now(): number {
    return this.filmClock ?? performance.now();
  }

  get isResting(): boolean {
    return this.pause > 0;
  }

  start(): void {
    this.hasStarted = true;
    this.wake();
  }

  stop(): void {
    this.isOnScreen = false;
  }

  /** The next picture counts as the first one after a break. */
  forgetTime(): void {
    this.last = 0;
  }

  /** Something changed: draw a picture soon. */
  wake(): void {
    if (this.hasStarted && this.filmClock === null && !this.isQueued) {
      this.isQueued = true;
      requestAnimationFrame(now => this.tick(now));
    }
  }

  /** One picture, so many milliseconds after the last one, however long it really takes. */
  film(milliseconds: number): void {
    this.filmClock = this.now() + milliseconds;
    this.pause = 0;
    this.tick(this.filmClock);
  }

  private tick(now: number): void {
    if (!this.hasStarted) {
      return;
    }
    this.isQueued = false;
    if (!this.isOnScreen || document.hidden) {
      if (this.isOnScreen) {
        setTimeout(() => this.wake(), 300);
      }
      return;
    }
    const isFilm = this.filmClock !== null;
    const since = now - this.last;
    if (this.last && !isFilm) {
      if (since < Math.max(this.pause, FASTEST)) {
        this.wake();
        return;
      }
      this.measure(since - this.pause);
    }
    const seconds = this.last ? clamp(since / 1000, 0, LONGEST_STEP) : 1 / 60;
    this.last = now;
    const isBusy = drawPicture(this.app, seconds, now);
    this.pause = isBusy ? 0 : RESTING;
    this.wake();
  }

  private measure(milliseconds: number): void {
    this.durations.push(milliseconds);
    if (this.durations.length <= MEASURED) {
      return;
    }
    const usual = this.durations.sort((a, b) => a - b)[MEASURED / 2];
    this.durations = [];
    const { state, studio } = this.app;
    if (!this.isResting && usual > TOO_SLOW && state.pixelRatio > FEWEST_PIXELS) {
      state.pixelRatio *= FEWER;
      studio.resize(studio.width, studio.height, state.pixelRatio);
    }
  }
}
