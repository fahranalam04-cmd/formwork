import * as THREE from 'three';
import type { Uniform } from '../scene/room';
import reveal from './shaders/reveal.glsl?raw';
import signFragment from './shaders/sign.frag.glsl?raw';
import signVertex from './shaders/sign.vert.glsl?raw';

const WIDTH = 256;
const HEIGHT = 160;

/** A number painted on the ground, which can be changed when it is out of sight. */
export class GroundSign {
  readonly mesh: THREE.Mesh;
  private written = '';
  private readonly texture: THREE.CanvasTexture;
  private readonly picture: CanvasRenderingContext2D;

  constructor(place: { reach: Uniform<number>; far: Uniform<number> }, text: string, size = 150) {
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    this.picture = canvas.getContext('2d')!;
    this.picture.fillStyle = '#fff';
    this.picture.font = '150px "Special Gothic Condensed", sans-serif';
    this.picture.textAlign = 'center';
    this.picture.textBaseline = 'middle';
    this.texture = new THREE.CanvasTexture(canvas);
    this.texture.anisotropy = 8;
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size * 0.625).rotateX(-Math.PI / 2).rotateY(Math.PI),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { picture: { value: this.texture }, uReach: place.reach, far: place.far },
        vertexShader: signVertex,
        fragmentShader: reveal + signFragment,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -4.3;
    this.write(text);
  }

  write(text: string): void {
    if (this.written === text) {
      return;
    }
    this.written = text;
    this.picture.clearRect(0, 0, WIDTH, HEIGHT);
    this.picture.fillText(text, WIDTH / 2, 88);
    this.texture.needsUpdate = true;
  }
}
