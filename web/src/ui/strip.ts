// The strip under the words: the named parts of the movement, and a handle to pull him to any moment by hand.
import type { App } from '../app';
import { clamp } from '../maths/numbers';
import type { Movement } from '../movement/movement';
import { find } from './dom';

const HANDLE =
  '<input class="seek" type="range" min="0" max="1" step=".01" value="0" aria-label="Moment in the movement">';

/** Where one part of the strip starts and how wide it is, as parts of the whole strip. */
type Span = [start: number, width: number];

interface Measured {
  width: number;
  labels: HTMLElement[];
  handle: HTMLInputElement | null;
  spans: Span[];
  marked: number;
}

/** For a time in the movement: how far along the strip that is. The parts are not all drawn at the same scale. */
export function timeToStrip(beats: [number, string][], end: number, spans: Span[], time: number): number {
  const i = beatAt(beats, time);
  const from = beats[i][0];
  const to = beats[i + 1]?.[0] ?? end;
  const [start, width] = spans[i] ?? [0, 1];
  return Math.min(1, start + width * clamp((time - from) / Math.max(0.01, to - from), 0, 1));
}

/** The other way round: the time that belongs to a place on the strip. */
export function stripToTime(beats: [number, string][], end: number, spans: Span[], place: number): number {
  const i = Math.max(
    0,
    spans.findLastIndex(([start]) => start <= place),
  );
  const from = beats[i][0];
  const to = beats[i + 1]?.[0] ?? end;
  return from + (to - from) * clamp((place - spans[i][0]) / spans[i][1], 0, 1);
}

const beatAt = (beats: [number, string][], time: number): number =>
  Math.max(
    0,
    beats.findLastIndex(([start]) => start <= time),
  );

export class Strip {
  private readonly box: HTMLElement;
  /** the strip of the pulldown is written in the page itself */
  private readonly pulldownStrip: string;
  private measured: Measured | null = null;
  private pulldownPart = -1;

  constructor(private readonly app: App) {
    this.box = find(app.root, '.pace');
    this.box.insertAdjacentHTML('beforeend', HANDLE);
    this.pulldownStrip = this.box.innerHTML;
  }

  showPulldown(): void {
    this.box.innerHTML = this.pulldownStrip;
    this.pulldownPart = -1;
  }

  /** Writes the parts of a movement, as soon as it has been loaded. */
  show(id: string): void {
    const { state, movements } = this.app;
    this.box.innerHTML = '<em></em>';
    this.box.style.setProperty('--at', '0');
    const write = (movement: Movement): void => {
      if (state.workout?.id !== id) {
        return;
      }
      this.measured = null;
      const { beats } = movement.data;
      const parts = beats.map(([start, name], i) => {
        const seconds = (beats[i + 1]?.[0] ?? movement.end) - start;
        return `<span style="flex-grow:${seconds.toFixed(3)}"><i>${name}</i></span>`;
      });
      this.box.innerHTML = `${parts.join('')}<em></em>${HANDLE}`;
    };
    const movement = movements.get(id);
    if (movement) {
      write(movement);
    } else {
      void movements.whenLoaded(id)?.then(() => {
        const loaded = movements.get(id);
        if (loaded) {
          write(loaded);
        }
      });
    }
  }

  /** Moves the mark to a time in the movement. */
  moveTo(movement: Movement, time: number): void {
    const { beats } = movement.data;
    const measured = this.measure();
    const i = beatAt(beats, time);
    if (measured.marked !== i) {
      measured.marked = i;
      this.markPart(measured.labels, measured.handle, i, beats[i][1]);
    }
    this.setPlace(timeToStrip(beats, movement.end, measured.spans, time), measured.handle);
  }

  /** The same for the pulldown: 0 pull, 1 hold, 2 return. */
  movePulldownTo(place: number, part: number): void {
    const handle = this.box.querySelector<HTMLInputElement>('.seek');
    this.setPlace(place, handle);
    if (this.pulldownPart !== part) {
      this.pulldownPart = part;
      const labels = [...this.box.querySelectorAll<HTMLElement>('span')];
      this.markPart(labels, handle, part, labels[part]?.textContent ?? '');
    }
  }

  /** The time in the movement that belongs to a place on the strip. */
  timeAt(movement: Movement, place: number): number {
    return stripToTime(movement.data.beats, movement.end, this.measured?.spans ?? [[0, 1]], place);
  }

  private setPlace(place: number, handle: HTMLInputElement | null): void {
    this.box.style.setProperty('--at', String(place));
    const { workout } = this.app.state;
    if (handle && workout?.seek === null) {
      handle.value = String(place);
    }
  }

  private markPart(labels: HTMLElement[], handle: HTMLInputElement | null, part: number, name: string): void {
    labels.forEach((label, i) => label.classList.toggle('now', i === part));
    handle?.setAttribute('aria-valuetext', name);
  }

  /**
   * Where each part really starts and ends. A short part is still as wide as its name, so names never run into each
   * other; and when there is no room for every name, only the one he is doing is written.
   */
  private measure(): Measured {
    const { box } = this;
    const width = box.clientWidth;
    if (this.measured?.width === width) {
      return this.measured;
    }
    box.classList.remove('tight');
    const labels = [...box.querySelectorAll<HTMLElement>('span')];
    const isTight = box.scrollWidth > width + 1;
    box.classList.toggle('tight', isTight);
    const spans = labels.map((label): Span => [label.offsetLeft / width, label.offsetWidth / width]);
    for (const label of labels) {
      const name = label.firstElementChild as HTMLElement | null;
      name?.classList.toggle('end', isTight && label.offsetLeft + name.offsetWidth > width);
    }
    this.measured = { width, labels, handle: box.querySelector('.seek'), spans, marked: -1 };
    return this.measured;
  }
}
