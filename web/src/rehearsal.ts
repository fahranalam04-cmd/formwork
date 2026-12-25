// The graphics driver stops for a moment the first time it has to draw something new. So everything still to come is
// drawn once, unseen: what the front page needs while it is black, and the pulldown one piece in every picture.
import type * as THREE from 'three';
import type { App } from './app';

/** Too little to see, enough to be drawn. */
const A_TRACE = 0.002;

export class Rehearsal {
  isDone = false;
  private round = 0;
  private parts: THREE.Object3D[] | null = null;
  /** only one part of the machine can be seen right now */
  private isTakenApart = false;

  constructor(private readonly app: App) {}

  /** While the page is still black: the motes, and the picture that knows what is under the pointer. */
  whileBlack(): void {
    const { studio, motes, picker } = this.app;
    motes.heads.visible = motes.tails.visible = true;
    studio.redrawShadows();
    studio.render(0);
    motes.heads.visible = motes.tails.visible = false;
    studio.redrawShadows();
    studio.render(0);
    picker.near(0, 0, 2);
  }

  /** One piece of the pulldown: first its points of light, then every part, then every shadow it throws. */
  step(): void {
    const { studio, pulldown } = this.app;
    const { machine } = pulldown;
    if (this.isDone || !machine) {
      return;
    }
    const parts = (this.parts ??= meshesOf(machine.machine));
    const piece = this.round - 1;
    this.round++;
    this.isTakenApart = true;
    if (piece < 0) {
      machine.set(A_TRACE, 0);
    } else if (piece < 2 * parts.length) {
      machine.set(A_TRACE, A_TRACE);
      showOnly(parts, piece % parts.length);
      if (piece >= parts.length) {
        studio.redrawShadows();
      }
    } else {
      this.isDone = true;
      this.breakOff();
    }
  }

  /** Somebody may want the machine in a moment, so it is whole again. What is left to rehearse waits. */
  breakOff(): void {
    if (this.isTakenApart) {
      this.isTakenApart = false;
      this.parts?.forEach(part => (part.visible = true));
      this.app.pulldown.machine?.set(0, 0);
    }
  }
}

function meshesOf(group: THREE.Object3D): THREE.Object3D[] {
  const meshes: THREE.Object3D[] = [];
  group.traverse(part => {
    if ('isMesh' in part) {
      meshes.push(part);
    }
  });
  return meshes;
}

const showOnly = (parts: THREE.Object3D[], which: number): void =>
  parts.forEach((part, i) => (part.visible = i === which));
