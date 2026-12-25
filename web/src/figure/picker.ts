// What is under the pointer? The body is drawn once more, small and out of sight, with a number instead of a
// colour for every part, and that picture is read back.
import * as THREE from 'three';
import type { Point, View } from '../camera/view';
import { type PartId, PARTS, type Side, UNNAMED } from '../data/muscles';
import type { Studio } from '../scene/studio';
import type { Figure } from './figure';
import pickingFragment from './shaders/picking.frag.glsl?raw';
import pickingVertex from './shaders/picking.vert.glsl?raw';

export interface Found {
  part: PartId;
  side: Side;
}
/** Asks a picture for the number at one of its pixels (0 is nothing). */
type NumberAt = (x: number, y: number) => number;

const numberOf = (part: PartId, side: Side): number => PARTS.indexOf(part) * 3 + side + 2;

function partOf(number: number): Found | null {
  if (!number) {
    return null;
  }
  const part = PARTS[Math.floor((number - 1) / 3)];
  return UNNAMED.includes(part) ? null : { part, side: (((number - 1) % 3) - 1) as Side };
}

export class Picker {
  private readonly scene = new THREE.Scene();
  private readonly targets = new Map<string, THREE.WebGLRenderTarget>();

  constructor(
    private readonly studio: Studio,
    private readonly figure: Figure,
  ) {
    const body = new THREE.Mesh(
      simplify(figure),
      new THREE.ShaderMaterial({ vertexShader: pickingVertex, fragmentShader: pickingFragment }),
    );
    body.frustumCulled = false;
    this.scene.add(body);
  }

  /** Has the graphics driver get this drawing ready beside the page. */
  async prepare(): Promise<void> {
    const { renderer, camera } = this.studio;
    renderer.setRenderTarget(this.targetOf(1, 1));
    const ready = renderer.compileAsync(this.scene, camera);
    renderer.setRenderTarget(null);
    await ready;
  }

  /** Everything within `radius` pixels of a point on the page, nearest first. This stops the page until it knows. */
  near(x: number, y: number, radius = 8): (Found & { distance: number })[] {
    const size = radius * 2 + 1;
    const { numberAt } = this.draw(size, size, () => this.lookThroughHole(x, y, radius));
    return sortByDistance(numberAt, radius);
  }

  /** The same, but the picture keeps moving until the graphics chip answers. */
  async nearSoon(x: number, y: number, radius = 8): Promise<(Found & { distance: number })[]> {
    const size = radius * 2 + 1;
    const { arrived, numberAt } = this.draw(size, size, () => this.lookThroughHole(x, y, radius), true);
    await arrived;
    return sortByDistance(numberAt, radius);
  }

  /** The whole page as it would be for a view that has not been shown yet, `step` pixels at a time. */
  preview(view: View, step = 6): Preview {
    const [width, height] = this.previewSize(step);
    const { numberAt } = this.draw(width, height, () => this.studio.aim(view));
    return new Preview(numberAt, width, height, step);
  }

  async previewSoon(view: View, step = 6): Promise<Preview> {
    const [width, height] = this.previewSize(step);
    const { arrived, numberAt } = this.draw(width, height, () => this.studio.aim(view), true);
    await arrived;
    return new Preview(numberAt, width, height, step);
  }

