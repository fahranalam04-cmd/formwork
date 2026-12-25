// When everything happens on the way in, in seconds after Enter: which plates land when, and how the light goes.
import type { PartId } from '../data/muscles';
import type { LightLevels } from '../light/house-lights';
import { clamp01, ease, mix } from '../maths/numbers';

export interface LandingTime {
  part: PartId;
  at: number;
  /** how long its plates take to land one after another */
  spread: number;
  /** how much later his left side lands, so the two can be heard left and right */
  between: number;
}

/** From the feet up, on a beat that quickens. Then a breath of nothing, and the head. */
export const TIMETABLE: LandingTime[] = (
  [
    ['feet', 0.95, 0, 0.34],
    ['shins', 1.62, 0.05, 0.06],
    ['calves', 1.9, 0.07, 0.06],
    ['knees', 2.14, 0.02, 0.05],
    ['quads', 2.38, 0.07, 0.06],
    ['hamstrings', 2.6, 0.06, 0.05],
    ['adductors', 2.78, 0.04, 0.04],
    ['outer-hip', 2.9, 0.05, 0.04],
    ['glutes', 3.04, 0.05, 0.04],
    ['hip-bone', 3.18, 0.04, 0],
    ['spine', 3.18, 0.02, 0],
    ['lower-back', 3.3, 0.02, 0],
    ['obliques', 3.42, 0.05, 0.03],
    ['abs', 3.54, 0.24, 0],
    ['lats', 3.86, 0.05, 0.04],
    ['serratus', 3.97, 0.03, 0.03],
    ['upper-back', 4.07, 0.04, 0.03],
    ['chest', 4.2, 0.05, 0.05],
    ['rear-delt', 4.34, 0.02, 0.03],
    ['side-delt', 4.41, 0.02, 0.03],
    ['front-delt', 4.48, 0.02, 0.03],
    ['triceps', 4.57, 0.03, 0.03],
    ['biceps', 4.66, 0.03, 0.03],
    ['forearms', 4.75, 0.05, 0.03],
    ['hands', 4.86, 0, 0.04],
    ['traps', 4.97, 0.03, 0.03],
    ['neck', 5.08, 0.04, 0],
    ['head', 5.86, 0, 0],
  ] as [PartId, number, number, number][]
).map(([part, at, spread, between]) => ({ part, at, spread, between }));

export const HEAD_LANDS = 5.86;
/** The rings on the floor light up once the camera has them in view. */
const RINGS_LIGHT = HEAD_LANDS + 0.62;
export const WORDS_APPEAR = HEAD_LANDS + 0.68;
export const WAY_IN_ENDS = HEAD_LANDS + 1.75;

/** Only edges while he waits. The light grows as he does, dips for the breath, and is full when the head lands. */
export function lightOnTheWay(t: number): Omit<LightLevels, 'floor' | 'dust'> {
  const grown = ease((t - 1.6) / 3);
  const dip = ease((t - 5.12) / 0.3) * (1 - ease((t - HEAD_LANDS) / 0.12));
  const full = ease((t - HEAD_LANDS) / 0.5);
  return {
    key: mix(mix(0.42, 0.66, grown) * (1 - dip * 0.72), 1, full),
    rimLeft: mix(0.95 * (1 - dip * 0.35), 1, full),
    rimRight: mix(0.9 * (1 - dip * 0.35), 1, full),
    environment: mix(mix(0.4, 0.38, grown) * (1 - dip * 0.6), 0.42, full),
    fill: mix(mix(0.12, 0.1, grown), 0.1, full),
    backdrop: mix(mix(0.62, 0.75, grown) * (1 - dip * 0.55), 1, full),
  };
}

/** The rings on the floor: how far out they have been drawn, and the ripple that runs over them. */
export function ringsOnTheWay(t: number): { reach: number; wave: number; surge: number } {
  const since = t - RINGS_LIGHT;
  if (since < 0) {
    return { reach: 0, wave: -99, surge: 0 };
  }
  const left = 1 - clamp01(since / 1.5);
  return {
    reach: 78 * (1 - (1 - clamp01(since / 0.75)) ** 3),
    wave: 20 + 330 * (1 - left ** 2),
    surge: left ** 1.6,
  };
}
