// The name beside him, what the muscle does, and the thin line from the words to the muscle.
import type { App } from '../app';
import { sideOf } from '../camera/framing';
import type { Point } from '../camera/view';
import { isMuscle, NAMED_ONLY, type PartId } from '../data/muscles';
import { approach, clamp, mix } from '../maths/numbers';
import type { Target } from '../state';
import { find, restartAnimation } from './dom';

export class Label {
  /** where the line touches him, in the room. It glides to a new place instead of jumping there */
  dot: Point | null = null;
  private dotGoal: Point = [0, 0, 0];
  private readonly tag: HTMLElement;
  private readonly name: HTMLElement;
  private readonly does: HTMLElement;
  private readonly line: SVGPathElement;
  private readonly circle: SVGCircleElement;
  private readonly links: HTMLElement[];
  /** what is on screen now: the exact place, and the part */
  private shown = '';
  private shownPart: PartId | '' = '';
  private question = 0;
  private height: number | null = null;

  constructor(private readonly app: App) {
    const { root } = app;
    this.tag = find(root, '.tag');
    this.name = find(root, '.tag .name');
    this.does = find(root, '.tag .does');
    this.line = find(root, '.lead path');
    this.circle = find(root, '.lead circle');
    this.links = [...root.querySelectorAll<HTMLElement>('.index button')];
  }

  /** The next call of show() writes everything again, even for the same part. */
  forget(): void {
    this.shown = '';
  }
  /** A page opens for the part that is already named: keep the line, write the rest again. */
  keepLine(): void {
    if (this.shown) {
      this.shown = 'kept';
    }
  }

  show(about: Target): void {
    const { root, studio, picker, figure, sound, state } = this.app;
    const { part, side } = about;
    const fromList = !!about.fromList;
    const isOpen = about === state.open;
    root.classList.add('hot');
    this.markLink(part);
    const id = `${part} ${side} ${fromList}`;
    if (this.shown === id) {
      return;
    }
    const hadLine = this.shown !== '';
    this.shown = id;
    this.dotGoal =
      state.pointer && !fromList && !isOpen
        ? picker.pointUnder(part, 0, state.pointer)
        : figure.centreOf(part, side || 1);
    void this.findDot(about);
    if (!this.dot || !hadLine) {
      this.dot = [...this.dotGoal];
    }
    const namedOnly = NAMED_ONLY[part];
    root.classList.toggle('only', !!namedOnly);
    if (hadLine && this.shownPart === part) {
      return;
    }
    this.shownPart = part;
    if (!isOpen) {
      sound.nameAppears(part, state.pointer ? state.pointer[0] / studio.width : 0.75);
    }
    const [name, does] = namedOnly ?? this.wordsOf(part);
    this.name.innerHTML = `<span>${name}</span>`;
    this.does.textContent = does;
    restartAnimation(this.tag, 'in');
  }

  hide(): void {
    this.app.root.classList.remove('hot');
    this.markLink(null);
    this.shown = '';
  }

  /** Looks for the middle of what can really be seen of a part, and lets the line glide there. */
  async findDot(about: Target): Promise<void> {
    const { state, studio, framing, camera, loop } = this.app;
    const question = ++this.question;
    const side = about.fromList ? sideOf(about.part, 1) : about.side;
    const onScreen = { ...(studio.lastView ?? camera.front), shift: studio.shift };
    const itsView = about === state.open ? framing.muscle(about.part, about.side) : onScreen;
    const place = await framing.touchPoint(about.part, side, about.view ?? itsView);
    if (question === this.question) {
      this.dotGoal = place;
    }
    loop.wake();
  }

  /** Draws the line from the muscle to the words, once for every picture. */
  draw(seconds: number, isLit: boolean): void {
    const { root, state, studio } = this.app;
    const { open, phone } = state;
    const isShown = root.classList.contains('hot');
    if (!(isLit || isShown) || !this.dot) {
      if (!isLit) {
        this.height = null;
      }
      return;
    }
    for (let axis = 0; axis < 3; axis++) {
      this.dot[axis] = mix(this.dot[axis], this.dotGoal[axis], approach(seconds, 9));
    }
    const { tag } = this;
    const [x, y] = studio.toPage(this.dot);
    const parentLeft = (tag.offsetParent as HTMLElement).offsetLeft;
    const wordsX = phone ? 24 : tag.offsetLeft + parentLeft - 20;
    if (open || phone) {
      tag.style.top = '';
    } else {
      // the words stand at the height of the muscle, and follow it a little behind
      const goal = clamp(y, studio.height * 0.2, studio.height * 0.5);
      this.height = this.height === null || !isShown ? goal : mix(this.height, goal, approach(seconds, 7));
      tag.style.top = `${this.height - 34}px`;
    }
    this.circle.setAttribute('cx', String(x));
    this.circle.setAttribute('cy', String(y));
    if (phone) {
      this.line.setAttribute('d', `M${x} ${y}L${x} ${tag.offsetTop - 14}`);
      return;
    }
    const wordsY = open ? tag.offsetTop + 40 : (this.height ?? 0);
    // slanted at first, then level
    const slant = Math.min(Math.abs(wordsY - y), Math.abs(wordsX - x) * 0.8);
    const cornerX = wordsX - (wordsX - x - slant) * 0.55;
    this.line.setAttribute('d', `M${x} ${y}L${cornerX} ${wordsY}L${wordsX} ${wordsY}`);
  }

  /** The browser stops for a moment the first time it draws a name and its line: this does it while all is black. */
  rehearse(on: boolean): void {
    this.name.innerHTML = on ? '<span>Chest</span>' : '';
    this.does.textContent = on ? 'Chest' : '';
    this.tag.classList.toggle('in', on);
    if (on) {
      this.line.setAttribute('d', 'M300 300L700 300');
    } else {
      this.line.removeAttribute('d');
    }
  }

  private wordsOf(part: PartId): [name: string, does: string] {
    if (!isMuscle(part)) {
      return ['', ''];
    }
    const words = this.app.content.muscles[part];
    return [words.name, words.does];
  }

  private markLink(part: PartId | null): void {
    this.links.forEach(link => link.classList.toggle('on', link.dataset.m === part));
  }
}