  /** The point of a part that is drawn at a place on the page, for a view that may not have been shown yet. */
  pointUnder(part: PartId, side: Side, [x, y]: [number, number], view?: View): Point {
    const { studio, figure } = this;
    const before = { view: studio.lastView, shift: studio.shift };
    if (view) {
      studio.aim(view);
    }
    const { camera, width, height } = studio;
    const m = new THREE.Matrix4().multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse,
    ).elements;
    const points = figure.geometry.attributes.position.array;
    const normals = figure.geometry.attributes.normal.array;
    const eye = camera.position;
    let nearest = 1e9;
    let found: Point | null = null;
    for (const i of figure.pointsOf(part, side)) {
      const [px, py, pz] = [points[i * 3], points[i * 3 + 1], points[i * 3 + 2]];
      const facing =
        (eye.x - px) * normals[i * 3] + (eye.y - py) * normals[i * 3 + 1] + (eye.z - pz) * normals[i * 3 + 2];
      if (facing < 0) {
        continue; // on the far side of him
      }
      const w = m[3] * px + m[7] * py + m[11] * pz + m[15];
      const onPageX = (((m[0] * px + m[4] * py + m[8] * pz + m[12]) / w) * 0.5 + 0.5) * width;
      const onPageY = (0.5 - ((m[1] * px + m[5] * py + m[9] * pz + m[13]) / w) * 0.5) * height;
      const distance = Math.hypot(onPageX - x, onPageY - y) + w * 0.12; // of two at the same place, the closer one
      if (distance < nearest) {
        nearest = distance;
        found = [px, py, pz];
      }
    }
    if (view) {
      this.lookBack(before);
    }
    return found ?? figure.centreOf(part, side);
  }

  private previewSize(step: number): [width: number, height: number] {
    return [Math.ceil(this.studio.width / step), Math.ceil(this.studio.height / step)];
  }

  /** The camera sees only the few pixels round a point. */
  private lookThroughHole(x: number, y: number, radius: number): void {
    const { camera, width, height, shift } = this.studio;
    const size = radius * 2 + 1;
    const left = -shift[0] * width + Math.round(x) - radius;
    const top = shift[1] * height + Math.round(y) - radius;
    camera.setViewOffset(width, height, left, top, size, size);
    camera.updateProjectionMatrix();
  }

  private lookBack(before: { view: View | null; shift: [number, number] }): void {
    if (before.view) {
      this.studio.aim({ ...before.view, shift: before.shift });
    }
    this.studio.movePicture(...before.shift);
  }

  private targetOf(width: number, height: number): THREE.WebGLRenderTarget {
    const size = `${width}x${height}`;
    const target = this.targets.get(size) ?? new THREE.WebGLRenderTarget(width, height);
    this.targets.set(size, target);
    return target;
  }

  private draw(
    width: number,
    height: number,
    aim: () => void,
    soon = false,
  ): { numberAt: NumberAt; arrived: Promise<unknown> } {
    const { renderer, camera } = this.studio;
    const target = this.targetOf(width, height);
    const pixels = new Uint8Array(width * height * 4);

    // everything that is changed for this drawing is put back afterwards
    const before = { view: this.studio.lastView, shift: this.studio.shift };
    const shadowsDue = renderer.shadowMap.needsUpdate;
    const colour = renderer.getClearColor(new THREE.Color());
    const alpha = renderer.getClearAlpha();
    aim();
    renderer.shadowMap.needsUpdate = false;
    renderer.setClearColor(0, 1);
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(this.scene, camera);
    let arrived: Promise<unknown> = Promise.resolve();
    if (soon) {
      arrived = renderer.readRenderTargetPixelsAsync(target, 0, 0, width, height, pixels);
    } else {
      renderer.readRenderTargetPixels(target, 0, 0, width, height, pixels);
    }
    renderer.setRenderTarget(null);
    renderer.setClearColor(colour, alpha);
    renderer.shadowMap.needsUpdate = shadowsDue;
    this.lookBack(before);

    const numberAt: NumberAt = (x, y) =>
      x < 0 || y < 0 || x >= width || y >= height ? 0 : pixels[((height - 1 - y) * width + x) * 4];
    return { numberAt, arrived };
  }
}

function sortByDistance(numberAt: NumberAt, radius: number): (Found & { distance: number })[] {
  const found: (Found & { distance: number })[] = [];
  for (let y = 0; y <= radius * 2; y++) {
    for (let x = 0; x <= radius * 2; x++) {
      const distance = Math.hypot(x - radius, y - radius);
      const hit = distance <= radius ? partOf(numberAt(x, y)) : null;
      if (hit) {
        found.push({ ...hit, distance });
      }
    }
  }
  return found.sort((a, b) => a.distance - b.distance);
}

