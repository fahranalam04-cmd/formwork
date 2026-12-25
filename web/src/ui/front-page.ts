import { MUSCLES } from '../data/muscles';
import { FRONT_PAGE_MOMENTS, SPORTS } from '../data/sports';
import type { Content } from '../data/types';
import { find } from './dom';

/** Writes the two lists on the front page: every muscle, and every sport he plays. */
export function writeLists(content: Content): void {
  find(document, '.index').innerHTML = MUSCLES.map(
    muscle => `<button data-m="${muscle}">${content.muscles[muscle].name}</button>`,
  ).join('');
  find(document, '.plays').innerHTML = SPORTS.map(sport => {
    const { name, moment } = content.sports[sport];
    const shown = FRONT_PAGE_MOMENTS[sport] ?? moment;
    return `<button data-play="${sport}"><b>${name}</b><span>${shown}</span></button>`;
  }).join('');
}
