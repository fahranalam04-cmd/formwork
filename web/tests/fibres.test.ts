import { describe, expect, it } from 'vitest';
import { Fibres, type Skin } from '../src/light/fibres';

/** Two straight paths of four stations, two points each. Point n lies at x = n, and the body can be moved up. */
const flow = { bins: 4, per: 2, of: {} };
const points = Uint32Array.from({ length: 16 }, (_, i) => i);
function makeSkin(): Skin & { height: number; asked: number } {
  return {
    poseNumber: 1,
    height: 0,
    asked: 0,
    pointNow(point) {
      this.asked++;
      return [point, this.height, 0, 0, 0, 1];
    },
  };
}

describe('the paths the motes run along', () => {
  it('goes through the middle of the points of every station', () => {
    const fibres = new Fibres(flow, points, makeSkin());
    expect([...fibres.at(0, 0)]).toEqual([0.5, 0, 0, 0, 0, 1]);
    expect(fibres.at(0, 1 / 3)[0]).toBeCloseTo(2.5);
    expect(fibres.at(1, 1)[0]).toBeCloseTo(14.5);
  });

  it('asks the body only once while he keeps still', () => {
    const skin = makeSkin();
    const fibres = new Fibres(flow, points, skin);
    for (let i = 0; i <= 50; i++) {
      fibres.at(0, i / 50);
    }
    expect(skin.asked).toBe(8);
  });

  it('follows him as soon as he moves', () => {
    const skin = makeSkin();
    const fibres = new Fibres(flow, points, skin);
    expect(fibres.at(0, 0.5)[1]).toBe(0);
    skin.height = 7;
    skin.poseNumber++;
    expect(fibres.at(0, 0.5)[1]).toBeCloseTo(7);
  });
});
