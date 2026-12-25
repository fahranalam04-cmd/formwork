import * as THREE from 'three';
import { LOOK } from './look';

/** How strong each lamp is when all the light is on: from the front, and from behind on both sides. */
const FULL = { key: 5.2, rimLeft: 4.2, rimRight: 4.6, fill: 0.34 };

function spotlight(
  position: [number, number, number],
  colour: string,
  intensity: number,
  angle: number,
): THREE.SpotLight {
  const light = new THREE.SpotLight(colour, intensity, 0, angle, 1, 0);
  light.position.set(...position);
  light.target.position.set(0, 105, 0);
  light.castShadow = true;
  light.shadow.mapSize.set(2048, 2048);
  light.shadow.bias = -0.0002;
  light.shadow.normalBias = 0.5;
  light.shadow.radius = 3.5;
  light.shadow.camera.near = 60;
  light.shadow.camera.far = 900;
  return light;
}

export class Lights {
  /** holds the three lamps, so they turn together with the camera */
  readonly rig = new THREE.Group();
  readonly key = spotlight([-230, 330, 260], LOOK.keyLight, FULL.key, 0.42);
  readonly rimLeft = spotlight([-300, 210, -250], LOOK.rimLight, FULL.rimLeft, 0.4);
  readonly rimRight = spotlight([310, 260, -230], LOOK.rimLight, FULL.rimRight, 0.4);
  readonly fill = new THREE.HemisphereLight(LOOK.rimLight, '#000', FULL.fill);
  /** one more lamp, dark until a sport has somewhere to light */
  readonly lamp = new THREE.SpotLight(LOOK.keyLight, 0, 0, 0.42, 1, 0);
  /** the strengths dim() works from: key, left rim, right rim */
  readonly full: [number, number, number] = [FULL.key, FULL.rimLeft, FULL.rimRight];

  constructor(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
    for (const light of [this.key, this.rimLeft, this.rimRight]) {
      this.rig.add(light, light.target);
    }
    for (const light of [this.rimLeft, this.rimRight]) {
      light.shadow.normalBias = 1.6;
      light.shadow.radius = 5;
    }
    scene.add(this.rig, this.fill, this.lamp, this.lamp.target);
    scene.environment = makeSoftboxes(renderer);
    scene.environmentIntensity = 0.42;
  }

  /** Each lamp as a part of its full strength. */
  dim(key: number, rimLeft: number, rimRight = rimLeft): void {
    this.key.intensity = this.full[0] * key;
    this.rimLeft.intensity = this.full[1] * rimLeft;
    this.rimRight.intensity = this.full[2] * rimRight;
  }
}

/** Big studio lamps that are only ever seen as reflections on him. */
function makeSoftboxes(renderer: THREE.WebGLRenderer): THREE.Texture {
  const room = new THREE.Scene();
  room.background = new THREE.Color('#020203');
  const softbox = (
    width: number,
    height: number,
    position: [number, number, number],
    power: number,
    colour: string,
  ): void => {
    const box = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(colour).multiplyScalar(power),
        side: THREE.DoubleSide,
      }),
    );
    box.position.set(...position);
    box.lookAt(0, 0, 0);
    room.add(box);
  };
  softbox(3, 7, [-6, 3, 5], 5.5, LOOK.keyLight);
  softbox(1.2, 9, [7, 1, -3], 9, LOOK.rimLight);
  softbox(1.2, 9, [-7, 1, -4], 7, LOOK.rimLight);
  softbox(6, 2.5, [0, 8, 0], 2.2, LOOK.keyLight);
  return new THREE.PMREMGenerator(renderer).fromScene(room, 0.035, 0.1, 50).texture;
}
