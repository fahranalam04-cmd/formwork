// The name of the page, set in the room behind him, so that his plates pass in front of it.
import * as THREE from 'three';
import { ease } from '../maths/numbers';
import type { Studio } from '../scene/studio';

/** How large the letters are drawn, in pixels: the picture of each word is then scaled to the page. */
const FONT_SIZE = 400;
const PICTURE_HEIGHT = 460;
const BASELINE = 350;

export interface NameStyle {
  font: string;
  weight: string;
  stretch: string;
  /** space between the letters, in parts of their size */
  tracking: number;
}

interface Word {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  texture: THREE.Texture;
  /** how wide it is, in parts of the letter size */
  width: number;
}

export class NameBehind {
  /** it comes up after the page has appeared */
  brightness = 1;
  private words: Word[] = [];

  constructor(private readonly studio: Studio) {}

  async write(words: string[], style: NameStyle): Promise<void> {
    // if the typeface does not come, the name is written in another one
    await document.fonts.load(`${style.weight} 40px "${style.font}"`, words.join('')).catch(() => null);
    this.words = words.map(word => drawWord(word, style));
    for (const { mesh } of this.words) {
      this.studio.scene.add(mesh);
      this.studio.notInMirror.push(mesh);
    }
  }

  /** Laid out against the page, however the camera stands. `gone`: 0 it is there, 1 it has gone. */
  place(gone: number, isPhone: boolean): void {
    if (!this.words.length) {
      return;
    }
    const { camera, width, height, lastView } = this.studio;
    const at = new THREE.Vector3(...(lastView?.at ?? [0, 0, 0]));
    const distance = camera.position.distanceTo(at) + 62;
    const perPixel = (2 * distance * Math.tan((camera.fov * Math.PI) / 360)) / height;
    const { size, y, middles } = isPhone
      ? this.besideEachOther(width, height)
      : this.eitherSide(width, height);
    this.words.forEach(({ mesh, width: wide }, i) => {
      const outwards = isPhone ? 0 : (i ? 1 : -1) * gone * gone * width * 0.1;
      const x = middles[i] + outwards;
      mesh.material.opacity = (1 - ease(gone * 1.15)) * this.brightness;
      mesh.visible = mesh.material.opacity > 0.003;
      mesh.matrix
        .makeScale(wide * size * perPixel, (PICTURE_HEIGHT / FONT_SIZE) * size * perPixel, 1)
        .setPosition(x * perPixel, y * perPixel, -distance)
        .premultiply(camera.matrixWorld);
      mesh.matrixWorldNeedsUpdate = true;
    });
  }

  /** One word on each side of him. */
  private eitherSide(width: number, height: number): { size: number; y: number; middles: number[] } {
    const margin = 44;
    const gap = Math.max(96, height * 0.205);
    const [first, second] = this.words.map(word => word.width);
    const size = Math.min((width / 2 - gap - margin) / Math.max(first, second), height * 0.36);
    return { size, y: height * -0.02, middles: [-gap - (first * size) / 2, gap + (second * size) / 2] };
  }

  /** On a phone both words stand above him, as one. */
  private besideEachOther(width: number, height: number): { size: number; y: number; middles: number[] } {
    const margin = 18;
    const closer = 0.06;
    const [first, second] = this.words.map(word => word.width);
    const size = (width - 2 * margin) / (first + second - closer);
    const left = margin - width / 2;
    return {
      size,
      y: height * 0.315,
      middles: [left + (first * size) / 2, left + (first - closer + second / 2) * size],
    };
  }

  remove(): void {
    for (const { mesh, texture } of this.words) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
      texture.dispose();
    }
    this.words = [];
  }
}

function drawWord(word: string, { font, weight, stretch, tracking }: NameStyle): Word {
  const canvas = document.createElement('canvas');
  const pen = canvas.getContext('2d')!;
  const choosePen = (): void => {
    pen.font = `${weight} ${FONT_SIZE}px "${font}"`;
    pen.fontStretch = stretch as CanvasFontStretch;
    pen.letterSpacing = `${tracking * FONT_SIZE}px`;
    pen.textBaseline = 'alphabetic';
  };
  choosePen();
  canvas.width = Math.ceil(pen.measureText(word).width + 24);
  canvas.height = PICTURE_HEIGHT;
  choosePen(); // a canvas forgets its pen when its size changes
  const shade = pen.createLinearGradient(0, 40, 0, 400);
  shade.addColorStop(0, '#ffffff');
  shade.addColorStop(1, '#7d8792');
  pen.fillStyle = shade;
  pen.fillText(word, 8, BASELINE);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, color: '#c9d0d8' }),
  );
  const width = canvas.width / FONT_SIZE;
  mesh.userData.em = width;
  mesh.matrixAutoUpdate = false;
  mesh.frustumCulled = false;
  mesh.renderOrder = -3;
  return { mesh, texture, width };
}
