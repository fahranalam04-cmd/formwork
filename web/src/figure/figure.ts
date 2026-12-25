// The man himself: his body as triangles, which muscles are lit, and the pose he is in.
import * as THREE from 'three';
import type { Point } from '../camera/view';
import { type PartId, PARTS, type Side } from '../data/muscles';
import { readFile } from '../data/packs';
import { curveWeights, findKeyframe, type Keyframe } from '../maths/keyframes';
import { clamp } from '../maths/numbers';
import type { Studio } from '../scene/studio';
import { type BodyUniforms, followPose, makeBodyMaterial, makeBodyUniforms } from './body-material';
import type { SavedPose, SavedPoses } from './pose-store';

/** The figure's files, read. Every point of the body has a number; these lists are in that order. */
export interface FigureFiles {
  /** three point numbers for every triangle */
  triangles: Uint32Array;
  /** which part (place in PARTS) and which side every point belongs to */
  partOf: Uint8Array;
  sideOf: Int8Array;
  /** which flat plate every point belongs to */
  plateOf: Uint16Array;
  /** for the thin lines: how far a point is from each side of its plate, and which sides carry one */
  edge: Float32Array;
  mark: Uint8Array;
  fibre: Float32Array;
  run: Uint8Array;
  /** where every point is when he stands still, and how deep in shadow it lies */
  standing: Float32Array;
  shade: Uint8Array;
}

export async function loadFigureFiles(): Promise<FigureFiles> {
  const read = (name: string): Promise<ArrayBuffer> => readFile('data/man.bin', name);
  const [triangles, partOf, sideOf, plateOf, edge, mark, fibre, run, standing, shade] = await Promise.all([
    read('f.bin'),
    read('zone.bin'),
    read('side.bin'),
    read('flat.bin'),
    read('edge.bin'),
    read('mark.bin'),
    read('fibre.bin'),
    read('run.bin'),
    read('stand_hero.v.bin'),
    read('stand_hero.ao.bin'),
  ]);
  return {
    triangles: new Uint32Array(triangles),
    partOf: new Uint8Array(partOf),
    sideOf: new Int8Array(sideOf),
    plateOf: new Uint16Array(plateOf),
    edge: new Float32Array(edge),
    mark: new Uint8Array(mark),
    fibre: new Float32Array(fibre),
    run: new Uint8Array(run),
    standing: new Float32Array(standing),
    shade: new Uint8Array(shade),
  };
}

const MOST_PLATES = 65536;

export class Figure {
  readonly geometry = new THREE.BufferGeometry();
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>;
  readonly uniforms: BodyUniforms;
  /** how many points he is made of */
  readonly count: number;

  /** the saved poses around this moment, while he moves */
  private moment: { poses: SavedPose[]; between: number; weights: number[]; z: number } | null = null;
  /** another number whenever he has moved, for whoever remembers where his skin was */
  poseNumber = 1;
  private standingShade: THREE.BufferAttribute;
  private readonly spot = new Float32Array(6);
  private readonly pointLists = new Map<string, number[]>();

  constructor(
    readonly studio: Studio,
    readonly files: FigureFiles,
  ) {
    this.count = files.partOf.length;
    this.uniforms = makeBodyUniforms(studio.time);
    this.standingShade = new THREE.BufferAttribute(files.shade, 2, true);
    this.fillGeometry();

    this.mesh = new THREE.Mesh(this.geometry, makeBodyMaterial(this.uniforms, true));
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.customDepthMaterial = followPose(new THREE.MeshDepthMaterial(), 'body shadow', this.uniforms);

    // where his plates part you see into him, never through him
    const inside = new THREE.Mesh(
      this.geometry,
      followPose(
        new THREE.MeshBasicMaterial({ color: '#07080a', side: THREE.BackSide }),
        'body inside',
        this.uniforms,
      ),
    );
    inside.frustumCulled = false;
    this.mesh.add(inside);
    studio.scene.add(this.mesh);
    studio.redrawShadows();
  }

