import type { Point } from '../../camera/view';
import { type Line, stretchCords } from '../cords';
import { roundHim } from '../fit-view';
import { GRAVITY, throwTo } from '../flight';
import { Ground, SECOND_COLOUR } from '../ground';
import { paint } from '../paint';
import type { Place, PlacePlan } from '../place';
import { bar, block } from '../solids';

const HALF_WIDTH = 450;
const HALF_NET = 475;
const NET_HEIGHT = 243;

export const volleyball: PlacePlan = {
  build(place, ball) {
    const net = ball[2] + 105;
    layFloor(place, net);
    buildNet(place, net);

    const gravity = GRAVITY * (place.data.ball?.fall ?? 1);
    const lands: Point = [-150, 10.6, net + 700];
    const drag = 0.25;
    place.throwBall(
      {
        from: ball,
        velocity: throwTo(ball, lands, 0.68, gravity, drag),
        gravity,
        drag,
        radius: 10.5,
        bounce: 0.62,
        slide: 0.78,
        duration: 1.7,
      },
      { bounceSound: 'land' },
    );
    place.light([0, 150, net + 60], 420);
    place.far.value = 1500;
    place.middle.value.set(0, net - 40);
    place.size = 2300;
    place.shots = {
      ready: {
        yaw: -118,
        pitch: 4,
        // where he jumps, and where he starts his run
        mustSee: [...roundHim(312, 0, 0, 34), ...roundHim(180, ...place.home, 34), [40, 250, net]],
      },
      flight: {
        yaw: -172,
        pitch: 4,
        leaves: -0.1,
        takes: 1.1,
        mustSee: [
          ...roundHim(290, 0, ball[2], 48),
          [-230, NET_HEIGHT, net],
          [70, NET_HEIGHT, net],
          [lands[0] - 20, 0, lands[2]],
        ],
      },
    };
  },
};

function layFloor(place: Place, net: number): void {
  const ground = new Ground(place, {
    kind: 'smooth',
    colour: [0.112, 0.05, 0.03],
    secondColour: [0.014, 0.044, 0.064],
  });
  // the free zone round the court is another colour
  ground
    .rect(-1500, net - 1700, -HALF_WIDTH, net + 1700, SECOND_COLOUR)
    .rect(HALF_WIDTH, net - 1700, 1500, net + 1700, SECOND_COLOUR)
    .rect(-HALF_WIDTH, net - 1700, HALF_WIDTH, net - 900, SECOND_COLOUR)
    .rect(-HALF_WIDTH, net + 900, HALF_WIDTH, net + 1700, SECOND_COLOUR)
    .box(-HALF_WIDTH, net - 900, HALF_WIDTH, net + 900)
    .line(-HALF_WIDTH, net, HALF_WIDTH, net);
  for (const side of [-1, 1]) {
    const attackLine = net + side * 300;
    ground.line(-HALF_WIDTH, attackLine, HALF_WIDTH, attackLine);
    for (const end of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const x = HALF_WIDTH + 22 + i * 35;
        ground.line(end * x, attackLine, end * (x + 15), attackLine, 5, 0.8);
      }
    }
  }
  place.add(ground.build());
}

function buildNet(place: Place, net: number): void {
  const post = paint(place, '#6d757e', 0.38, 0.7);
  const pad = paint(place, '#1d4a5c', 0.8);
  const tape = paint(place, '#c9d1da', 0.7, 0);
  const dark = paint(place, '#2b3037', 0.6, 0.2);
  const [top, bottom] = [NET_HEIGHT, NET_HEIGHT - 100];
  for (const side of [-1, 1]) {
    const x = side * 545;
    place.add(
      bar([x, 0, net], [x, top + 12, net], 4.2, post),
      bar([x, 4, net], [x, 200, net], 13, pad, 8),
      block([60, 5, 90], [side * 552, 2.5, net], dark, 2),
      bar([x, top - 2, net], [side * HALF_NET, top - 2, net], 0.5, post, 6),
      bar([x, bottom + 2, net], [side * HALF_NET, bottom + 2, net], 0.5, post, 6),
    );
  }
  const lines: Line[] = [];
  for (let i = 0; i <= 95; i++) {
    const x = ((i / 95) * 2 - 1) * HALF_NET;
    lines.push([
      [x, bottom, net],
      [x, top, net],
    ]);
  }
  for (let j = 1; j < 10; j++) {
    for (let i = 0; i < 8; i++) {
      const point = (k: number): number[] => [((k / 8) * 2 - 1) * HALF_NET, top - j * 10, net];
      lines.push([point(i), point(i + 1)]);
    }
  }
  place.add(stretchCords(lines, 0.17, place, { tint: [0.6, 0.67, 0.76], glow: 0.55 }));
  place.add(block([HALF_NET * 2, 7, 1.2], [0, top - 3.5, net], tape));
  place.add(block([HALF_NET * 2, 5, 1], [0, bottom + 2, net], tape));
  // the two antennas that mark where the ball must cross
  for (const side of [-1, 1]) {
    const x = side * HALF_WIDTH;
    place.add(block([5, 100, 1.4], [x, bottom + 50, net], tape));
    for (let i = 0; i < 18; i++) {
      const y = bottom + i * 10;
      place.add(bar([x, y, net - 1.4], [x, y + 10, net - 1.4], 0.55, i % 2 ? dark : tape, 8));
    }
  }
}
