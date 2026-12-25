// The dark studio everything happens in: the renderer, the camera, the lights and the room.
import * as THREE from 'three';
import type { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import type { Reflector } from 'three/addons/objects/Reflector.js';
import type { Point, View } from '../camera/view';
import { radians } from '../maths/numbers';
import { type FilmSteps, type FilmUniforms, makeFilm } from './film';
import { Lights } from './lights';
import { type Backdrop, type Floor, makeBackdrop, makeFloor, makeMirror, type Uniform } from './room';

export class Studio {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(20, 1, 20, 30000);
  readonly lights: Lights;
  readonly backdrop: Backdrop;
  readonly floor: Floor;
  readonly mirror: Reflector;
  readonly composer: EffectComposer;
  readonly film: FilmUniforms;
  private readonly filmSteps: FilmSteps;
  /** seconds, for everything that drifts or sways */
  readonly time: Uniform<number> = { value: 0 };
  /** things that must not be seen in the polished floor */
  readonly notInMirror: THREE.Object3D[] = [];

  /** size of the picture on the page, in pixels */
  width = 1;
  height = 1;
  /** how far the whole picture is moved sideways and up, in parts of the page */
  shift: [x: number, y: number] = [0, 0];
  /** the view that is on the screen now */
  lastView: View | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    // looking for mistakes in every shader makes the page wait for the graphics driver, one shader after another
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false; // shadows are only drawn again when something moved

    this.lights = new Lights(this.scene, this.renderer);
    this.backdrop = makeBackdrop(this.time);
    this.floor = makeFloor();
    this.mirror = makeMirror(this.renderer, () => [this.backdrop, this.floor, ...this.notInMirror]);
    this.scene.add(this.backdrop, this.floor, this.mirror);

    const { composer, uniforms, steps } = makeFilm(this.renderer, this.scene, this.camera);
    this.composer = composer;
    this.film = uniforms;
    this.filmSteps = steps;
  }

  /** Call this when anything that throws a shadow has moved. */
  redrawShadows(): void {
    this.renderer.shadowMap.needsUpdate = true;
  }

  resize(width: number, height: number, pixelRatio = 1): void {
    this.width = width;
    this.height = height;
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height, false);
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(width, height);
    this.camera.aspect = width / height;
    this.backdrop.material.uniforms.resolution.value.set(width * pixelRatio, height * pixelRatio);
    this.film.size.value.set(width * pixelRatio, height * pixelRatio);
    this.movePicture(...this.shift);
  }

  /** Moves the whole picture on the page, so he can stand beside the words without the camera turning. */
  movePicture(x: number, y = 0): void {
    this.shift = [x, y];
    this.camera.setViewOffset(
      this.width,
      this.height,
      -x * this.width,
      y * this.height,
      this.width,
      this.height,
    );
    this.camera.updateProjectionMatrix();
    this.backdrop.material.uniforms.centre.value.set(0.5 + x, 0.56 + y);
  }

  /** Puts the camera somewhere, without changing the light. */
  aim(view: View): void {
    const yaw = radians(view.yaw);
    const pitch = radians(view.pitch ?? 0);
    const distance = view.h / 2 / Math.tan((this.camera.fov * Math.PI) / 360);
    const at = new THREE.Vector3(...view.at);
    this.camera.position
      .set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
      .multiplyScalar(distance)
      .add(at);
    this.camera.position.y = Math.max(9, this.camera.position.y); // never under the floor
    this.camera.lookAt(at);
    this.camera.updateMatrixWorld();
    if (view.shift) {
      this.movePicture(...view.shift);
    }
  }

  /** Shows a view: the camera, and the room and the lights that go with it. */
  show(view: View): void {
    this.aim(view);
    this.lastView = view;
    // the dark room goes where the camera goes, so its edge is never seen
    this.backdrop.position.copy(this.camera.position);
    const turn = radians(view.light ?? view.yaw);
    if (Math.abs(turn - this.lights.rig.rotation.y) > 0.004) {
      this.lights.rig.rotation.y = turn;
      this.scene.environmentRotation.y = turn;
      this.redrawShadows();
    }
  }

  /** How much of the light is gone: 0 none, 1 all of it. x: how far beside the middle of the page he stands. */
  setDusk(amount: number, x = 0.5): void {
    this.film.dusk.value.set(0.5 + x, 0.5, amount);
  }

  /** Where a point in the world lands on the page, in pixels. */
  toPage(point: Point | ArrayLike<number>): [x: number, y: number] {
    const v = new THREE.Vector3(point[0], point[1], point[2]).project(this.camera);
    return [(v.x * 0.5 + 0.5) * this.width, (0.5 - v.y * 0.5) * this.height];
  }

  /** Has the graphics driver get things ready beside the page, so nothing stops when they first appear. */
  async prepare(...things: THREE.Object3D[]): Promise<void> {
    this.renderer.setRenderTarget(this.composer.renderTarget1);
    const jobs = things.map(thing => {
      thing.traverse(part => {
        const material = (part as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
        for (const texture of [material?.map, material?.bumpMap]) {
          if (texture) {
            this.renderer.initTexture(texture);
          }
        }
      });
      return this.renderer.compileAsync(thing, this.camera, this.scene);
    });
    this.renderer.setRenderTarget(null);
    await Promise.all(jobs);
  }

  /** Everything in the room and every step of the film look, side by side, before the first picture is drawn. */
  async prepareFirstPicture(): Promise<void> {
    const { renderer, camera, composer } = this;
    const { between, last } = this.filmSteps;
    const room = this.prepare(this.scene);
    // on their own, not as things in the room: with its lamps they would be prepared as something else
    const onScreen = renderer.compileAsync(last, camera);
    renderer.setRenderTarget(composer.renderTarget1);
    const steps = renderer.compileAsync(between, camera);
    renderer.setRenderTarget(null);
    await Promise.all([room, onScreen, steps]);
  }

  render(seconds = 0): void {
    this.time.value = seconds;
    this.film.time.value = (seconds * 7.13) % 10;
    this.composer.render();
  }
}
