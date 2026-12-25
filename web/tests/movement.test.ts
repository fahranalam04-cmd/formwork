import { describe, expect, it } from 'vitest';
import { darkComingBack, darkGoingDown, wayDownFrom } from '../src/movement/darkness';
import { PULL, PULL_ROUND, pullAt, timeOnStrip } from '../src/movement/pulldown-times';
import { stripToTime, timeToStrip } from '../src/ui/strip';

describe('one pull on the lat pulldown', () => {
  it('goes down, holds, comes back and rests', () => {
    expect(pullAt(0)).toMatchObject({ phase: 'pull', pull: 0, along: 0 });
    expect(pullAt(PULL.down + 0.1)).toMatchObject({ phase: 'hold', pull: 1 });
    expect(pullAt(PULL.down + PULL.hold + PULL.back / 2).phase).toBe('return');
    expect(pullAt(PULL.down + PULL.hold + PULL.back / 2).pull).toBeCloseTo(0.5);
    expect(pullAt(PULL_ROUND - 0.1)).toMatchObject({ phase: 'down', pull: 0, along: 1 });
  });

  it('never jumps from one moment to the next', () => {
    let before = pullAt(0).pull;
    for (let time = 0; time < PULL_ROUND; time += 0.01) {
      const { pull } = pullAt(time);
      expect(Math.abs(pull - before)).toBeLessThan(0.02);
      before = pull;
    }
  });

  it('stays in the same round when he is pulled along the strip', () => {
    const inThirdRound = 2 * PULL_ROUND + 1;
    const time = timeOnStrip(0.5, inThirdRound);
    expect(Math.floor(time / PULL_ROUND)).toBe(2);
    expect(pullAt(time % PULL_ROUND).along).toBeCloseTo(0.5);
  });
});

describe('the strip with the named parts', () => {
  // three parts of a serve; the short one in the middle is drawn wider than its time, so its name fits
  const beats: [number, string][] = [
    [0, 'Toss'],
    [1.6, 'Hit'],
    [1.8, 'Land'],
  ];
  const END = 3;
  const spans: [number, number][] = [
    [0, 0.5],
    [0.5, 0.2],
    [0.7, 0.3],
  ];

  it('puts the start of every part where it is drawn', () => {
    expect(timeToStrip(beats, END, spans, 0)).toBe(0);
    expect(timeToStrip(beats, END, spans, 1.6)).toBeCloseTo(0.5);
    expect(timeToStrip(beats, END, spans, 1.8)).toBeCloseTo(0.7);
    expect(timeToStrip(beats, END, spans, END)).toBeCloseTo(1);
  });

  it('leads back to the same time', () => {
    for (const time of [0.2, 1.1, 1.65, 1.79, 2.4]) {
      expect(stripToTime(beats, END, spans, timeToStrip(beats, END, spans, time))).toBeCloseTo(time);
    }
  });
});

describe('the light when he is called away', () => {
  it('goes on from exactly as dark as it is, even while it is still coming back', () => {
    for (const wayBack of [0.05, 0.3, 0.6, 0.95]) {
      expect(darkGoingDown(wayDownFrom(wayBack))).toBeCloseTo(darkComingBack(wayBack));
    }
  });
});
