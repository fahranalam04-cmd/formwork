import { MUSCLES, type MuscleId } from '../data/muscles';
import type { Content } from '../data/types';
import { find } from './dom';

const NO_3D = `This page draws a moving 3D figure, and this browser could not start it. Turning on hardware
  acceleration in the browser&rsquo;s settings, or using another browser, usually fixes that.`;
const NOT_LOADED = 'The 3D figure did not load. Check your connection and try again.';

/**
 * The same facts as words, for when he cannot be drawn. `content`: null if not even the words arrived.
 * `mayTryAgain`: something did not load, which is no fault of the browser.
 */
export function showPlainPage(content: Content | null, mayTryAgain: boolean): void {
  const plain = find(document, '.plain');
  const reason = mayTryAgain ? NOT_LOADED : NO_3D;
  plain.innerHTML = `<h1>See what you train.</h1>
    <p class="sorry" role="alert">${reason}${content ? ' Everything the page teaches is written below.' : ''}</p>
    ${mayTryAgain ? '<button class="again">Try again</button>' : ''}
    ${content ? MUSCLES.map(muscle => muscleSection(content, muscle)).join('') : ''}`;
  plain.querySelector('.again')?.addEventListener('click', () => location.reload());
  plain.hidden = false;
}

function muscleSection({ muscles, sports, exercises, links }: Content, id: MuscleId): string {
  const muscle = muscles[id];
  const sportItems = muscle.sports.map(sport => {
    const why = links.find(link => link.muscle === id && link.sport === sport)?.why ?? '';
    return `<li><b>${sports[sport].name}</b> ${why}</li>`;
  });
  const liftItems = muscle.exercises.map(lift => {
    const { name, gear, how, cue } = exercises[lift];
    const steps = how.map(step => `<li>${step}</li>`).join('');
    return `<details><summary>${name}</summary><p>${gear}</p><ol>${steps}</ol><p>${cue}</p></details>`;
  });
  const noSports = '<li>No good evidence found yet for one sport over another.</li>';
  return `<section>
    <h2>${muscle.name}</h2>
    <p>${muscle.does}</p>
    <div>
      <div><h3>Sports that use it</h3><ul>${sportItems.join('') || noSports}</ul></div>
      <div><h3>Lifts that train it</h3>${liftItems.join('')}</div>
    </div>
  </section>`;
}
