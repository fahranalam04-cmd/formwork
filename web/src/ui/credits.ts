import { find } from './dom';

/** The page about him: what is real, and who made what. */
export function wireCredits(): void {
  const credits = find<HTMLDialogElement>(document, '.credits');
  find(document, '.about').addEventListener('click', () => credits.showModal());
  find(credits, '.shut').addEventListener('click', () => credits.close());
  credits.addEventListener('click', event => {
    if (event.target === credits) {
      credits.close(); // a press beside it
    }
  });
  // Escape closes this, not the page under it
  credits.addEventListener('keydown', event => event.stopPropagation());
}
