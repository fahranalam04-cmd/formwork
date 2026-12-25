// The graphics driver stops for a moment the first time it has to draw something new. So everything still to come is
// drawn once, unseen: all in one go while the page is black, or one piece in every picture if that took too long.
import type * as THREE from 'three';
import type { App } from './app';

/** Too little to see, enough to be drawn. */
const A_TRACE = 0.002;

export class Rehearsal {
  isDone = false;
  private round = 0;
  private parts: THREE.Object3D[] | null = null;

  constructor(private readonly app: App) {}

  allAtOnce(): void {
    const { studio, pulldown, motes, picker } = this.app;
    pulldown.machine.set(A_TRACE, A_TRACE);
    motes.heads.visible = motes.tails.visible = true;
    studio.redrawShadows();
    studio.render(0);
    pulldown.machine.set(0, 0);
    motes.heads.visible = motes.tails.visible = false;
    studio.redrawShadows();
    studio.render(0);
    picker.near(0, 0, 2);
    this.isDone = true;
  }

  /** One piece: first the points of light, then every part of the machine, then every shadow it throws. */
  step(): void {
    if (this.isDone) {
      return;
    }
    const { studio, pulldown, motes } = this.app;
    const { machine } = pulldown;
    const parts = (this.parts ??= meshesOf(machine.machine));
    const piece = this.round - 1;
    this.round++;
    if (piece < 0) {
      machine.set(A_TRACE, 0);
      motes.drawOnce = true;
    } else if (piece < parts.length) {
      machine.set(A_TRACE, A_TRACE);
      showOnly(parts, piece);
    } else if (piece < 2 * parts.length) {
      showOnly(parts, piece - parts.length);
      studio.redrawShadows();
    } else {
      parts.forEach(part => (part.visible = true));
      machine.set(0, 0);
      this.isDone = true;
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