  private fillGeometry(): void {
    const { geometry, files, count } = this;
    const kind = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      kind[i] = files.partOf[i] * 3 + (files.sideOf[i] + 1);
    }
    geometry.setIndex(new THREE.BufferAttribute(files.triangles, 1));
    geometry.setAttribute('position', new THREE.BufferAttribute(files.standing, 3));
    geometry.setAttribute('aShade', this.standingShade);
    geometry.setAttribute('aShade2', this.standingShade);
    geometry.setAttribute('aFibre', new THREE.BufferAttribute(files.fibre, 4));
    geometry.setAttribute('aKind', new THREE.BufferAttribute(kind, 1));
    geometry.setAttribute('aRun', new THREE.BufferAttribute(files.run, 1, true));
    geometry.setAttribute('aEdge', new THREE.BufferAttribute(files.edge, 3));
    geometry.setAttribute('aMark', new THREE.BufferAttribute(files.mark, 3, true));
    // the slots for moving have to be filled with something before he moves
    for (const slot of ['aP0', 'aP1', 'aP2', 'aP3']) {
      geometry.setAttribute(slot, geometry.attributes.position);
    }
    for (const slot of ['aN1', 'aN2']) {
      geometry.setAttribute(slot, new THREE.BufferAttribute(new Int8Array(count * 4), 4, true));
    }
    this.flattenPlates();
  }

  /** Every point of a plate faces the same way, so light falls on it as on one flat piece. */
  private flattenPlates(): void {
    this.geometry.computeVertexNormals();
    const { plateOf } = this.files;
    const normals = this.geometry.attributes.normal.array;
    const sum = new Float32Array(MOST_PLATES * 3);
    for (let i = 0; i < this.count; i++) {
      for (let axis = 0; axis < 3; axis++) {
        sum[plateOf[i] * 3 + axis] += normals[i * 3 + axis];
      }
    }
    for (let i = 0; i < this.count; i++) {
      const at = plateOf[i] * 3;
      const length = Math.hypot(sum[at], sum[at + 1], sum[at + 2]) || 1;
      for (let axis = 0; axis < 3; axis++) {
        normals[i * 3 + axis] = sum[at + axis] / length;
      }
    }
  }

  /**
   * Lights muscles up: { chest: 1, triceps: -0.6 }. 1 is chosen, -1 to 0 helps, 2 is wrong. "biceps.L" lights one
   * side only. `halves`: how much his left and his right side show, for a lift done with one arm or leg.
   */
  choose(strengths: Record<string, number>, fade = 1, halves: [left: number, right: number] = [1, 1]): void {
    const chosen = this.uniforms.uChosen.value;
    chosen.fill(0);
    for (const [name, strength] of Object.entries(strengths)) {
      const [part, side] = name.split('.');
      const slot = PARTS.indexOf(part as PartId) * 3;
      if (side !== 'R') {
        chosen[slot + 2] = strength * halves[0];
      }
      if (side !== 'L') {
        chosen[slot] = strength * halves[1];
      }
      if (!side) {
        chosen[slot + 1] = strength;
      }
    }
    this.uniforms.uFade.value = Object.keys(strengths).length ? fade : 0;
  }

  /**
   * Puts him in a moment of a movement. `poses` and `shades` list saved ones by when they come, `at` says how far
   * along he is, `z` how far forward he has been carried.
   */
  pose(saved: SavedPoses, poses: Keyframe[], shades: Keyframe[], at: number, z = 0): void {
    const { between, nearest } = setPose(this.geometry, saved, poses, shades, at, this.uniforms);
    this.uniforms.uMoving.value = 1;
    this.mesh.position.z = z;
    this.moment = { poses: nearest, between, weights: curveWeights(between), z };
    this.poseNumber++;
    this.studio.redrawShadows();
  }

  /** Back to standing still. */
  stand(): void {
    if (!this.uniforms.uMoving.value) {
      return;
    }
    this.uniforms.uMoving.value = 0;
    this.uniforms.uShadeBetween.value = 0;
    this.moment = null;
    this.poseNumber++;
    this.geometry.setAttribute('aShade', this.standingShade);
    this.mesh.position.z = 0;
    this.studio.redrawShadows();
  }

  /**
   * One point of the body as he is right now: x, y, z and which way the surface faces there. The same six numbers
   * are used again for the next question, so copy them to keep them.
   */
  pointNow(i: number): Float32Array {
    const { spot, moment } = this;
    const at = i * 3;
    if (!moment) {
      const { position, normal } = this.geometry.attributes;
      for (let axis = 0; axis < 3; axis++) {
        spot[axis] = position.array[at + axis];
        spot[axis + 3] = normal.array[at + axis];
      }
      return spot;
    }
    const { poses, between, weights, z } = moment;
    const [w0, w1, w2, w3] = weights;
    for (let axis = 0; axis < 3; axis++) {
      const j = at + axis;
      spot[axis] =
        poses[0].points[j] * w0 + poses[1].points[j] * w1 + poses[2].points[j] * w2 + poses[3].points[j] * w3;
      const k = i * 4 + axis;
      spot[axis + 3] = (poses[1].normals[k] * (1 - between) + poses[2].normals[k] * between) / 127;
    }
    spot[2] += z;
    return spot;
  }

  /** The numbers of all points of one part, or of one side of it. */
  pointsOf(part: PartId, side: Side = 0): number[] {
    const key = part + side;
    let list = this.pointLists.get(key);
    if (!list) {
      const { partOf, sideOf } = this.files;
      const number = PARTS.indexOf(part);
      list = [];
      for (let i = 0; i < this.count; i++) {
        if (partOf[i] === number && (!side || sideOf[i] === side || !sideOf[i])) {
          list.push(i);
        }
      }
      this.pointLists.set(key, list);
    }
    return list;
  }

  /** The middle of a part while he stands still. */
  centreOf(part: PartId, side: Side = 0): Point {
    const points = this.pointsOf(part, side);
    const { standing } = this.files;
    const sum: Point = [0, 0, 0];
    for (const i of points) {
      for (let axis = 0; axis < 3; axis++) {
        sum[axis] += standing[i * 3 + axis];
      }
    }
    return sum.map(v => v / points.length) as Point;
  }
}

