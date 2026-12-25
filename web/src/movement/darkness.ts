// The light falls away and comes back when he is called out of a sport, or out of a lift he sits, lies or hangs in. In
// the dark the place is cleared and he stands again. So nothing is ever seen played backwards, or out of its place.
import { clamp01, ease } from '../maths/numbers';

/** Seconds for the light to go when he is called away, to go between two takes, and to come back. */
export const FALLS = 0.44;
export const CUTS = 0.4;
export const RISES = 0.95;
/** The light starts to rise from a little over 1: a few pictures of full dark, so the change is never seen. */
export const FULL_DARK = 1.08;

/** How dark it is on the way down and on the way back up, both from 0 to 1. */
export const darkGoingDown = (way: number): number => ease(way);
export const darkComingBack = (way: number): number => clamp01(way) ** 1.8;

/**
 * He is called away while the light is still coming back: where on the way down is it just as dark? (This is
 * darkGoingDown solved for `way`; the sine is the known answer to t·t·(3 - 2t) = dark.)
 */
export const wayDownFrom = (wayBack: number): number =>
  0.5 - Math.sin(Math.asin(1 - 2 * darkComingBack(wayBack)) / 3);
