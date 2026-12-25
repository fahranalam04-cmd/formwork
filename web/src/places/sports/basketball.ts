import * as THREE from 'three';
import type { Point } from '../../camera/view';
import { clamp, mix } from '../../maths/numbers';
import { roundHim } from '../fit-view';
import { GRAVITY, throwTo } from '../flight';
import { Ground, SECOND_COLOUR } from '../ground';
import { Net, type Push } from '../net';
import { paint } from '../paint';
import type { Place, PlacePlan } from '../place';
import { bar, block, mesh } from '../solids';

const RIM_HEIGHT = 305;
const BALL_RADIUS = 12;
/** Seconds from his hand to the hoop. */
const FLIGHT = 1.22;

export const basketball: PlacePlan = {
  build(place, ball) {
    const hoop = ball[2] + 442;
    const board = hoop + 38;
    const baseLine = board + 122;
    place.add(layFloor(place, hoop, board, baseLine));
    buildStand(place, board, baseLine + 95);
    buildBoard(place, board);
    buildHoop(place, hoop, board);
    const net = place.hang(makeNet(place, hoop));
    net.pushedBy = pushNet;

    const gravity = GRAVITY * (place.data.ball?.fall ?? 1);
    const middleOfHoop: Point = [0, RIM_HEIGHT, hoop];
    let isIn = false;
    place.throwBall(
      {
        from: ball,
        velocity: throwTo(ball, middleOfHoop, FLIGHT, gravity),
        gravity,
        radius: BALL_RADIUS,
        bounce: 0.74,
        slide: 0.8,
        duration: 3.4,
        meets: ({ at, velocity, time, step, hear }) => {
          const isInNet = at[1] < 300 && at[1] > 252 && Math.abs(at[2] - hoop) < 20;
          if (!isInNet || time >= FLIGHT + 0.5) {
            return;
          }
          velocity[0] *= Math.exp(-9 * step);
          velocity[1] *= Math.exp(-3.2 * step);
          velocity[2] *= Math.exp(-15 * step);
          if (!isIn) {
            isIn = true;
            hear('swish');
          }
        },
      },
      { watchFor: 1.95 },
    );
    place.light([0, 300, hoop], 230);
    place.far.value = 980;
    place.middle.value.set(0, hoop - 260);
    place.size = 1700;
    place.shots = {
      ready: { yaw: -112, pitch: 3, mustSee: roundHim(296, 0, 0, 66) },
      flight: {
        yaw: -146,
        pitch: 1.5,
        leaves: -0.12,
        takes: 1.15,
        mustSee: [...roundHim(200, 0, 20, 50), [95, 400, board], [-95, 400, board], [0, 402, hoop * 0.55]],
      },
    };
  },
};

function layFloor(place: Place, hoop: number, board: number, baseLine: number): THREE.Mesh {
  const freeThrow = board - 457;
  const ground = new Ground(place, {
    kind: 'boards',
    colour: [0.092, 0.066, 0.046],
    secondColour: [0.02, 0.034, 0.06],
  });
  ground
    .rect(-244, freeThrow, 244, baseLine, SECOND_COLOUR)
    .line(-762, baseLine, 762, baseLine)
    .line(-244, baseLine, -244, freeThrow)
    .line(244, baseLine, 244, freeThrow)
    .line(-244, freeThrow, 244, freeThrow)
    .arc(0, freeThrow, 183, 90, 270)
    .arc(0, hoop, 122, 90, 270)
    .arc(0, hoop, 724, 112, 248)
    .line(-762, baseLine, -762, baseLine - 1400)
    .line(762, baseLine, 762, baseLine - 1400);
  for (const side of [-1, 1]) {
    for (const mark of [180, 210, 300, 390]) {
      ground.line(side * 247, board - mark + 30, side * 262, board - mark + 30);
    }
  }
  return ground.build();
}

