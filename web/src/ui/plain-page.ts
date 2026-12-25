import { MUSCLES, type MuscleId } from '../data/muscles';
import type { Content } from '../data/types';

/** The same facts as words, for a browser that cannot draw the figure. */
export function plainPage(content: Content): string {
  return `<h1>See what you train.</h1>
    <p class="sorry">This page draws a moving 3D figure, and this browser could not start it. Turning on hardware
      acceleration in the browser&rsquo;s settings, or using another browser, usually fixes that. Everything it
      teaches is written below.</p>
    ${MUSCLES.map(muscle => muscleSection(content, muscle)).join('')}`;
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
