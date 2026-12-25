import type { MuscleId } from '../data/muscles';

/**
 * Which way round to stand when a muscle cannot be seen from where the sport is usually watched, in degrees: while he
 * gets ready, and once the ball flies. Chosen by measuring every muscle from twelve sides.
 */
export const TURNED_VIEWS: Record<string, Partial<Record<MuscleId, [ready: number, flight: number]>>> = {
  basketball: { 'front-delt': [-190, -186] },
  gridiron: { glutes: [-138, -138], 'lower-back': [-138, -138], traps: [-150, -150] },
  golf: { 'lower-back': [98, 186], 'upper-back': [92, 186] },
  baseball: { 'lower-back': [132, 190] },
  'martial-arts': { glutes: [138, 142] },
};
