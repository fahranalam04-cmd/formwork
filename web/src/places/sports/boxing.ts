import * as THREE from 'three';
import { smoothest } from '../../maths/numbers';
import type { Uniform } from '../../scene/room';
import { stretchCords } from '../cords';
import { roundHim } from '../fit-view';
import { Ground } from '../ground';
import { paint } from '../paint';
import type { Place, PlacePlan } from '../place';
import { bar, block } from '../solids';
import { ALL_GONE, letComeApart, putWhereSaved } from '../worn';
import { boxingGlove } from '../worn/boxing-glove';
import { BEAM, PunchBag } from './punch-bag';

const LEATHER = { flatShading: true, clearcoat: 0.3, clearcoatRoughness: 0.4 };

/** The steel beam the bag hangs from: it runs through the whole room. */
export function buildBeam(place: Place): void {
  const [x, z] = place.data.bag!;
  const dark = paint(place, '#2c343e', 0.6, 0.35);
  place.add(
    block([3, 22, 1700], [x, BEAM + 14, z], dark),
    block([18, 3, 1700], [x, BEAM + 25, z], dark),
    block([18, 3, 1700], [x, BEAM + 3, z], dark),
  );
}

export const boxing: PlacePlan = {
  build(place) {
    const [x, z] = place.data.bag!;
    place.add(new Ground(place, { kind: 'boards', colour: [0.058, 0.04, 0.028], size: 2400 }).build());
    buildBeam(place);
    const bag = new PunchBag(
      place,
      {
        // worn brown leather
        leather: paint(place, '#3d2214', 0.58, 0.02, LEATHER),
        band: paint(place, '#1d110b', 0.6, 0, { flatShading: true }),
        steel: paint(place, '#7c8792', 0.36, 0.75),
      },
      { pull: 22, calm: 3, push: 0.11, dust: 12 },
    );
    place.punchBag = bag;
    buildRing(place);

    const gone: Uniform<number> = { value: 1 };
    const gloves = {
      'hand.L': letComeApart(boxingGlove(1, '#561613', '#2a1210'), gone),
      'hand.R': letComeApart(boxingGlove(-1, '#561613', '#2a1210'), gone),
    };
    place.add(...Object.values(gloves));
    place.behaviour = {
      step(now) {
        gone.value = 1 - smoothest((place.shown - 0.28) / 0.5);
        for (const [hand, glove] of Object.entries(gloves)) {
          glove.visible = gone.value < ALL_GONE;
          putWhereSaved(glove, place.data.wear![hand], now.moment);
        }
        bag.step(now);
      },
    };
    place.light([0, 120, 40], 330, 0.95);
    place.far.value = 1150;
    place.middle.value.set(120, 40);
    place.turningPoint = place.data.mark ?? 0;
    place.size = 1900;
    place.shots = {
      ready: {
        yaw: -84,
        pitch: 3,
        mustSee: [...roundHim(200, 0, -30, 50), [x, 215, z + 34], [x, 60, z + 34]],
      },
      flight: {
        yaw: -104,
        pitch: 4,
        leaves: -0.25,
        takes: 1.4,
        mustSee: [...roundHim(196, 0, -34, 40), [x, 210, z + 46], [x, 55, z + 46]],
      },
    };
  },
};

/** A ring in the half dark behind him. */
function buildRing(place: Place): void {
  const [x, z] = [620, 40];
  const height = 95;
  const half = 250;
  const canvas = paint(place, '#8b95a1', 0.85);
  const post = paint(place, '#2c343e', 0.6, 0.35);
  const skirt = paint(place, '#1b3252', 0.9, 0, {
    emissive: new THREE.Color('#0a1626'),
    emissiveIntensity: 0.8,
  });
  place.add(
    block([half * 2 + 90, 6, half * 2 + 90], [x, height, z], canvas),
    block([half * 2 + 86, height - 3, half * 2 + 86], [x, (height - 3) / 2, z], skirt),
  );
  // a red corner, a blue corner and two white ones
  const corners = [
    { x: x - half, z: z - half, colour: '#6f2320' },
    { x: x + half, z: z - half, colour: '#a9b2bc' },
    { x: x + half, z: z + half, colour: '#24508c' },
    { x: x - half, z: z + half, colour: '#a9b2bc' },
  ];
  for (const corner of corners) {
    place.add(
      bar([corner.x, height, corner.z], [corner.x, height + 135, corner.z], 5, post, 10),
      block([16, 112, 16], [corner.x, height + 72, corner.z], paint(place, corner.colour, 0.7)),
    );
  }
  const ropes: [height: number, tint: [number, number, number]][] = [
    [40, [0.2, 0.36, 0.66]],
    [72, [0.62, 0.69, 0.78]],
    [102, [0.62, 0.69, 0.78]],
    [130, [0.52, 0.15, 0.13]],
  ];
  for (const [y, tint] of ropes) {
    const sides = corners.map((from, i): [number[], number[]] => {
      const to = corners[(i + 1) % 4];
      return [
        [from.x, height + y, from.z],
        [to.x, height + y, to.z],
      ];
    });
    place.add(stretchCords(sides, 1.5, place, { tint, glow: 0.46 }));
  }
}
