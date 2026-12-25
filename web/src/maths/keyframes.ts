import { clamp, clamp01, mix } from './numbers';

/** A moment (how far along, 0 to 1) and the name of the pose or shading that belongs to it. */
export type Keyframe = [at: number, name: string];

/** The keyframe that was passed last, and how far it is from there to the next one. */
export function findKeyframe(keyframes: Keyframe[], at: number): [index: number, between: number] {
  let i = 0;
  while (i < keyframes.length - 2 && at > keyframes[i + 1][0]) {
    i++;
  }
  const [from, to] = [keyframes[i][0], keyframes[i + 1][0]];
  return [i, clamp01((at - from) / (to - from))];
}

/**
 * How much each of four poses in a row counts, for a moment between the middle two. (A Catmull-Rom curve: it goes
 * through every pose and never has a corner in it. The graphics chip does the same sum in shaders/pose.glsl.)
 */
export function curveWeights(t: number): [number, number, number, number] {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    -0.5 * t + t2 - 0.5 * t3,
    1 - 2.5 * t2 + 1.5 * t3,
    0.5 * t + 2 * t2 - 1.5 * t3,
    -0.5 * t2 + 0.5 * t3,
  ];
}

/**
 * Something that was saved for every moment, read at a time in between. It runs on the same curve as his body, so
 * what he holds never slips in his hand. The first and last moment stand in for the neighbours they do not have.
 */
export function readCurve<Row extends number[]>(saved: Row[], moment: number): Row {
  const last = saved.length - 1;
  const i = clamp(Math.floor(moment), 0, last - 1);
  const weights = curveWeights(moment - i);
  const rows = [saved[Math.max(0, i - 1)], saved[i], saved[i + 1], saved[Math.min(last, i + 2)]];
  return rows[0].map((_, n) => rows.reduce((sum, row, r) => sum + row[n] * weights[r], 0)) as Row;
}

/** The same on a straight line between two moments. */
export function readLine(saved: number[], moment: number): number {
  const i = clamp(Math.floor(moment), 0, saved.length - 2);
  return mix(saved[i], saved[i + 1], moment - i);
}
