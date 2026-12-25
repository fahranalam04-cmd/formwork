// the same facts as words, for a browser that cannot draw the figure
export function plain(main, { muscles, sports, exercises, links }) {
  const why = (m, s) => links.find(l => l.muscle === m && l.sport === s)?.why ?? '';
  const muscle = ([id, m]) => `<section><h2>${m.name}</h2><p>${m.does}</p><div><div><h3>Sports that use it</h3><ul>${m.sports.map(s => `<li><b>${sports[s].name}</b> ${why(id, s)}</li>`).join('') || '<li>No good evidence found yet for one sport over another.</li>'}</ul></div><div><h3>Lifts that train it</h3>${m.exercises.map(e => `<details><summary>${exercises[e].name}</summary><p>${exercises[e].gear}</p><ol>${exercises[e].how.map(t => `<li>${t}</li>`).join('')}</ol><p>${exercises[e].cue}</p></details>`).join('')}</div></div></section>`;
  main.innerHTML = `<h1>See what you train.</h1><p class="sorry">This page draws a moving 3D figure, and this browser could not start it. Turning on hardware acceleration in the browser&rsquo;s settings, or using another browser, usually fixes that. Everything it teaches is written below.</p>${Object.entries(muscles).map(muscle).join('')}`;
  document.querySelector('#live').hidden = true; main.hidden = false;
}
