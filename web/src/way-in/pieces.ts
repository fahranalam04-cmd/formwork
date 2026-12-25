// Takes him apart for the way in: every plate gets a place in the air to wait, and a second to land.
import * as THREE from 'three';
import type { Point } from '../camera/view';
import { type PartId, PARTS, type Side } from '../data/muscles';
import type { Figure } from '../figure/figure';
import { simpleRandom } from '../maths/random';
import { TIMETABLE } from './timetable';

/** What flies as one: a plate, a whole hand, foot or head, or one block of the abs. */
interface Piece {
  part: PartId;
  /** its middle, and which way it faces */
  centre: Point;
  facing: Point;
  points: number;
  /** when it lands, or below 0 when it never leaves him */
  lands: number;
  /** from where it comes, how it is turned there, and where it is in its slow drift */
  away: Point;
  turned: Point;
  drift: number;
}

/** One thing that is heard as it lands: every plate of a muscle on one side. */
export interface Landing {
  part: PartId;
  side: Side;
  /** when the first of its plates lands, and all of them in order */
  at: number;
  lands: number[];
  /** how high up on him, in centimetres */
  height: number;
  /** of how many plates */
  count: number;
}

const WHOLE: ReadonlySet<PartId> = new Set<PartId>(['hands', 'feet', 'head']);
/** The heights between the blocks of the abs. */
const ABS_ROWS = [108.6, 114.6, 120.6];
const NEVER = -9;

/** Cuts him up and tells the graphics chip about it. Gives back what there is to hear. */
export function takeApart(figure: Figure): { landings: Landing[]; pieceCount: number } {
  const pieceOf = collectPieces(figure);
  const pieces = [...new Set(pieceOf)];
  scatter(pieces);
  handOver(figure, pieceOf);
  const flying = pieces.filter(piece => piece.lands > 0);
  return { landings: collectLandings(flying), pieceCount: flying.length };
}

/** He is whole again. */
export function putTogether({ geometry, uniforms }: Figure): void {
  for (const slot of ['aP0', 'aP1', 'aP2', 'aP3']) {
    geometry.setAttribute(slot, geometry.attributes.position);
  }
  uniforms.uBuild.value = 99;
}

/** The piece that each point of the body belongs to. */
function collectPieces({ files, count, geometry }: Figure): Piece[] {
  const { partOf, sideOf, plateOf, standing } = files;
  const normals = geometry.attributes.normal.array;
  const blockOf = absBlocks(files);
  const pieces = new Map<string, Piece>();
  const pieceOf: Piece[] = [];
  for (let i = 0; i < count; i++) {
    const part = PARTS[partOf[i]];
    let name = `plate${plateOf[i]}`;
    if (part === 'deep') {
      name = 'deep';
    } else if (WHOLE.has(part)) {
      name = part + sideOf[i];
    } else if (part === 'abs') {
      name = blockOf.get(plateOf[i])!;
    }
    let piece = pieces.get(name);
    if (!piece) {
      piece = {
        part,
        centre: [0, 0, 0],
        facing: [0, 0, 0],
        points: 0,
        lands: NEVER,
        away: [0, 0, 0],
        turned: [0, 0, 0],
        drift: 0,
      };
      pieces.set(name, piece);
    }
    pieceOf.push(piece);
    piece.points++;
    for (let axis = 0; axis < 3; axis++) {
      piece.centre[axis] += standing[i * 3 + axis];
      piece.facing[axis] += normals[i * 3 + axis];
    }
  }
  for (const piece of pieces.values()) {
    const length = Math.hypot(...piece.facing) || 1;
    piece.centre = piece.centre.map(v => v / piece.points) as Point;
    piece.facing = piece.facing.map(v => v / length) as Point;
  }
  return pieceOf;
}