/** Hands the four poses around a moment, and the shading of the two nearest, to the graphics chip. */
export function setPose(
  geometry: THREE.BufferGeometry,
  saved: SavedPoses,
  poses: Keyframe[],
  shades: Keyframe[],
  at: number,
  uniforms: Pick<BodyUniforms, 'uBetween' | 'uShadeBetween'>,
): { between: number; nearest: SavedPose[] } {
  const put = (slot: string, data: THREE.BufferAttribute | undefined): void => {
    if (data && geometry.attributes[slot] !== data) {
      geometry.setAttribute(slot, data);
    }
  };
  const [i, between] = findKeyframe(poses, at);
  // the player only begins when every pose is there
  const poseAt = (list: Keyframe[], j: number): SavedPose =>
    saved.get(list[clamp(j, 0, list.length - 1)][1])!;
  const nearest = [i - 1, i, i + 1, i + 2].map(j => poseAt(poses, j));
  nearest.forEach((pose, j) => put(`aP${j}`, pose.position));
  put('aN1', nearest[1].normal);
  put('aN2', nearest[2].normal);
  const [j, shadeBetween] = findKeyframe(shades, at);
  put('aShade', poseAt(shades, j).shade);
  put('aShade2', poseAt(shades, j + 1).shade);
  uniforms.uShadeBetween.value = shadeBetween;
  uniforms.uBetween.value = between;
  return { between, nearest };
}
