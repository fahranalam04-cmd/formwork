// What the page says about each sport that is not in the words themselves.
import { type MuscleId, MUSCLES } from './muscles';
import type { Content, Link, Strength } from './types';

/** The sports he plays, in the order of the list on the front page. */
export const SPORTS = [
  'badminton',
  'tennis',
  'golf',
  'baseball',
  'volleyball',
  'basketball',
  'football',
  'gridiron',
  'boxing',
  'martial-arts',
  'swimming',
  'climbing',
  'running',
] as const;
export type SportId = (typeof SPORTS)[number];

export const isSport = (id: string): id is SportId => (SPORTS as readonly string[]).includes(id);

/** The moment that is shown, under the sport's name on the front page. */
export const FRONT_PAGE_MOMENTS: Partial<Record<SportId, string>> = {
  badminton: 'Overhead clear',
  running: 'Running stride',
  climbing: 'Overhanging wall',
  gridiron: 'Run into contact',
};
/** The same on the page of the sport itself, where it can be more exact. */
export const MOMENTS: Partial<Record<SportId, string>> = {
  ...FRONT_PAGE_MOMENTS,
  'martial-arts': 'Four kicks in a row',
};

/** How fast it is shown, in hundredths of the real speed. */
export const SHOWN_SPEED: Record<SportId, number> = {
  badminton: 85,
  golf: 80,
  tennis: 75,
  basketball: 78,
  football: 80,
  running: 62,
  climbing: 100,
  gridiron: 86,
  baseball: 72,
  volleyball: 74,
  boxing: 82,
  'martial-arts': 81,
  swimming: 77,
};

/** Where a movement was put together or a study was about something slightly different, the page says so. */
export const HONEST_NOTES: Partial<Record<SportId, string>> = {
  'martial-arts':
    ' Front kick, roundhouse, side kick and spinning back kick, joined from recordings of one fighter.',
  swimming: ' The arms were recorded on dry land. The kick, the breathing and the water are ours.',
  volleyball: ' Staged from two recordings: a run-up and jump, and the arm swing of a smash.',
  badminton: ' The muscle notes come from studies of the smash.',
  gridiron: ' Slower at each hit. The muscle notes come from rugby drills.',
};

/** The part that is lit first, where the one with the strongest evidence is too small to see. */
const LIT_FIRST: Partial<Record<SportId, MuscleId>> = {
  basketball: 'quads',
  volleyball: 'quads',
  boxing: 'front-delt',
  tennis: 'obliques',
  badminton: 'triceps',
  running: 'calves',
};

const STRENGTHS: Strength[] = ['strong', 'some', 'limited'];

/** The muscles a sport uses, the best one to look at first and then by how strong the evidence is. */
export function musclesOf(content: Content, sport: string): Link[] {
  const first = isSport(sport) ? LIT_FIRST[sport] : undefined;
  return content.links
    .filter(link => link.sport === sport && link.shown !== false && MUSCLES.includes(link.muscle))
    .sort(
      (a, b) =>
        Number(b.muscle === first) - Number(a.muscle === first) ||
        STRENGTHS.indexOf(a.strength) - STRENGTHS.indexOf(b.strength),
    );
}
