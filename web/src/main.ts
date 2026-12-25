// The first file the browser runs.
import './styles/index.css';
import { downloadJson, NotLoaded } from './data/download';
import type { Content } from './data/types';
import { makeDebugHandle } from './debug';
import { start } from './start';
import { wireCredits } from './ui/credits';
import { find } from './ui/dom';
import { writeLists } from './ui/front-page';
import { showPlainPage } from './ui/plain-page';

const page = find(document, '#live');
const wordmark = find(page, '.wait');
/** Lights up the name of the page from left to right while everything loads. */
const showProgress = (part: number): void => wordmark.style.setProperty('--got', String(part));

let content: Content | null = null;
wireCredits();
requestAnimationFrame(() => showProgress(0.18));
try {
  content = await downloadJson<Content>('data/content.json');
  showProgress(0.45);
  writeLists(content);
  const app = await start(page, content, showProgress);
  window.studio = makeDebugHandle(app);
} catch (error) {
  console.error(error);
  page.hidden = true;
  showPlainPage(content, error instanceof NotLoaded);
  window.failed = error instanceof Error ? error.message : String(error);
}
window.ready = true;
