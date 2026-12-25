// The weights: a stack of plates on two rods, behind a guard. The plates look to +x, so that the pin and the numbers
// show from the side.
import * as THREE from 'three';
import { paintTexture } from './finishes';
import type { PartsKit } from './kit';
import { alongX, at, facing, lyingFlat, standingAt, v, X, Y, Z } from './placing';
import { corners, cutPlate, lathe, outline, puck, recipe, roundedBox, slot } from './shapes';
import { boltAcross } from './small-parts';
import { rod, roundTube, sweep } from './tubes';

/** How many plates, how many of them he lifts, and their measures. */
const PLATES = 16;
const LIFTED = 9;
const PITCH = 2.55;
const LOWEST = 17.5;
const LONG = 27;
const DEEP = 11.5;
const HALF = DEEP / 2;
/** The two rods stand this far from the middle. */
const ROD = 8.6;
const TOP = LOWEST + PLATES * PITCH;

const heightOf = (plate: number): number => LOWEST + (plate + 0.5) * PITCH;
/** A flat thing on the side that looks to +x. */
const onSide = (x: number, y: number, z: number): THREE.Matrix4 => facing(v(0, 0, -1), Y, X, v(x, y, z));

// ---- all lettering is in one small picture: the machine's name on top, the weights of the plates below

const PICTURE = { width: 1024, height: 512 };

