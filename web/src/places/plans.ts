import type { MovementData } from '../data/types';
import { gym } from '../gym/gym';
import { type SportId } from '../data/sports';
import type { PlacePlan } from './place';
import { badminton } from './sports/badminton';
import { baseball } from './sports/baseball';
import { basketball } from './sports/basketball';
import { boxing } from './sports/boxing';
import { climbing } from './sports/climbing';
import { football } from './sports/football';
import { golf } from './sports/golf';
import { gridiron } from './sports/gridiron';
import { martialArts } from './sports/martial-arts';
import { running } from './sports/running';
import { swimming } from './sports/swimming';
import { tennis } from './sports/tennis';
import { volleyball } from './sports/volleyball';

/** How the place of each sport is built. */
const SPORT_PLACES: Record<SportId, PlacePlan> = {
  badminton,
  tennis,
  golf,
  baseball,
  volleyball,
  basketball,
  football,
  gridiron,
  boxing,
  'martial-arts': martialArts,
  swimming,
  climbing,
  running,
};

/** Every lift happens in the gym, every sport in a place of its own. */
export const planFor = (id: string, data: MovementData): PlacePlan =>
  data.gym ? gym : SPORT_PLACES[id as SportId];