function buildStand(place: Place, board: number, pole: number): void {
  const dark = paint(place, '#2b3037', 0.5, 0.35);
  place.add(
    bar([0, 0, pole], [0, 262, pole - 8], 11, dark),
    block([74, 210, 34], [0, 105, pole - 14], paint(place, '#2a2f37', 0.8), 8),
    block([110, 16, 130], [0, 8, pole + 30], dark, 5),
  );
  for (const side of [-1, 1]) {
    place.add(
      bar([side * 8, 258, pole - 8], [side * 22, 330, board + 6], 4, dark),
      bar([side * 8, 210, pole - 10], [side * 14, 300, board + 6], 3, dark),
    );
  }
}

function buildBoard(place: Place, board: number): void {
  const middle = 290 + 53.5;
  const white = paint(place, '#d4dbe3', 0.5, 0);
  const glass = paint(place, '#9fb4cc', 0.12, 0, {
    transparent: true,
    opacity: 0.13,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  place.add(block([183, 107, 3], [0, middle, board + 1.5], glass));
  // the white frame of the board: width, height, and where its middle is
  for (const [width, height, x, y] of [
    [183, 5, 0, 51],
    [183, 5, 0, -51],
    [5, 107, 89, 0],
    [5, 107, -89, 0],
  ]) {
    place.add(block([width, height, 4], [x, middle + y, board + 1.5], white));
  }
  // and the square above the hoop
  for (const [width, height, x, y] of [
    [61, 5, 0, 45.5],
    [61, 5, 0, 0],
    [5, 45, 28, 23],
    [5, 45, -28, 23],
  ]) {
    place.add(block([width, height, 0.6], [x, RIM_HEIGHT + y, board - 0.3], white));
  }
}

function buildHoop(place: Place, hoop: number, board: number): void {
  const steel = paint(place, '#c8d0da', 0.34, 0.55);
  place.add(block([22, 14, 3], [0, 301, board - 1.5], steel));
  const rim = mesh(new THREE.TorusGeometry(22.9, 0.95, 12, 72), steel);
  rim.rotation.x = Math.PI / 2;
  rim.position.set(0, RIM_HEIGHT, hoop);
  place.add(rim);
  for (const side of [-1, 1]) {
    place.add(bar([side * 7, 303.5, board - 2], [side * 13, 304.5, hoop + 18.6], 0.8, steel));
  }
}

/** Twelve loops that cross as they go down, narrow at the bottom. */
function makeNet(place: Place, hoop: number): Net {
  const loops = 12;
  const rows = 8;
  const radius = (row: number): number =>
    mix(22.6, 11.6, Math.min(1, row / 5.4) ** 0.85) + (row > 6 ? 0.7 : 0);
  const points: number[][] = [];
  const links: [number, number][] = [];
  for (let row = 0; row < rows; row++) {
    for (let i = 0; i < loops; i++) {
      const angle = ((i + (row % 2) / 2) / loops) * 2 * Math.PI;
      points.push([Math.sin(angle) * radius(row), 304.4 - row * 6.1, hoop + Math.cos(angle) * radius(row)]);
    }
  }
  for (let row = 0; row < rows - 1; row++) {
    const below = (row + 1) * loops;
    const across = row % 2 ? 1 : loops - 1;
    for (let i = 0; i < loops; i++) {
      links.push([row * loops + i, below + i], [row * loops + i, below + ((i + across) % loops)]);
    }
  }
  const isFixed = points.map((_, i) => i < loops);
  return new Net(points, links, isFixed, 0.34, place, { tint: [0.86, 0.91, 0.97], glow: 0.62 });
}

/** The ball opens the net as wide as itself, and takes it down a little. */
function pushNet(now: Point, before: Point): Push {
  return (points, i, between) => {
    const [x, y, z] = now.map((v, axis) => mix(before[axis], v, between));
    const dy = points[i + 1] - y;
    if (Math.abs(dy) > BALL_RADIUS) {
      return false;
    }
    const radius = Math.sqrt(BALL_RADIUS * BALL_RADIUS - dy * dy) + 0.5;
    const dx = points[i] - x;
    const dz = points[i + 2] - z;
    const distance = Math.hypot(dx, dz) || 1;
    if (distance > radius) {
      return false;
    }
    points[i] = x + (dx / distance) * radius;
    points[i + 2] = z + (dz / distance) * radius;
    points[i + 1] += clamp((now[1] - before[1]) * 0.16, -1.2, 0) * 0.5;
    return true;
  };
}