export function makeLabel(title: string): THREE.MeshStandardMaterial {
  const map = paintTexture(PICTURE.width, PICTURE.height, picture => {
    picture.fillStyle = '#ebe9e4';
    picture.textAlign = 'center';
    picture.textBaseline = 'middle';
    picture.font = '600 74px "Segoe UI", Arial, sans-serif';
    picture.letterSpacing = '16px';
    picture.fillText(title, 512, 82);
    picture.letterSpacing = '0px';
    picture.font = '600 84px "Segoe UI", Arial, sans-serif';
    for (let i = 0; i < PLATES; i++) {
      picture.fillText(String((i + 1) * 5), (i % 8) * 128 + 64, 230 + Math.floor(i / 8) * 128);
    }
  });
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({
    map,
    transparent: true,
    roughness: 0.55,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
}

/** A piece of that picture: its size in centimetres, and where it is in the picture. */
const lettering = recipe(
  'sign',
  (width: number, height: number, [left, top, across, down]: [number, number, number, number]) => {
    const geometry = new THREE.PlaneGeometry(width, height);
    const uv = geometry.attributes.uv;
    for (let i = 0; i < 4; i++) {
      const x = (left + uv.getX(i) * across) / PICTURE.width;
      uv.setXY(i, x, 1 - (top + (1 - uv.getY(i)) * down) / PICTURE.height);
    }
    return geometry;
  },
);

// ---- the tower

export interface TowerPlace {
  /** the middle of the plates, and the two uprights in front of and behind them */
  middle: number;
  front: number;
  back: number;
  top?: number;
}

/** Builds it into two kits: what stands still, and what goes up with his pull. */
export function weightTower(
  still: PartsKit,
  lifted: PartsKit,
  { middle, front, back, top = 199 }: TowerPlace,
): { stackTop: number } {
  addRods(still, middle, top);
  addPlates(still, lifted, middle);
  addLiftingRod(lifted, middle);
  addPin(lifted, middle);
  still.add('accent', roundedBox(14.6, 2.4, back - front - 9.6, 0.8), at(0, 12.7, (front + back) / 2 - 0.2));
  const header = LONG + 3.4;
  still.add('accent', roundedBox(15.6, 13, header, 2.2, 4), at(0, top - 7.5, middle));
  for (const side of [-1, 1]) {
    still.add('metal', roundedBox(0.3, 0.35, header - 5, 0.12), at(side * 7.82, top - 12, middle));
  }
  still.add('label', lettering(header - 3, 4.4, [0, 0, 1024, 164]), onSide(7.86, top - 7.2, middle));
  addGuards(still, middle, top - 14.6);
  return { stackTop: TOP + 8.4 };
}

function addRods(kit: PartsKit, middle: number, top: number): void {
  for (const side of [-1, 1]) {
    const z = middle + side * ROD;
    kit.add('chrome', rod(v(0, 14, z), v(0, top - 9, z), 0.95, 20));
    kit.add('metal', puck(1.9, 1.6, 0.3), at(0, 13.9, z));
    const buffer = lathe(corners('1,0 2.1,0 2.3,.3 2,1.05 2.3,1.8 2.1,2.1 1,2.1'), 22);
    kit.add('rubber', buffer, at(0, 15.4, z));
  }
}

function addPlates(still: PartsKit, lifted: PartsKit, middle: number): void {
  const rectangle = [
    [-LONG / 2, -HALF],
    [LONG / 2, -HALF],
    [LONG / 2, HALF],
    [-LONG / 2, HALF],
  ];
  const plate = cutPlate(outline(rectangle, 1.3), PITCH - 0.16, 0.32, 4);
  const lying = facing(Z, X, Y);
  for (let i = 0; i < PLATES; i++) {
    const kit = i >= PLATES - LIFTED ? lifted : still;
    const y = heightOf(i);
    const number = PLATES - 1 - i;
    kit.add('plate', plate, at(0, y, middle), lying);
    kit.add('dark', new THREE.CircleGeometry(0.66, 14), onSide(HALF + 0.015, y, middle));
    kit.add('metal', new THREE.TorusGeometry(0.74, 0.11, 6, 18), standingAt(0), at(middle, y, -HALF - 0.02));
    const inPicture: [number, number, number, number] = [
      (number % 8) * 128,
      184 + Math.floor(number / 8) * 128,
      128,
      71,
    ];
    kit.add('label', lettering(3.6, 2, inPicture), onSide(HALF + 0.05, y, middle + 5.2));
  }
  const holeAt = LOWEST + (PLATES - LIFTED) * PITCH - 0.06;
  still.add('dark', new THREE.CircleGeometry(1.5, 20), at(0, holeAt, middle), lyingFlat());
}

/** The top plate with its stem, and the rod with holes that hangs down through the plates. */
function addLiftingRod(kit: PartsKit, middle: number): void {
  kit.add('metal', roundedBox(DEEP - 0.6, 2.6, LONG - 1.2, 0.5), at(0, TOP + 1.45, middle));
  for (const side of [-1, 1]) {
    const bush = lathe(corners('1,0 2,0 2,2.2 1.7,2.5 1,2.5'), 22);
    kit.add('nylon', bush, at(0, TOP + 2.7, middle + side * ROD));
  }
  const stem = lathe(corners('0,0 2.1,0 2.1,.8 1.3,1.4 1.3,5.2 .95,5.8 0,5.8'), 26);
  kit.add('metal', stem, at(0, TOP + 2.7, middle));
  kit.add('chrome', new THREE.CylinderGeometry(1.75, 1.75, 1.3, 6), at(0, TOP + 5, middle));
  const low = LOWEST + (PLATES - LIFTED) * PITCH;
  kit.add('chrome', rod(v(0, LOWEST + 1, middle), v(0, low + 0.4, middle), 0.95));
  for (let y = LOWEST + PITCH / 2 + 1; y < low; y += PITCH) {
    kit.add('dark', new THREE.CircleGeometry(0.42, 10), onSide(0.96, y, middle));
  }
}

/** The pin that chooses the weight, in the lowest plate that is lifted. */
function addPin(kit: PartsKit, middle: number): void {
  const y = heightOf(PLATES - LIFTED);
  kit.add('chrome', rod(v(HALF - 0.2, y, middle), v(HALF + 2.4, y, middle), 0.55));
  const head = '0,0 1.1,0 1.35,.2 1.35,.7 .9,1.2 1,1.7 1.65,2.3 1.75,3 1.45,3.7 .8,4.1 0,4.2';
  kit.add('touch', lathe(corners(head), 28), alongX(HALF + 1.6, y, middle));
}

/** Slotted steel sheet on the far side; on the near side a smoked clear guard with a window for the pin. */
function addGuards(kit: PartsKit, middle: number, top: number): void {
  const bottom = 14.4;
  const from = middle - LONG / 2 - 1.2;
  const to = middle + LONG / 2 + 1.2;
  const sheet = (): THREE.Shape =>
    outline(
      [
        [from, bottom],
        [to, bottom],
        [to, top],
        [from, top],
      ],
      2.4,
    );
  const back = sheet();
  const spacing = (to - from - 7) / 4;
  for (let column = 0; column < 5; column++) {
    for (let y = bottom + 10 + (column % 2 ? 7 : 0); y < top - 7; y += 14) {
      back.holes.push(slot(from + 3.5 + column * spacing, y, 1.15, 10.4));
    }
  }
  kit.add('accent', cutPlate(back, 0.5, 0.1, 4), standingAt(-7.4));
  const window = outline(
    [
      [middle - 4.4, 17],
      [middle + 8, 17],
      [middle + 8, 128],
      [middle - 4.4, 128],
    ],
    3.4,
  ).getPoints(8);
  const front = sheet();
  front.holes = [new THREE.Path(window.toReversed())];
  kit.add('shield', cutPlate(front, 0.5, 0.14, 10), standingAt(7.4));
  const trim = window.slice(0, -1).map(({ x, y }) => v(7.4, y, x));
  kit.add('rubber', sweep(trim, roundTube(0.4, 8), X, { closed: true }));
  for (const side of [-1, 1]) {
    for (const z of [from + 2, to - 2]) {
      for (const y of [bottom + 2.6, top - 2.6]) {
        kit.add('metal', puck(0.8, 1.3, 0.1, 16), alongX(side * 5.9, y, z, side));
        boltAcross(kit, side * 7.66, y, z, 0.6);
      }
    }
  }
}
