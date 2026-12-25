/** The one element that matches, in a part of the page. It is a mistake in the page if it is not there. */
export function find<E extends Element = HTMLElement>(within: ParentNode, selector: string): E {
  const element = within.querySelector<E>(selector);
  if (!element) {
    throw new Error(`the page has no ${selector}`);
  }
  return element;
}

/** The nearest button (or other element) around what was pressed, if there is one. */
export function around(event: Event, selector: string): HTMLElement | null {
  return event.target instanceof Element ? event.target.closest<HTMLElement>(selector) : null;
}

/** Runs an animation from its beginning, by taking its class off and putting it on again. */
export function restartAnimation(element: HTMLElement, className: string): void {
  element.classList.remove(className);
  void element.offsetWidth; // asking for a size makes the browser notice that the class was gone
  element.classList.add(className);
}

export const wait = (milliseconds: number): Promise<void> =>
  new Promise(resolve => setTimeout(resolve, milliseconds));
