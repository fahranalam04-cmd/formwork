import * as THREE from 'three';
import type { Point } from '../camera/view';
import { readCurve } from '../maths/keyframes';
import type { Uniform } from '../scene/room';
import { patchMaterial } from '../scene/shader-patches';
import arriveFragment from './shaders/arrive-in-hand.frag.glsl?raw';
import arriveVertex from './shaders/arrive-in-hand.vert.glsl?raw';
import arriveLitFragment from './shaders/arrive-in-hand-lit.frag.glsl?raw';
import { TOOLS } from './tools';

/**
 * The racket, club or bat in his hands. For every moment three points were saved: the end of the grip, a point far
 * up the stick, and a point out in front of its face.
 */
export class ToolInHand {
  readonly group: THREE.Group;
  /** how much of it is there, 0 to 1: it grows out of his hand */
  readonly shown: Uniform<number> = { value: 0 };
  private readonly trail: [outer: number, inner: number];

  constructor(
    kind: string,
    private readonly held: number[][],
  ) {
    const tool = TOOLS[kind]();
    this.group = tool.group;
    this.trail = tool.trail;
    const uniforms = { uShown: this.shown };
    this.group.traverse(part => {
      if (!(part instanceof THREE.Mesh)) {
        return;
      }
      patchMaterial(part.material, 'in hand', {
        vertex: arriveVertex,
        fragment: `${arriveFragment}\n${arriveLitFragment}`,
        uniforms,
      });
      const shadow = new THREE.MeshDepthMaterial();
      patchMaterial(shadow, 'in hand', { vertex: arriveVertex, fragment: arriveFragment, uniforms });
      part.customDepthMaterial = shadow;
    });
  }

  /** Puts it in his hands as they are at one moment of the recording. */
  moveTo(moment: number): void {
    const saved = readCurve(this.held, moment);
    const grip = new THREE.Vector3(saved[0], saved[1], saved[2]);
    const up = new THREE.Vector3(saved[3], saved[4], saved[5]).sub(grip).normalize();
    const front = new THREE.Vector3(saved[6], saved[7], saved[8]).sub(grip);
    front.addScaledVector(up, -front.dot(up)).normalize();
    const side = new THREE.Vector3().crossVectors(up, front);
    const { matrix, position, quaternion, scale } = this.group;
    matrix.makeBasis(side, up, front).setPosition(grip);
    matrix.decompose(position, quaternion, scale);
  }

  /** The two edges of the part that leaves a trail of light. */
  edgesAt(moment: number): [outer: Point, inner: Point] {
    const saved = readCurve(this.held, moment);
    const up = [saved[3] - saved[0], saved[4] - saved[1], saved[5] - saved[2]];
    const length = Math.hypot(...up) || 1;
    return this.trail.map(along => up.map((v, a) => saved[a] + (v / length) * along)) as [Point, Point];
  }
}
