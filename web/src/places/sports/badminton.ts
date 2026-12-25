import type { Point } from '../../camera/view';
import { roundHim } from '../fit-view';
import { GRAVITY, throwTo } from '../flight';
import { Ground, SECOND_COLOUR } from '../ground';
import { paint } from '../paint';
import type { PlacePlan } from '../place';
import { bar, block } from '../solids';
import { hangNet } from './hung-net';

const HALF_WIDTH = 305;
const HALF_SINGLES = 259;

export const badminton: PlacePlan = {
  build(place, ball) {
    const net = ball[2] + 455;
    const ground = new Ground(place, {
      kind: 'smooth',
      colour: [0.018, 0.026, 0.042],
      secondColour: [0.016, 0.04, 0.082],
    });
    ground
      .rect(-HALF_WIDTH - 60, net - 760, HALF_WIDTH + 60, net + 760, SECOND_COLOUR)
      .box(-HALF_WIDTH, net - 670, HALF_WIDTH, net + 670, 4)
      .line(-HALF_SINGLES, net - 670, -HALF_SINGLES, net + 670, 4)
      .line(HALF_SINGLES, net - 670, HALF_SINGLES, net + 670, 4);
    for (const side of [-1, 1]) {
      ground
        .line(-HALF_WIDTH, net + side * 198, HALF_WIDTH, net + side * 198, 4)
        .line(-HALF_WIDTH, net + side * 594, HALF_WIDTH, net + side * 594, 4)
        .line(0, net + side * 198, 0, net + side * 670, 4);
    }
    place.add(ground.build());

    const post = paint(place, '#7d858e', 0.38, 0.7);
    const base = paint(place, '#15181c', 0.6);
    for (const side of [-1, 1]) {
      place.add(bar([side * 309, 0, net], [side * 309, 156, net], 2, post));
      place.add(block([26, 9, 50], [side * 318, 4.5, net], base, 3));
    }
    const top = (x: number): number => 152.4 + 2.6 * (x / HALF_WIDTH) ** 2;
    hangNet(place, {
      x: 0,
      z: net,
      halfWidth: HALF_WIDTH,
      top,
      threadHeight: (x, j) => top(x) - j * 2,
      uprights: 320,
      threads: 38,
      pieces: 6,
      radius: 0.07,
      look: { tint: [0.55, 0.62, 0.7], glow: 0.5 },
      tape: {
        height: 7.5,
        depth: 0.9,
        below: 3.4,
        overlap: 0.4,
        material: paint(place, '#c4ccd6', 0.7, 0),
      },
    });

    const lands: Point = [-70, 3, net + 618];
    const drag = 2.2; // feathers: it flies fast and drops steeply
    place.throwBall(
      {
        from: ball,
        velocity: throwTo(ball, lands, 1.9, GRAVITY, drag),
        gravity: GRAVITY,
        drag,
        radius: 3,
        bounce: 0.16,
        slide: 0.35,
        rollingDrag: 6,
        duration: 3.1,
      },
      { bounceSound: 'land' },
    );
    place.light([0, 90, net + 120], 260);
    place.far.value = 900;
    place.middle.value.set(0, net - 60);
    place.size = 1900;
    place.shots = {
      ready: { yaw: -72, pitch: 6, mustSee: roundHim(286, 0, 0, 72) },
      flight: {
        yaw: -169,
        pitch: 7.5,
        leaves: -0.08,
        takes: 1.2,
        mustSee: [
          ...roundHim(200, 0, 10, 46),
          [-190, 158, net],
          [120, 158, net],
          [lands[0], 0, lands[2]],
          [-40, 440, net + 40],
        ],
      },
    };
  },
};
