import { describe, expect, it } from 'vitest';
import { closenessOf, packView, Slide, unpackView, YAW } from '../src/camera/slide';
import type { View } from '../src/camera/view';

const FRONT: View = { at: [0, 92, 0], yaw: 0, pitch: 2, h: 220, shift: [-0.17, 0] };
const BACK: View = { at: [4, 121, 0], yaw: 150, pitch: 5, h: 70, shift: [-0.2, 0.05] };
const FRAME = 1 / 60;

/** Runs a slide to its end and writes down one of its numbers at every frame. */
function record(slide: Slide, which: number): number[] {
  const seen = [slide.now[which]];
  while (slide.isMoving) {
    slide.step(FRAME);
    seen.push(slide.now[which]);
  }
  return seen;
}
const differences = (numbers: number[]): number[] => numbers.slice(1).map((n, i) => n - numbers[i]);

describe('a view as eight numbers', () => {
  it('comes back the same', () => {
    const view = unpackView(packView(BACK));
    expect(view.at).toEqual(BACK.at);
    expect(view.yaw).toBe(BACK.yaw);
    expect(view.h).toBeCloseTo(BACK.h, 10);
    expect(view.shift[1]).toBeCloseTo(0.05, 10);
  });
});

describe('the camera slide', () => {
  it('arrives exactly, and then rests', () => {
    const slide = new Slide(packView(FRONT));
    slide.go(packView(BACK), 1.2);
    record(slide, YAW);
    expect(slide.now).toEqual(packView(BACK));
    expect(slide.step(FRAME)).toBe(0);
  });

  it('starts and ends without a jerk', () => {
    const slide = new Slide(packView(FRONT));
    slide.go(packView(BACK), 1.2);
    const steps = differences(record(slide, YAW));
    const fastest = Math.max(...steps);
    expect(steps[0]).toBeLessThan(fastest * 0.01);
    expect(steps.at(-2)).toBeLessThan(fastest * 0.02);
    expect(Math.min(...steps)).toBeGreaterThanOrEqual(0); // and it never turns the other way
  });

  it('keeps its speed when it is sent somewhere else half way', () => {
    const slide = new Slide(packView(FRONT));
    slide.go(packView(BACK), 1.2);
    for (let i = 0; i < 36; i++) {
      slide.step(FRAME);
    }
    const speedBefore = slide.speed[YAW];
    slide.go(packView(FRONT), 1.2);
    slide.step(0.001);
    expect(speedBefore).toBeGreaterThan(50);
    expect(slide.speed[YAW]).toBeCloseTo(speedBefore, 0);
  });

  it('stands back a little half way when it is asked to', () => {
    const there = packView({ ...BACK, h: 60 });
    const start = packView({ ...FRONT, h: 60 });
    const slide = new Slide(start);
    slide.go(there, 1, 16);
    slide.step(0.5);
    expect(closenessOf(slide.now)).toBeGreaterThan(75);
    record(slide, YAW);
    expect(closenessOf(slide.now)).toBeCloseTo(60, 5);
  });
});
