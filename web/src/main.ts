// The first file the browser runs.
import './styles/index.css';
import { SITE } from './data/packs';
import type { Content } from './data/types';
import { makeDebugHandle } from './debug';
import { start } from './start';
import { wireCredits } from './ui/credits';
import { find } from './ui/dom';
import { writeLists } from './ui/front-page';
import { plainPage } from './ui/plain-page';

const page = find(document, '#live');
const wordmark = find(page, '.wait');
/** Lights up the name of the page from left to right while everything loads. */
const showProgress = (part: number): void => wordmark.style.setProperty('--got', String(part));

const content = (await (await fetch(new URL('data/content.json', SITE))).json()) as Content;
wireCredits();
requestAnimationFrame(() => showProgress(0.18));
try {
  showProgress(0.45);
  writeLists(content);
  const app = await start(page, content, showProgress);
  window.studio = makeDebugHandle(app);
} catch (error) {
  // no 3D in this browser: the same facts as words
  console.error(error);
  const plain = find(document, '.plain');
  plain.innerHTML = plainPage(content);
  plain.hidden = false;
  page.hidden = true;
  window.failed = error instanceof Error ? error.message : String(error);
}
window.ready = true;
