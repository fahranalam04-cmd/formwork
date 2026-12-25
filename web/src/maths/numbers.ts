// The small sums everything else is made of.

export const clamp = (value: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, value));

export const clamp01 = (value: number): number => clamp(value, 0, 1);

/** From a to b: 0 gives a, 1 gives b, .5 the middle. */
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Slow, fast, slow: from 0 to 1. */
export const ease = (t: number): number => {
  t = clamp01(t);
  return t * t * (3 - 2 * t);
};

/** The smoothest way from still to still. It starts and ends without any push at all. */
export const smoothest = (t: number): number => {
  t = clamp01(t);
  return t * t * t * (t * (t * 6 - 15) + 10);
};

/** How much of the way to a target to go in this frame, so it looks the same at any number of frames a second. */
export const approach = (seconds: number, speed: number): number => 1 - Math.exp(-seconds * speed);

export const radians = (degrees: number): number => (degrees * Math.PI) / 180;

/** The same angle, written between -180 and 180. */
export const shortestTurn = (degrees: number): number => ((((degrees + 180) % 360) + 360) % 360) - 180;

/** 0 up to a, 1 from b on, and an eased way in between (b may also be below a). */
export const easeBetween = (a: number, b: number, x: number): number => ease((x - a) / (b - a));
