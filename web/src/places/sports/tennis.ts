import type { Point } from '../../camera/view';
import { mix } from '../../maths/numbers';
import { roundHim } from '../fit-view';
import { GRAVITY, throwTo } from '../flight';
import { Ground, SECOND_COLOUR } from '../ground';
import { paint } from '../paint';
import type { PlacePlan } from '../place';
import { bar, block } from '../solids';
import { hangNet } from './hung-net';

const HALF_SINGLES = 411.5;
const HALF_DOUBLES = 548.5;
/** from the net to the base line, and to the service line */
const HALF_LENGTH = 1189;
const SERVICE = 640;
const HALF_NET = 640;

export const tennis: PlacePlan = {
  turned: -5.2,
  build(place, ball) {
    const baseLine = ball[2] - 48;
    const net = baseLine + HALF_LENGTH;
    const farLine = net + HALF_LENGTH;
    const x = ball[0] + 62; // the middle of the court
    const ground = new Ground(place, {
      kind: 'smooth',
      colour: [0.016, 0.03, 0.034],
      secondColour: [0.018, 0.06, 0.042],
      size: 3200,
    });
    ground
      .rect(x - HALF_DOUBLES, baseLine, x + HALF_DOUBLES, farLine, SECOND_COLOUR)
      .line(x - HALF_DOUBLES, baseLine, x + HALF_DOUBLES, baseLine, 10)
      .line(x - HALF_DOUBLES, farLine, x + HALF_DOUBLES, farLine, 10)
      .line(x, baseLine, x, baseLine + 20)
      .line(x - HALF_SINGLES, net - SERVICE, x + HALF_SINGLES, net - SERVICE)
      .line(x - HALF_SINGLES, net + SERVICE, x + HALF_SINGLES, net + SERVICE)
      .line(x, net - SERVICE, x, net + SERVICE);
    for (const side of [-1, 1]) {
      ground
        .line(x + side * HALF_DOUBLES, baseLine, x + side * HALF_DOUBLES, farLine)
        .line(x + side * HALF_SINGLES, baseLine, x + side * HALF_SINGLES, farLine);
    }
    place.add(ground.build());

    const post = paint(place, '#59616a', 0.4, 0.6);
    const tape = paint(place, '#c9d1da', 0.7, 0);
    for (const side of [-1, 1]) {
      place.add(bar([x + side * HALF_NET, 0, net], [x + side * HALF_NET, 108, net], 3.6, post));
    }
    const top = (at: number): number => 91.4 + 15.6 * (Math.abs(at) / HALF_NET) ** 1.4;
    hangNet(place, {
      x,
      z: net,
      halfWidth: HALF_NET,
      top,
      threadHeight: (at, j) => mix(top(at), 1, j / 23),
      uprights: 284,
      threads: 23,
      pieces: 16,
      radius: 0.16,
      look: { tint: [0.4, 0.46, 0.53], glow: 0.45 },
      tape: { height: 6.4, depth: 1.4, below: 2.6, overlap: 0.5, material: tape },
    });
    place.add(block([5, 90, 1.6], [x, 45.5, net], tape));

    const gravity = GRAVITY * (place.data.ball?.fall ?? 1);
    const lands: Point = [x + 150, 3.4, net + 520];
    const drag = 0.3;
    place.throwBall({
      from: ball,
      velocity: throwTo(ball, lands, 0.82, gravity, drag),
      gravity,
      drag,
      radius: 3.35,
      bounce: 0.72,
      slide: 0.66,
      duration: 1.7,
    });
    place.light([x, 60, net + 220], 420);
    place.far.value = 1900;
    place.middle.value.set(x, net - 500);
    place.size = 3000;
    place.shots = {
      ready: { yaw: -126, pitch: 7, mustSee: roundHim(305, 0, 0, 70) },
      flight: {
        yaw: -164,
        pitch: 15,
        leaves: -0.14,
        takes: 1.15,
        mustSee: [
          ...roundHim(200, 0, 20, 50),
          [x - 30, 110, net],
          [x + 260, 100, net],
          [lands[0] + 40, 30, lands[2]],
        ],
      },
    };
  },
};