/** A block of the abs is a small pyramid of several plates: its sides travel together. */
function absBlocks({ partOf, plateOf, standing }: Figure['files']): Map<number, string> {
  const abs = PARTS.indexOf('abs');
  const plates = new Map<number, { x: number; y: number; points: number }>();
  for (let i = 0; i < partOf.length; i++) {
    if (partOf[i] === abs) {
      const plate = plates.get(plateOf[i]) ?? { x: 0, y: 0, points: 0 };
      plates.set(plateOf[i], plate);
      plate.x += standing[i * 3];
      plate.y += standing[i * 3 + 1];
      plate.points++;
    }
  }
  return new Map(
    [...plates].map(([plate, { x, y, points }]) => {
      const row = ABS_ROWS.filter(height => y / points > height).length;
      return [plate, `abs${Math.sign(x)}_${row}`];
    }),
  );
}

/** Gives every piece its second to land and its place in the air. */
function scatter(pieces: Piece[]): void {
  const random = simpleRandom(11);
  const heights = new Map<PartId, [low: number, high: number]>();
  for (const { part, centre } of pieces) {
    const [low, high] = heights.get(part) ?? [1e9, -1e9];
    heights.set(part, [Math.min(low, centre[1]), Math.max(high, centre[1])]);
  }
  for (const piece of pieces) {
    const [x, y, z] = piece.centre;
    const { facing, part } = piece;
    const time = TIMETABLE.find(landing => landing.part === part);
    const side = Math.abs(x) < 1 ? 0 : Math.sign(x);
    const luck = random();
    piece.drift = random() * 6.283;
    if (!time) {
      continue;
    }
    const [low, high] = heights.get(part)!;
    const up = (y - low) / Math.max(1, high - low);
    const late = side < 0 ? 0 : side > 0 ? time.between : time.between / 2;
    piece.lands = time.at + time.spread * (up * 0.8 + luck * 0.2) + late;
    const outX = x * 0.5 + facing[0] * 22;
    const outZ = z * 0.5 + facing[2] * 22;
    const length = Math.hypot(outX, outZ) || 1;
    const far = 17 + 26 * random();
    piece.away = [
      (outX / length) * far + side * 5,
      facing[1] * 8 + (y - 88) * 0.16 + (random() - 0.5) * 9,
      (outZ / length) * far,
    ];
    piece.turned = [(random() - 0.5) * 1.7, (random() - 0.5) * 2.2, (random() - 0.5) * 1.3];
    if (part === 'head') {
      piece.away = [0, 17, 1];
      piece.turned = [0.12, -0.95, 0.05];
    } else if (part === 'hands') {
      piece.away = [side * 20, -12, 8];
      piece.turned = [0.3, side * 0.7, side * 0.3];
    } else if (part === 'feet') {
      piece.away = [side * 26, 16, 14];
      piece.turned = [-0.35, side * 0.5, 0];
    }
    if (y + piece.away[1] < 9) {
      piece.away[1] = 9 - y + random() * 5; // not under the floor
    }
  }
}

/** While he is in pieces, the four slots for saved poses say where each piece comes from (see body.vert.glsl). */
function handOver({ geometry, count, uniforms }: Figure, pieceOf: Piece[]): void {
  const slots = [0, 1, 2, 3].map(() => new Float32Array(count * 3));
  pieceOf.forEach(({ centre, away, turned, lands, drift }, i) => {
    [centre, away, turned, [lands, drift, 0]].forEach((values, slot) => slots[slot].set(values, i * 3));
  });
  slots.forEach((data, slot) => geometry.setAttribute(`aP${slot}`, new THREE.BufferAttribute(data, 3)));
  uniforms.uBuild.value = 0;
}

function collectLandings(pieces: Piece[]): Landing[] {
  const landings = new Map<string, Landing>();
  for (const { part, centre, lands } of pieces) {
    const [x, y] = centre;
    const side = (Math.abs(x) < 1 ? 0 : Math.sign(x)) as Side;
    const name = part === 'abs' ? `abs${Math.round(y / 6)}` : part + side;
    const landing = landings.get(name) ?? { part, side, at: 1e9, lands: [], height: 0, count: 0 };
    landings.set(name, landing);
    landing.at = Math.min(landing.at, lands);
    landing.lands.push(lands);
    landing.height += y;
    landing.count++;
  }
  return [...landings.values()]
    .map(landing => ({
      ...landing,
      height: landing.height / landing.count,
      lands: landing.lands.sort((a, b) => a - b),
    }))
    .sort((a, b) => a.at - b.at);
}
