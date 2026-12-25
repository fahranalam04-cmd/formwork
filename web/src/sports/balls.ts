// The balls, at their real size. The seams and panels are drawn on a flat picture that is wrapped round the ball.
import * as THREE from 'three';
import { finish, pale } from './finishes';

const WIDTH = 1024;
const HEIGHT = 512;

interface Wrapped {
  radius: number;
  colour: string;
  lines: string;
  /** how deep the lines are pressed in */
  depth?: number;
}

function wrappedBall(
  { radius, colour, lines, depth = 0.35 }: Wrapped,
  draw: (picture: CanvasRenderingContext2D) => void,
): THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial> {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const picture = canvas.getContext('2d')!;
  picture.fillStyle = colour;
  picture.fillRect(0, 0, WIDTH, HEIGHT);
  picture.strokeStyle = picture.fillStyle = lines;
  picture.lineWidth = 9;
  picture.lineCap = 'round';
  draw(picture);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return new THREE.Mesh(
    new THREE.SphereGeometry(radius, 48, 32),
    new THREE.MeshPhysicalMaterial({
      map: texture,
      bumpMap: texture,
      bumpScale: depth,
      roughness: 0.62,
      clearcoat: 0.12,
      envMapIntensity: 1.1,
    }),
  );
}

/** A small ball glows a little, so it can be followed against the dark. */
function glow(
  ball: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>,
  colour: string,
  strength: number,
): THREE.Mesh {
  ball.material.emissive = new THREE.Color(colour);
  ball.material.emissiveIntensity = strength;
  return ball;
}

function line(picture: CanvasRenderingContext2D, points: [number, number][]): void {
  picture.beginPath();
  points.forEach(([x, y]) => picture.lineTo(x, y));
  picture.stroke();
}

const baseball = (): THREE.Object3D =>
  glow(
    wrappedBall({ radius: 3.7, colour: '#dde3ea', lines: '#7c2c28', depth: 0.3 }, picture => {
      const seam = (i: number): [number, number] => [
        (i / 240) * WIDTH,
        256 + Math.sin((i / 240) * Math.PI * 4) * 128,
      ];
      picture.lineWidth = 7;
      line(
        picture,
        Array.from({ length: 241 }, (_, i) => seam(i)),
      );
      picture.lineWidth = 4;
      for (let i = 0; i < 240; i += 5) {
        const [x, y] = seam(i);
        line(picture, [
          [x - 7, y - 11],
          [x + 7, y + 11],
        ]);
      }
    }),
    '#b9c4d0',
    0.2,
  );

function golf(): THREE.Object3D {
  const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(2.14, 5), pale(0.35));
  ball.material.flatShading = true;
  return glow(ball, '#b9c4d0', 0.22);
}

const tennis = (): THREE.Object3D =>
  glow(
    wrappedBall({ radius: 3.35, colour: '#b9cc58', lines: '#f1f5ea', depth: 0.2 }, picture =>
      line(
        picture,
        Array.from({ length: 201 }, (_, i): [number, number] => [
          (i / 200) * WIDTH,
          256 + Math.sin((i / 200) * Math.PI * 4) * 120,
        ]),
      ),
    ),
    '#a8bb52',
    0.14,
  );

const basketball = (): THREE.Object3D =>
  wrappedBall({ radius: 12, colour: '#c4622a', lines: '#140c08' }, picture => {
    line(picture, [
      [0, 256],
      [WIDTH, 256],
    ]);
    for (const x of [0, 512, 1024, 256, 768]) {
      line(picture, [
        [x, 0],
        [x, HEIGHT],
      ]);
    }
    for (const x of [256, 768]) {
      picture.beginPath();
      picture.ellipse(x, 256, 150, 190, 0, 0, 7);
      picture.stroke();
    }
  });

/** A football is a ball of triangles; the ones near the twelve corners of an icosahedron are the black patches. */
function football(): THREE.Object3D {
  const geometry = new THREE.IcosahedronGeometry(11, 5);
  const points = geometry.attributes.position;
  const icosahedron = new THREE.IcosahedronGeometry(1, 0).attributes.position;
  const corners: THREE.Vector3[] = [];
  for (let i = 0; i < icosahedron.count; i++) {
    const corner = new THREE.Vector3().fromBufferAttribute(icosahedron, i).normalize();
    if (!corners.some(other => other.distanceTo(corner) < 0.01)) {
      corners.push(corner);
    }
  }
  const colours = new Float32Array(points.count * 3);
  const point = new THREE.Vector3();
  const middle = new THREE.Vector3();
  for (let i = 0; i < points.count; i += 3) {
    middle.set(0, 0, 0);
    for (let k = 0; k < 3; k++) {
      middle.add(point.fromBufferAttribute(points, i + k));
    }
    middle.normalize();
    const isBlack = corners.some(corner => corner.dot(middle) > 0.945);
    for (let k = 0; k < 3; k++) {
      colours.set(isBlack ? [0.035, 0.04, 0.048] : [0.62, 0.66, 0.71], (i + k) * 3);
    }
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  const material = pale(0.55);
  material.color.set('#fff');
  material.vertexColors = true;
  return new THREE.Group().add(new THREE.Mesh(geometry, material));
}

const volleyball = (): THREE.Object3D =>
  wrappedBall({ radius: 10.5, colour: '#c3cad2', lines: '#1b2636' }, picture => {
    const panel = 171;
    // blue and white panels
    picture.fillStyle = '#2a5596';
    for (const i of [0, 2, 4]) {
      picture.fillRect(i * panel, 0, panel, HEIGHT);
    }
    for (let i = 0; i < 6; i++) {
      const x = i * panel;
      line(picture, [
        [x, 0],
        [x, HEIGHT],
      ]);
      for (const k of [57, 114]) {
        const isCrosswise = i % 2 === 1;
        line(
          picture,
          isCrosswise
            ? [
                [x, k * 1.5 + 128],
                [x + panel, k * 1.5 + 128],
              ]
            : [
                [x + k, 0],
                [x + k, HEIGHT],
              ],
        );
      }
    }
  });

/** A cork with sixteen feathers. */
function shuttle(): THREE.Object3D {
  const group = new THREE.Group();
  const cork = new THREE.Mesh(new THREE.SphereGeometry(1.3, 20, 14), pale(0.5));
  cork.scale.set(1, 1.05, 1);
  group.add(cork);
  const material = finish('#e6ecf3', 0.7, 0, {
    side: THREE.DoubleSide,
    emissive: new THREE.Color('#b9c4d0'),
    emissiveIntensity: 0.22,
  });
  const outline = new THREE.Shape(
    [
      [-0.12, 0],
      [-0.18, 3],
      [-0.72, 4.1],
      [-0.62, 6.2],
      [0, 6.8],
      [0.62, 6.2],
      [0.72, 4.1],
      [0.18, 3],
      [0.12, 0],
    ].map(([x, y]) => new THREE.Vector2(x, y)),
  );
  for (let i = 0; i < 16; i++) {
    const feather = new THREE.Mesh(new THREE.ShapeGeometry(outline), material);
    feather.rotation.x = 0.3;
    feather.position.set(0, 0.6, 0.95);
    const turned = new THREE.Group().add(feather);
    turned.rotation.y = (i / 16) * Math.PI * 2;
    group.add(turned);
  }
  return group;
}

/** By the name in the movement's file. */
export const BALLS: Record<string, () => THREE.Object3D> = {
  baseball,
  golf,
  tennis,
  basketball,
  football,
  volleyball,
  shuttle,
};
