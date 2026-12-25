// The lists on the front page: muscles or sports. On a phone they are a sheet that comes up from below.
import type { App } from '../app';
import { find } from './dom';

export type Tab = 'muscles' | 'sports';

export class Sheet {
  constructor(private readonly app: App) {}

  /** Brings the phone's sheet up or down. `quietly`: something else is opening, so leave the focus alone. */
  show(on: boolean, quietly = false): void {
    const { root, state, pointing, history } = this.app;
    if (state.sheetOpen === on) {
      return;
    }
    state.sheetOpen = on;
    if (on) {
      pointing.pointAt(null);
      this.chooseTab('sports');
    }
    root.classList.toggle('listing', on);
    const opener = find(root, '.watch');
    opener.setAttribute('aria-expanded', String(on));
    const sheet = find(root, '.pick');
    for (const part of root.children) {
      if (part !== sheet && part instanceof HTMLElement) {
        part.inert = on; // the keyboard stays inside the sheet
      }
    }
    if (on) {
      sheet.scrollTop = 0;
    }
    if (on || !quietly) {
      const next = on ? find(root, '.shutlist') : opener;
      next.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
    }
    if (!quietly) {
      history.sync();
    }
  }

  chooseTab(tab: Tab): void {
    const { root } = this.app;
    root.classList.toggle('bysport', tab === 'sports');
    root.querySelectorAll<HTMLElement>('.tabs button').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.tab === tab));
    });
  }
}
