import { clamp } from './numbers';

/** Where to be at a second: any number of values that all move together. */
export type Stop = [time: number, values: number[]];

/**
 * One smooth line through a few stops, at rest at both ends, without a corner at any of them. (A cubic spline: the
 * speed at every stop is chosen so that the acceleration does not jump there. That is one equation for each stop,
 * and each only knows its two neighbours, so they are solved in one sweep forward and one back.)
 */
export function smoothPath(stops: Stop[]): (time: number) => number[] {
  const last = stops.length - 1;
  const times = stops.map(([time]) => time);
  const speeds = stops[0][1].map((_, value) =>
    speedsAt(
      times,
      stops.map(([, values]) => values[value]),
    ),
  );
  return time => {
    const t = clamp(time, times[0], times[last]);
    let i = 0;
    while (i < last - 1 && t > times[i + 1]) {
      i++;
    }
    const seconds = times[i + 1] - times[i];
    const s = (t - times[i]) / seconds;
    const s2 = s * s;
    const s3 = s2 * s;
    return speeds.map(
      (speed, value) =>
        (2 * s3 - 3 * s2 + 1) * stops[i][1][value] +
        (s3 - 2 * s2 + s) * seconds * speed[i] +
        (3 * s2 - 2 * s3) * stops[i + 1][1][value] +
        (s3 - s2) * seconds * speed[i + 1],
    );
  };
}

function speedsAt(times: number[], values: number[]): number[] {
  const count = times.length;
  const before = new Array<number>(count).fill(0);
  const own = new Array<number>(count).fill(1);
  const after = new Array<number>(count).fill(0);
  const right = new Array<number>(count).fill(0);
  for (let i = 1; i < count - 1; i++) {
    const p = times[i] - times[i - 1];
    const q = times[i + 1] - times[i];
    before[i] = q;
    own[i] = 2 * (p + q);
    after[i] = p;
    right[i] = 3 * ((q * (values[i] - values[i - 1])) / p + (p * (values[i + 1] - values[i])) / q);
  }
  for (let i = 1; i < count; i++) {
    const share = before[i] / own[i - 1];
    own[i] -= share * after[i - 1];
    right[i] -= share * right[i - 1];
  }
  const speeds = new Array<number>(count).fill(0);
  speeds[count - 1] = right[count - 1] / own[count - 1];
  for (let i = count - 2; i >= 0; i--) {
    speeds[i] = (right[i] - after[i] * speeds[i + 1]) / own[i];
  }
  return speeds;
}
