import { describe, expect, it } from 'vitest';
import { curveWeights, findKeyframe, type Keyframe, readCurve } from '../src/maths/keyframes';
import { approach, ease, shortestTurn, smoothest } from '../src/maths/numbers';
import { seededRandom } from '../src/maths/random';
import { smoothPath } from '../src/maths/smooth-path';

describe('easing', () => {
  it.each([
    ['ease', ease],
    ['smoothest', smoothest],
  ])('%s goes from 0 to 1, is half way in the middle, and stays inside', (_, curve) => {
    expect(curve(0)).toBe(0);
    expect(curve(0.5)).toBe(0.5);
    expect(curve(1)).toBe(1);
    expect(curve(-3)).toBe(0);
    expect(curve(7)).toBe(1);
  });

  it('approach gets equally far at 30 and at 120 pictures a second', () => {
    const after = (pictures: number): number => {
      let left = 1;
      for (let i = 0; i < pictures; i++) {
        left *= 1 - approach(1 / pictures, 9);
      }
      return 1 - left;
    };
    expect(after(30)).toBeCloseTo(after(120), 10);
  });
});

describe('angles', () => {
  it.each([
    [0, 0],
    [190, -170],
    [-190, 170],
    [350, -10],
    [725, 5],
    [-725, -5],
  ])('turning by %d degrees is the same as turning by %d', (degrees, short) => {
    expect(shortestTurn(degrees)).toBe(short);
  });
});

describe('between saved poses', () => {
  const poses: Keyframe[] = [0, 0.25, 0.5, 1].map((at, i) => [at, `pose ${i}`]);

  it('finds the pose before a moment and how far it is to the next', () => {
    expect(findKeyframe(poses, 0.3)).toEqual([1, expect.closeTo(0.2)]);
    expect(findKeyframe(poses, 0.75)).toEqual([2, 0.5]);
    expect(findKeyframe(poses, 9)).toEqual([2, 1]);
  });

  it('weighs four poses, and the weights always add up to one whole pose', () => {
    for (const t of [0, 0.2, 0.5, 0.9, 1]) {
      expect(curveWeights(t).reduce((sum, w) => sum + w)).toBeCloseTo(1, 12);
    }
    expect(curveWeights(0).map(Math.abs)).toEqual([0, 1, 0, 0]);
  });

  it('goes through every saved moment', () => {
    const saved = [[0], [10], [4], [7]];
    expect(readCurve(saved, 1)[0]).toBeCloseTo(10);
    expect(readCurve(saved, 2)[0]).toBeCloseTo(4);
    expect(readCurve(saved, 3)[0]).toBeCloseTo(7);
  });
});

describe('a smooth path', () => {
  const at = smoothPath([
    [0, [0, 5]],
    [1, [10, 5]],
    [3, [4, 8]],
  ]);

  it('meets every stop and rests at both ends', () => {
    expect(at(0)).toEqual([0, 5]);
    expect(at(1)[0]).toBeCloseTo(10);
    expect(at(3)[1]).toBeCloseTo(8);
    expect(at(99)).toEqual(at(3));
    expect(at(0.001)[0]).toBeLessThan(0.001);
  });

  it('has no corner at the stop in the middle', () => {
    const d = 1e-4;
    const speedBefore = (at(1)[0] - at(1 - d)[0]) / d;
    const speedAfter = (at(1 + d)[0] - at(1)[0]) / d;
    expect(speedBefore).toBeCloseTo(speedAfter, 1);
  });
});

it('the random numbers are the same on every visit', () => {
  const [first, second] = [seededRandom(7), seededRandom(7)];
  const numbers = Array.from({ length: 50 }, first);
  expect(Array.from({ length: 50 }, second)).toEqual(numbers);
  expect(new Set(numbers).size).toBe(50);
  expect(numbers.every(n => n >= 0 && n < 1)).toBe(true);
});
