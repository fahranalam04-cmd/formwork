// The field and what stands round it. Everything is laid out from home plate: a direction in degrees (0 is straight
// out over second base) and a distance.
import * as THREE from 'three';
import { mix, radians } from '../../maths/numbers';
import { type Line, stretchCords } from '../cords';
import { Ground, SECOND_COLOUR } from '../ground';
import { paint } from '../paint';
import type { Place } from '../place';
import { bar, block, mesh } from '../solids';

/** From home plate to the fence, and half the distance from home plate to second base. */
export const FENCE = 10600;
const TO_BASES = 1940;
const GRASS = 0;
/** clay a little darker than the rest: where feet have been */
const TRODDEN_CLAY = -1.2;
const FENCE_HEIGHT = 330;
/** Fence and stands are made of this many straight pieces. */
const PIECES = 22;

export class Ballpark {
  constructor(
    private readonly place: Place,
    /** the middle of home plate */
    private readonly x: number,
    private readonly z: number,
  ) {
    place.add(this.layField());
    this.buildFence();
    this.buildStands();
    this.buildLights();
  }

  private at(degrees: number, distance: number): [x: number, z: number] {
    const angle = radians(degrees);
    return [this.x + Math.sin(angle) * distance, this.z + Math.cos(angle) * distance];
  }

  private layField(): THREE.Mesh {
    const { x, z } = this;
    const field = new Ground(this.place, {
      kind: 'grass',
      colour: [0.022, 0.05, 0.036],
      secondColour: [0.084, 0.054, 0.038],
      size: 15000,
    });
    const slice = (i: number, distance: number, colour: number): void => {
      const [a, b] = [this.at(mix(-47, 47, i / 30), distance), this.at(mix(-47, 47, (i + 1) / 30), distance)];
      field.quad([x, z], a, b, b, colour);
    };
    // the bare track in front of the fence, and the grass inside it
    for (const [distance, colour] of [
      [FENCE - 60, SECOND_COLOUR],
      [FENCE - 560, GRASS],
    ]) {
      for (let i = 0; i < 30; i++) {
        slice(i, distance, colour);
      }
    }
    // the clay of the infield, with a square of grass in it
    field
      .disc(x, z + 1844, 2895, SECOND_COLOUR)
      .quad(
        [x, z + 300],
        [x + 1640, z + TO_BASES],
        [x, z + 2 * TO_BASES - 300],
        [x - 1640, z + TO_BASES],
        GRASS,
      )
      .disc(x, z + 1800, 274, TRODDEN_CLAY)
      .disc(x, z, 396, TRODDEN_CLAY);
    const base = (bx: number, bz: number): Ground =>
      field.quad([bx - 28, bz], [bx, bz + 28], [bx + 28, bz], [bx, bz - 28], 1.95);
    for (const side of [-1, 1]) {
      field
        .line(x + side * 175, z + 154, x + side * 7400, z + 7379, 9, 0.9) // the foul line
        .box(x + side * 37, z - 92, x + side * 159, z + 92, 7); // where the batter stands
      base(x + side * TO_BASES, z + TO_BASES);
    }
    base(x, z + 2 * TO_BASES);
    field.rect(x - 30, z + 1838, x + 30, z + 1853); // the pitcher's plate
    field.quad([x - 21.6, z + 21.6], [x + 21.6, z + 21.6], [x + 21.6, z], [x - 21.6, z], 2.3);
    field.quad([x - 21.6, z], [x + 21.6, z], [x, z - 21.6], [x, z - 21.6], 2.3);
    return field.build();
  }

  private darkPaint(colour: string, glow: string): THREE.Material {
    return paint(this.place, colour, 0.9, 0, {
      side: THREE.DoubleSide,
      flatShading: true,
      emissive: new THREE.Color(glow),
      emissiveIntensity: 1,
    });
  }

  /** Flat pieces all along the fence: each strip goes from [distance, height] to [distance, height]. */
  private addStrips(
    strips: [from: [number, number], to: [number, number]][],
    material: THREE.Material,
  ): void {
    const position: number[] = [];
    const push = ([x, z]: [number, number], y: number): void => void position.push(x, y, z);
    for (const [[r0, y0], [r1, y1]] of strips) {
      for (let i = 0; i < PIECES; i++) {
        const [a, b] = [this.angle(i), this.angle(i + 1)];
        push(this.at(a, r0), y0);
        push(this.at(b, r0), y0);
        push(this.at(b, r1), y1);
        push(this.at(a, r0), y0);
        push(this.at(b, r1), y1);
        push(this.at(a, r1), y1);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.computeVertexNormals();
    this.place.add(mesh(geometry, material));
  }

  private angle(i: number): number {
    return mix(-52, 52, i / PIECES);
  }

  private buildFence(): void {
    const wall: [[number, number], [number, number]] = [
      [FENCE, 0],
      [FENCE, FENCE_HEIGHT],
    ];
    this.addStrips([wall], this.darkPaint('#1c2b3d', '#0c1622'));
    const rim = Array.from({ length: PIECES }, (_, i): Line => {
      const [a, b] = [this.at(this.angle(i), FENCE - 8), this.at(this.angle(i + 1), FENCE - 8)];
      return [
        [a[0], FENCE_HEIGHT, a[1]],
        [b[0], FENCE_HEIGHT, b[1]],
      ];
    });
    this.place.add(stretchCords(rim, 11, this.place, { glow: 0.8 }));
  }

  private buildStands(): void {
    const steps: [[number, number], [number, number]][] = [];
    for (let row = 0; row < 7; row++) {
      const distance = FENCE + 420 + row * 330;
      const y = 250 + row * 165;
      steps.push(
        [
          [distance, y],
          [distance, y + 165],
        ],
        [
          [distance, y + 165],
          [distance + 330, y + 165],
        ],
      );
    }
    this.addStrips(steps, this.darkPaint('#141c27', '#080d14'));
  }

  /** Four masts with lamps on them, all turned to home plate. */
  private buildLights(): void {
    const { place } = this;
    const lamp = paint(place, '#dfe9f5', 0.4, 0, {
      emissive: new THREE.Color('#cfe0f2'),
      emissiveIntensity: 1.5,
    });
    const steel = paint(place, '#1b232d', 0.7, 0.2);
    for (const angle of [-40, -17, 14, 38]) {
      const [x, z] = this.at(angle, FENCE + 3000);
      place.add(bar([x, 0, z], [x, 2700, z], 40, steel, 8));
      const board = new THREE.Group();
      for (let row = 0; row < 4; row++) {
        for (let column = 0; column < 6; column++) {
          board.add(block([95, 95, 40], [(column - 2.5) * 150, (row - 1.5) * 150, 0], lamp));
        }
      }
      board.add(block([980, 660, 30], [0, 0, -40], steel));
      board.position.set(x, 2900, z);
      board.scale.setScalar(0.8);
      board.rotation.y = Math.atan2(this.x - x, this.z - z);
      place.add(board);
    }
  }
}
