import * as THREE from 'three';
import type { Point } from '../../camera/view';
import { mix } from '../../maths/numbers';
import { type Line, stretchCords } from '../cords';
import { roundHim } from '../fit-view';
import { GRAVITY, throwTo } from '../flight';
import { Ground } from '../ground';
import { Net, type Push } from '../net';
import { paint } from '../paint';
import type { Place, PlacePlan } from '../place';
import { bar } from '../solids';

const HALF_GOAL = 366;
const BAR = 244;
const MESH = 14.2;
const BALL_RADIUS = 11;
const NET_LOOK = { tint: [0.8, 0.87, 0.95] as [number, number, number], glow: 0.6 };

/** How far behind the goal line the net hangs at a height: a short roof, then down to the ground. */
const netDepth = (y: number): number => (y > BAR - 8 ? 92 : mix(206, 92, y / (BAR - 8)));

export const football: PlacePlan = {
  turned: -11.9,
  build(place, ball) {
    const [x, , spot] = ball;
    const goal = spot + 1100;
    paintPitch(place, x, spot, goal);
    buildGoal(place, x, goal);
    const net = place.hang(makeNet(place, x, goal));
    net.pushedBy = pushNet;
    place.add(stretchCords(sidesOfNet(x, goal), 0.2, place, NET_LOOK));

    const gravity = GRAVITY * (place.data.ball?.fall ?? 1);
    const corner: Point = [x + 232, 186, goal];
    const drag = 0.4;
    let isIn = false;
    place.throwBall({
      from: ball,
      velocity: throwTo(ball, corner, 0.66, gravity, drag),
      gravity,
      drag,
      radius: BALL_RADIUS,
      bounce: 0.45,
      slide: 0.7,
      rollingDrag: 1.6,
      duration: 3,
      // the net catches it like a spring that gives
      meets: ({ at, velocity, step, hear }) => {
        const deep = at[2] - (goal + netDepth(at[1]) - BALL_RADIUS);
        if (deep <= 0) {
          return;
        }
        if (!isIn) {
          isIn = true;
          hear('net');
        }
        velocity[2] += (-deep * 300 - velocity[2] * 17) * step;
        velocity[0] *= Math.exp(-7 * step);
        velocity[1] *= Math.exp(-4 * step);
      },
    });
    place.light([x, 150, goal + 40], 520);
    place.far.value = 1700;
    place.middle.value.set(x, goal - 560);
    place.size = 2900;
    place.shots = {
      ready: {
        yaw: -100,
        pitch: 6,
        mustSee: [...roundHim(186, ...place.home, 44), ...roundHim(186, 0, 0, 40), [x, 12, spot + 34]],
      },
      flight: {
        yaw: -180,
        pitch: 3,
        leaves: -0.02,
        takes: 1.05,
        mustSee: [
          ...roundHim(190, -10, 10, 50),
          [x - 20, BAR + 30, goal],
          [x + HALF_GOAL + 14, BAR + 30, goal],
          [x + HALF_GOAL + 14, 0, goal],
        ],
      },
    };
  },
};

function paintPitch(place: Place, x: number, spot: number, goal: number): void {
  const ground = new Ground(place, { kind: 'grass', colour: [0.02, 0.062, 0.026], size: 3400 });
  ground.line(x - 2600, goal, x + 2600, goal, 12);
  // the penalty area, and the goal area inside it
  for (const [halfWidth, depth] of [
    [2016, 1650],
    [916, 550],
  ]) {
    ground
      .line(x - halfWidth, goal, x - halfWidth, goal - depth, 12)
      .line(x + halfWidth, goal, x + halfWidth, goal - depth, 12)
      .line(x - halfWidth, goal - depth, x + halfWidth, goal - depth, 12);
  }
  ground.disc(x, spot, 9, 1.95).arc(x, spot, 915, 127, 233, 12);
  place.add(ground.build());
}

function buildGoal(place: Place, x: number, goal: number): void {
  const white = paint(place, '#dfe5ec', 0.42, 0, {
    emissive: new THREE.Color('#7f8a98'),
    emissiveIntensity: 0.16,
  });
  const dark = paint(place, '#4a525b', 0.5, 0.5);
  const post = HALF_GOAL + 6;
  place.add(bar([x - post - 6, BAR + 6, goal], [x + post + 6, BAR + 6, goal], 6, white));
  for (const side of [-1, 1]) {
    const at = x + side * post;
    place.add(
      bar([at, 0, goal], [at, BAR + 12, goal], 6, white),
      bar([at, BAR + 4, goal], [at, BAR - 6, goal + 92], 2, dark),
      bar([at, BAR - 6, goal + 92], [at, 0, goal + 205], 2, dark),
    );
  }
  place.add(bar([x - post, 1.5, goal + 205], [x + post, 1.5, goal + 205], 2, dark));
}

/** Roof and back are one sheet, hung from the bar and pegged to the ground. */
function makeNet(place: Place, x: number, goal: number): Net {
  const columns = 52;
  const roof = Math.hypot(10, 92);
  const back = Math.hypot(BAR - 8, 114);
  const rows = Math.round((roof + back) / MESH);
  const point = (i: number, j: number): number[] => {
    const along = (j / rows) * (roof + back);
    const isRoof = along < roof;
    const t = isRoof ? along / roof : (along - roof) / back;
    const y = isRoof ? mix(BAR + 2, BAR - 8, t) : mix(BAR - 8, 0, t);
    const z = isRoof ? mix(0, 92, t) : mix(92, 206, t);
    const sag = Math.sin((Math.PI * i) / columns) * 5 * Math.sin(Math.PI * Math.min(1, (j / rows) * 1.4));
    return [x + ((i / columns) * 2 - 1) * (HALF_GOAL + 4), y - sag, goal + z];
  };
  const points: number[][] = [];
  const isFixed: boolean[] = [];
  const links: [number, number][] = [];
  const number = (i: number, j: number): number => j * (columns + 1) + i;
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= columns; i++) {
      points.push(point(i, j));
      isFixed.push(j === 0 || j === rows || i === 0 || i === columns);
      if (i < columns) {
        links.push([number(i, j), number(i + 1, j)]);
      }
      if (j < rows) {
        links.push([number(i, j), number(i, j + 1)]);
      }
    }
  }
  return new Net(points, links, isFixed, 0.2, place, NET_LOOK);
}

function sidesOfNet(x: number, goal: number): Line[] {
  const lines: Line[] = [];
  for (const side of [-1, 1]) {
    const at = x + side * (HALF_GOAL + 5);
    for (let y = 0; y <= BAR; y += MESH) {
      lines.push([
        [at, y, goal],
        [at, y, goal + netDepth(y)],
      ]);
    }
    for (let depth = MESH; depth < 206; depth += MESH) {
      const top = depth < 92 ? BAR - depth * 0.1 : ((206 - depth) / 114) * (BAR - 8);
      lines.push([
        [at, 0, goal + depth],
        [at, top, goal + depth],
      ]);
    }
  }
  return lines;
}

/** The ball pushes a round hollow into the net. */
function pushNet(now: Point, before: Point): Push {
  return (points, i, between) => {
    const [x, y, z] = now.map((v, axis) => mix(before[axis], v, between));
    const away = (points[i] - x) ** 2 + (points[i + 1] - y) ** 2;
    if (away > 1500) {
      return false;
    }
    const pushedTo = z + BALL_RADIUS - away / 34;
    if (points[i + 2] >= pushedTo || pushedTo - points[i + 2] > 90) {
      return false;
    }
    points[i + 2] = pushedTo;
    return true;
  };
}