/** A small picture of a view, with questions about it. All places are given in pixels of the page. */
export class Preview {
  constructor(
    private readonly numberAt: NumberAt,
    private readonly width: number,
    private readonly height: number,
    private readonly step: number,
  ) {}

  /** What lies at a place on the page. */
  get(x: number, y: number): Found | null {
    return partOf(this.numberAt(Math.floor(x / this.step), Math.floor(y / this.step)));
  }

  isOn(part: PartId, side: Side, x: number, y: number): boolean {
    return this.isPart(part, side, Math.floor(x / this.step), Math.floor(y / this.step));
  }

  /** How much of a part can be seen. */
  count(part: PartId, side: Side): number {
    let count = 0;
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (this.isPart(part, side, x, y)) {
          count++;
        }
      }
    }
    return count;
  }

  /** The place deepest inside the visible part, as far from every edge as it can be. */
  middle(
    part: PartId,
    side: Side,
    allowed?: (x: number, y: number) => boolean,
    least = 0,
  ): [x: number, y: number] | null {
    const { width, height, step } = this;
    // How far every pixel is from the edge, found by going over the picture twice: once from the top left and
    // once from the bottom right.
    const depth = new Float32Array(width * height);
    const depthAt = (x: number, y: number): number =>
      x < 0 || y < 0 || x >= width || y >= height ? 0 : depth[y * width + x];
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (this.isPart(part, side, x, y)) {
          depth[y * width + x] = Math.min(
            depthAt(x - 1, y) + 1,
            depthAt(x, y - 1) + 1,
            depthAt(x - 1, y - 1) + 1.4,
            depthAt(x + 1, y - 1) + 1.4,
          );
        }
      }
    }
    let deepest = least;
    let place: [number, number] | null = null;
    for (let y = height - 1; y >= 0; y--) {
      for (let x = width - 1; x >= 0; x--) {
        const i = y * width + x;
        if (!depth[i]) {
          continue;
        }
        depth[i] = Math.min(
          depth[i],
          depthAt(x + 1, y) + 1,
          depthAt(x, y + 1) + 1,
          depthAt(x + 1, y + 1) + 1.4,
          depthAt(x - 1, y + 1) + 1.4,
        );
        if (depth[i] > deepest && (!allowed || allowed(x * step, y * step))) {
          deepest = depth[i];
          place = [(x + 0.5) * step, (y + 0.5) * step];
        }
      }
    }
    return place;
  }

  private isPart(part: PartId, side: Side, x: number, y: number): boolean {
    const number = this.numberAt(x, y);
    const either = !side && number > 0 && Math.floor((number - 1) / 3) === PARTS.indexOf(part);
    return number === numberOf(part, side) || either;
  }
}

/** A lighter copy of the body: points closer together than half a centimetre become one. */
function simplify(figure: Figure, size = 0.55): THREE.BufferGeometry {
  const points = figure.geometry.attributes.position.array;
  const { triangles, partOf: parts } = figure.files;
  const firstAt = new Map<number, number>();
  const standsFor = new Uint32Array(figure.count);
  for (let i = 0; i < figure.count; i++) {
    const place =
      ((Math.round(points[i * 3] / size) + 512) * 1024 + Math.round(points[i * 3 + 1] / size)) * 1024 * 40 +
      (Math.round(points[i * 3 + 2] / size) + 512) * 40 +
      parts[i];
    const first = firstAt.get(place) ?? i;
    firstAt.set(place, first);
    standsFor[i] = first;
  }
  const kept: number[] = [];
  for (let i = 0; i < triangles.length; i += 3) {
    const a = standsFor[triangles[i]];
    const b = standsFor[triangles[i + 1]];
    const c = standsFor[triangles[i + 2]];
    if (a !== b && b !== c && c !== a) {
      kept.push(a, b, c);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(kept), 1));
  geometry.setAttribute('position', figure.geometry.attributes.position);
  geometry.setAttribute('aKind', figure.geometry.attributes.aKind);
  return geometry;
}
