import * as THREE from 'three';
import { mix, radians } from '../maths/numbers';
import type { Uniform } from '../scene/room';
import groundFragment from './shaders/ground.frag.glsl?raw';
import groundParts from './shaders/ground.pars.glsl?raw';
import groundVertex from './shaders/ground.vert.glsl?raw';
import noise from './shaders/noise.glsl?raw';
import reveal from './shaders/reveal.glsl?raw';

/** What a ground is made of. The shader has the same list. */
const FLOORS = { boards: 1, straw: 2, grass: 3, field: 4, smooth: 5, track: 6, gym: 7 } as const;

export type Colour = [red: number, green: number, blue: number];
type Corner = [x: number, z: number];

/** What a piece of ground is painted with. A line of another brightness is 1.5 more than that brightness. */
export const SECOND_COLOUR = -1;
const LINE = 1;

export interface GroundLook {
  kind: keyof typeof FLOORS;
  colour: Colour;
  secondColour?: Colour;
  /** it reaches this far to all sides, in centimetres */
  size?: number;
  glow?: number;
  /** how bright the painted lines are */
  markBrightness?: number;
}

export interface GroundPlace {
  reach: Uniform<number>;
  far: Uniform<number>;
  middle: Uniform<THREE.Vector2>;
  run: Uniform<number>;
  landing: Uniform<THREE.Vector4>;
  walls?: Uniform<THREE.Vector2>;
}

/** One flat sheet that takes his shadow, with the lines painted on it. Every method adds to the drawing. */
export class Ground {
  private pieces: [Corner, Corner, Corner, Corner, number][] = [];

  constructor(
    private readonly place: GroundPlace,
    private readonly look: GroundLook,
  ) {
    const { size = 2600 } = look;
    this.rect(-size, -size, size, size, 0);
  }

  /** Forgets the sheet itself: only lines, to be laid over another ground. */
  onlyLines(): this {
    this.pieces = [];
    return this;
  }

  rect(x0: number, z0: number, x1: number, z1: number, paint = LINE): this {
    return this.quad([x0, z0], [x1, z0], [x1, z1], [x0, z1], paint);
  }

  quad(a: Corner, b: Corner, c: Corner, d: Corner, paint = LINE): this {
    this.pieces.push([a, b, c, d, paint]);
    return this;
  }

  /** A line, a little longer than its two ends so that corners close. */
  line(x0: number, z0: number, x1: number, z1: number, width = 5, paint = LINE): this {
    const length = Math.hypot(x1 - x0, z1 - z0) || 1;
    const x = (((x1 - x0) / length) * width) / 2;
    const z = (((z1 - z0) / length) * width) / 2;
    return this.quad(
      [x0 - x - z, z0 - z + x],
      [x1 + x - z, z1 + z + x],
      [x1 + x + z, z1 + z - x],
      [x0 - x + z, z0 - z - x],
      paint,
    );
  }

  /** The outline of a rectangle. */
  box(x0: number, z0: number, x1: number, z1: number, width = 5): this {
    return this.line(x0, z0, x1, z0, width)
      .line(x1, z0, x1, z1, width)
      .line(x1, z1, x0, z1, width)
      .line(x0, z1, x0, z0, width);
  }

  /** Part of a circle, from one angle to another in degrees. */
  arc(x: number, z: number, radius: number, from: number, to: number, width = 5, paint = LINE): this {
    const steps = Math.ceil(Math.abs(to - from) / 3);
    const point = (degrees: number, r: number): Corner => [
      x + Math.sin(radians(degrees)) * r,
      z + Math.cos(radians(degrees)) * r,
    ];
    const [inner, outer] = [radius - width / 2, radius + width / 2];
    for (let i = 0; i < steps; i++) {
      const a = mix(from, to, i / steps);
      const b = mix(from, to, (i + 1) / steps);
      this.quad(point(a, inner), point(b, inner), point(b, outer), point(a, outer), paint);
    }
    return this;
  }

  disc(x: number, z: number, radius: number, paint = LINE): this {
    const point = (i: number): Corner => {
      const angle = (i / 48) * 2 * Math.PI;
      return [x + Math.sin(angle) * radius, z + Math.cos(angle) * radius];
    };
    for (let i = 0; i < 48; i++) {
      this.quad([x, z], point(i), point(i + 1), point(i + 1), paint);
    }
    return this;
  }

  build(): THREE.Mesh {
    const corners = this.pieces.length * 4;
    const position = new Float32Array(corners * 3);
    const normal = new Float32Array(corners * 3).map((_, i) => (i % 3 === 1 ? 1 : 0));
    const paint = new Float32Array(corners);
    const index: number[] = [];
    this.pieces.forEach(([a, b, c, d, painted], i) => {
      const first = i * 4;
      [a, b, c, d].forEach(([x, z], j) => position.set([x, 0.05, z], (first + j) * 3));
      paint.fill(painted, first, first + 4);
      index.push(first, first + 1, first + 2, first, first + 2, first + 3);
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geometry.setAttribute('paint', new THREE.BufferAttribute(paint, 1));
    geometry.setIndex(index);
    const ground = new THREE.Mesh(geometry, this.makeMaterial());
    ground.receiveShadow = true;
    ground.frustumCulled = false;
    ground.renderOrder = -4.5;
    return ground;
  }

  private makeMaterial(): THREE.ShaderMaterial {
    const { place, look } = this;
    return new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      lights: true,
      uniforms: {
        ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
        uReach: place.reach,
        far: place.far,
        middle: place.middle,
        uRun: place.run,
        landing: place.landing,
        wall: place.walls ?? { value: new THREE.Vector2(1e6, 1e6) },
        kind: { value: FLOORS[look.kind] },
        colour: { value: new THREE.Vector3(...look.colour) },
        secondColour: { value: new THREE.Vector3(...(look.secondColour ?? look.colour)) },
        glow: { value: look.glow ?? 1 },
        markBrightness: { value: look.markBrightness ?? 1 },
      },
      vertexShader: groundVertex,
      fragmentShader: `${groundParts}\n${reveal}\n${noise}\n${groundFragment}`,
    });
  }
}
