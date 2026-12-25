import * as THREE from 'three';
import { roundHim } from '../fit-view';
import { Ground, SECOND_COLOUR } from '../ground';
import { paint } from '../paint';
import type { Place, PlacePlan } from '../place';
import { block, copies } from '../solids';
import { buildBeam } from './boxing';
import { PunchBag } from './punch-bag';

export const martialArts: PlacePlan = {
  build(place) {
    const [x, z] = place.data.bag!;
    layMats(place);
    buildBeam(place);
    const bag = new PunchBag(
      place,
      {
        leather: paint(place, '#1c1e22', 0.58, 0.02, {
          flatShading: true,
          clearcoat: 0.3,
          clearcoatRoughness: 0.4,
        }),
        band: paint(place, '#4a525b', 0.6, 0, { flatShading: true }),
        steel: paint(place, '#7c8792', 0.36, 0.75),
      },
      { pull: 20, calm: 3.6, push: 0.22, dust: 20 },
    );
    place.punchBag = bag;
    place.behaviour = bag;
    buildScreens(place);
    place.light([0, 120, 40], 330, 0.95);
    place.far.value = 1150;
    place.middle.value.set(120, 40);
    place.turningPoint = place.data.mark ?? 0;
    place.size = 1900;
    // seen from the side the kicking thigh turns its front to
    place.shots = {
      ready: {
        yaw: 78,
        pitch: 3,
        mustSee: [...roundHim(196, 0, -30, 50), [x, 215, z + 34], [x, 60, z + 34]],
      },
      flight: {
        yaw: 86,
        pitch: 3.5,
        leaves: -0.25,
        takes: 1.6,
        mustSee: [...roundHim(196, 0, -34, 50), [x, 205, z + 44], [x, 55, z + 44]],
      },
    };
  },
};

/** Straw mats, each twice as long as it is wide, laid in turn, with a dark cloth edge. */
function layMats(place: Place): void {
  const ground = new Ground(place, {
    kind: 'straw',
    colour: [0.034, 0.024, 0.018],
    secondColour: [0.064, 0.066, 0.042],
    size: 2400,
  });
  const width = 90;
  const count = 6;
  const DARK = 0;
  for (let i = -count; i < count; i += 2) {
    for (let j = -count; j < count; j += 2) {
      const [x, z] = [i * width, j * width];
      const isLengthwise = ((i + j) / 2) % 2 !== 0;
      for (const second of [0, width]) {
        const [x0, z0, x1, z1] = isLengthwise
          ? [x + second, z, x + second + width, z + 2 * width]
          : [x, z + second, x + 2 * width, z + second + width];
        ground.rect(x0 + 1, z0 + 1, x1 - 1, z1 - 1, SECOND_COLOUR);
        if (isLengthwise) {
          ground.line(x0 + 3.5, z0, x0 + 3.5, z1, 5, DARK).line(x1 - 3.5, z0, x1 - 3.5, z1, 5, DARK);
        } else {
          ground.line(x0, z0 + 3.5, x1, z0 + 3.5, 5, DARK).line(x0, z1 - 3.5, x1, z1 - 3.5, 5, DARK);
        }
      }
    }
  }
  place.add(ground.build());
}

/** The far side of the dojo: paper screens in dark timber, with the evening behind them. */
function buildScreens(place: Place): void {
  const x = -540;
  const panels = 14;
  const width = 90;
  const length = panels * width;
  const timber = paint(place, '#2c1f17', 0.75);
  const thin = paint(place, '#1d140f', 0.8);
  const wall = paint(place, '#23252a', 0.95);
  const paper = paint(place, '#3a3a36', 0.95, 0, {
    emissive: new THREE.Color('#c9c3b2'),
    emissiveIntensity: 0.085,
  });
  place.add(
    block([6, 180, length], [x, 100, 0], paper),
    block([16, 12, length + 200], [x + 2, 6, 0], timber),
    block([18, 14, length + 200], [x + 3, 196, 0], timber),
    block([8, 170, length + 200], [x - 4, 288, 0], wall),
    block([18, 12, length + 200], [x + 3, 376, 0], timber),
  );
  const slats: THREE.Matrix4[] = [];
  const slat = (y: number, z: number, [w, h, d]: [number, number, number]): void =>
    void slats.push(new THREE.Matrix4().makeScale(w, h, d).setPosition(x + 4, y, z));
  for (let i = 0; i <= panels; i++) {
    const z = -length / 2 + i * width;
    if (i % 4 === 1) {
      place.add(block([18, 380, 16], [x + 4, 190, z], timber));
    }
    slat(100, z, [5, 180, 7]);
    if (i === panels) {
      break;
    }
    for (const third of [30, 60]) {
      slat(128, z + third, [2, 122, 2]);
    }
    for (let j = 0; j < 5; j++) {
      slat(68 + j * 30.5, z + 45, [2, 2, 86]);
    }
    slat(40, z + 45, [3, 54, 84]);
  }
  place.add(copies(new THREE.BoxGeometry(1, 1, 1), thin, slats));
}
