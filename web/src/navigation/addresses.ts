// Every muscle, lift and sport has an address of its own, so it can be sent to somebody: a real path when the page
// has a site to itself (<html data-site="/">), or #/lift/back-squat anywhere else.
import { GYM_LIFTS } from '../data/lifts';
import { isMuscle, type MuscleId } from '../data/muscles';
import { isSport, type SportId } from '../data/sports';
import { PULLDOWN } from '../movement/pulldown-times';

export type Address =
  { kind: 'muscle'; id: MuscleId } | { kind: 'lift'; id: string } | { kind: 'sport'; id: SportId };

/** Reads the last part of an address, like "lift/back-squat". Null for anything we do not have. */
export function readAddress(text: string): Address | null {
  const [kind, id = ''] = text.split('/');
  if (kind === 'muscle' && isMuscle(id)) {
    return { kind, id };
  }
  if (kind === 'lift' && (id === PULLDOWN || GYM_LIFTS.has(id))) {
    return { kind, id };
  }
  if (kind === 'sport' && isSport(id)) {
    return { kind, id };
  }
  return null;
}

/** Writes an address. `site` is the path of the site itself; without one, `page` is where the "#" goes. */
export function writeAddress(address: Address | null, site: string | undefined, page: string): string {
  const text = address ? `${address.kind}/${address.id}` : '';
  if (site) {
    return site + (text && `${text}/`);
  }
  return text ? `#/${text}` : page;
}
