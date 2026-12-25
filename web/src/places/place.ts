// The place a sport or a lift happens in. It has directions of its own: +z is where the ball goes, +x is to his left,
// y is up, all in centimetres from the floor between his feet. It is drawn outward from him, and goes the same way.
import * as THREE from 'three';
import type { Goal } from '../camera/camera-control';
import type { Point } from '../camera/view';
import type { MuscleId } from '../data/muscles';
import type { CastData, MovementData } from '../data/types';
import type { Figure } from '../figure/figure';
import type { PoseStore } from '../figure/pose-store';
import { clamp, clamp01, radians, smoothest } from '../maths/numbers';
import type { Uniform } from '../scene/room';
import type { Studio } from '../scene/studio';
import { fitView, type MustSee, type Picture } from './fit-view';
import { Flight, type FlightSound, type Throw } from './flight';
import { FlightStreak } from './flight-streak';
import type { MovingGround } from './moving-ground';
import type { Net } from './net';
import type { PunchBag } from './sports/punch-bag';
import { vector } from './solids';
import { TURNED_VIEWS } from './turned-views';

/** Seconds for a place to arrive, and to go. */
const ARRIVES = 1.9;
const GOES = 0.85;

/** What is happening in one frame. */
export interface PlaceMoment {
  /** how long this frame is for the place: it stops, slows down and goes on with him */
  seconds: number;
  /** seconds into the movement, or null while he gets ready */
  time: number | null;
  /** the moment of the recording he is at */
  moment: number;
}

/** What moves in a place besides the ball and the nets. */
export interface Behaviour {
  step(now: PlaceMoment): void;
  /** he starts from the beginning again, or the place is gone */
  restart?(): void;
}

export interface Shot {
  yaw: number;
  pitch: number;
  mustSee: MustSee[];
}
/** Where the camera goes to see the ball fly: it leaves this many seconds after the hit, and takes so long. */
export interface FlightShot extends Shot {
  leaves: number;
  takes: number;
}

/** How a place is built. `turned`: how many degrees it is turned away from where the ball really goes. */
export interface PlacePlan {
  turned?: number;
  build(place: Place, ball: Point): void;
}

/** What a place needs from the rest of the page. */
export interface PlaceWorld {
  studio: Studio;
  figure: Figure;
  poses: PoseStore;
}

export class Place {
  readonly group = new THREE.Group();
  readonly studio: Studio;

  // ---- what its shaders read
  /** how far out it has been drawn */
  readonly reach: Uniform<number> = { value: 0 };
  /** how far from the camera the gym breaks away, on the way out */
  readonly clear: Uniform<number> = { value: 0 };
  /** how large one pixel is, one centimetre away from the camera */
  readonly pixel: Uniform<number> = { value: 0.0003 };
  /** the ground is dark this far from the middle */
  readonly far: Uniform<number> = { value: 1200 };
  readonly middle: Uniform<THREE.Vector2> = { value: new THREE.Vector2() };
  /** how far the ground has gone by under him */
  readonly run: Uniform<number> = { value: 0 };
  /** the ring where a ball lands: x, z, how large, how bright */
  readonly landing: Uniform<THREE.Vector4> = { value: new THREE.Vector4(0, 0, 0, 0) };
  readonly time: Uniform<number> = { value: 0 };
  walls?: Uniform<THREE.Vector2>;

  // ---- what the plan fills in
  shots: { ready: Shot; flight?: FlightShot; of?: Partial<Record<MuscleId, Shot>> } = {
    ready: { yaw: 0, pitch: 0, mustSee: [] },
  };
  /** what to look at instead when a phone shows his shins: only the lower half of everything */
  lowerHalf: MustSee[] | null = null;
  /** how far out it is drawn in the end */
  size = 1000;
  /** the second the camera leaves for the flight, in a sport without a ball */
  turningPoint = 0;
  /** seconds of flight that stay visible as a line of light */
  streakLength = 0.2;
  /** the studio's own floor would be in the way: a wall that goes on downwards, water */
  hidesStudioFloor = false;
  behaviour: Behaviour | null = null;
  movingGround: MovingGround | null = null;
  punchBag: PunchBag | null = null;

  /** how much of it is there, 0 to 1 */
  shown = 0;
  /** how fast time goes for it: 1 normal, 0 stopped, below zero backwards */
  flowRate = 1;
  /** the muscle that is lit: some are seen better from another side */
  muscle: MuscleId | null = null;
  /** which way it is turned in the room, in radians */
  readonly heading: number;
  /** where he stands when he is ready, in the place's own directions */
  readonly home: [x: number, z: number];
  /** the path of the ball after the hit, and what is heard on the way */
  flight: Flight | null = null;
  sounds: FlightSound[] = [];
  private readonly nets: Net[] = [];
  private readonly streak: FlightStreak | null = null;
  private lamp = { at: new THREE.Vector3(), width: 400, power: 1 };
  private lastBall: Point | null = null;
  private readonly views = new Map<string, Goal>();

  constructor(
    readonly id: string,
    readonly data: MovementData,
    /** how the others in the scene move */
    readonly cast: CastData | null,
    plan: PlacePlan,
    readonly world: PlaceWorld,
  ) {
    this.studio = world.studio;
    const { ball, hips, ready } = data;
    this.group.visible = false;
    this.heading = ball?.out ? Math.atan2(ball.out[0], ball.out[2]) + radians(plan.turned ?? 0) : 0;
    this.group.rotation.y = this.heading;
    this.group.updateMatrixWorld(true);
    const home = this.group.worldToLocal(vector(hips[ready]));
    this.home = [home.x, home.z];
    plan.build(this, ball ? this.group.worldToLocal(vector(ball.point)).toArray() : [0, 0, 0]);
    this.group.updateMatrixWorld(true);
    if (this.flight) {
      this.streak = new FlightStreak(this.flight, this.streakLength, ball?.r ?? 3, this);
      this.group.add(this.streak.mesh);
    }
    this.studio.notInMirror.push(this.group);
  }

  /** The studio forgets about it. Its shapes still have to be thrown away. */
  leaveStudio(): void {
    const { notInMirror } = this.studio;
    notInMirror.splice(notInMirror.indexOf(this.group), 1);
  }

  // ---- for the plans

  add(...things: THREE.Object3D[]): void {
    this.group.add(...things);
  }

  hang(net: Net): Net {
    this.nets.push(net);
    this.group.add(net.mesh);
    return net;
  }

  /** One more lamp, on what matters here besides him. */
  light(at: Point, width: number, power = 1): void {
    this.lamp = { at: vector(at), width, power };
  }

  /** `bounceSound`: what a bounce sounds like here. `watchFor`: seconds to go on watching after the last event. */
  throwBall(given: Throw, { bounceSound = 'bounce', watchFor = 1.2 } = {}): void {
    const flight = new Flight(given);
    const hit = this.data.ball?.at ?? 0;
    this.sounds = flight.sounds.map(([at, what, level]) => [
      at + hit,
      what === 'bounce' ? bounceSound : what,
      level,
    ]);
    const last = flight.sounds.findLast(sound => sound[1] !== 'bounce') ?? flight.sounds[0];
    flight.shownFor = Math.min(flight.duration - 0.02, (last?.[0] ?? 1) + watchFor);
    this.flight = flight;
  }

  // ---- for the page

  /** Seconds. */
  get movementLength(): number {
    return (this.data.warp.length - 1) / 60;
  }

  /** The second of the movement at which there is nothing left to see. */
  endsAt(movementLength: number): number {
    return this.flight ? (this.data.ball?.at ?? 0) + this.flight.shownFor : movementLength;
  }

  /** Where the ball is in the room, so many seconds after the hit. */
  ballAt(sinceHit: number): Point {
    return this.group.localToWorld(vector(this.flight?.at(sinceHit) ?? [0, 0, 0])).toArray();
  }

  /** The next go: everything hangs still again. */
  retake(): void {
    this.nets.forEach(net => net.reset());
    this.lastBall = null;
  }

  /** This muscle is seen from another side than the sport usually is. */
  hasOwnView(muscle: MuscleId): boolean {
    return !!TURNED_VIEWS[this.id]?.[muscle];
  }

  /**
   * Where the camera stands: beside him while he gets ready, then round behind him to see where the ball goes. Each
   * shot names what must be seen.
   */
  view(time: number | null, picture: Omit<Picture, 'fov'>): Goal {
    const { shots, muscle } = this;
    const hit = this.data.ball?.at ?? this.turningPoint;
    const flight = time !== null && shots.flight && time >= hit + shots.flight.leaves ? shots.flight : null;
    const key = `${!!flight}${muscle}${picture.phone}${picture.aspect.toFixed(3)}`;
    const known = this.views.get(key);
    if (known) {
      return known;
    }
    const shot = flight ?? (muscle && shots.of?.[muscle]) ?? shots.ready;
    const isSmallAndLow = picture.phone && muscle === 'shins';
    const mustSee = (isSmallAndLow && this.lowerHalf) || shot.mustSee;
    const points = mustSee.map(([x, y, z, radius]): MustSee => {
      const point = this.group.localToWorld(new THREE.Vector3(x, y, z));
      return [point.x, point.y, point.z, radius];
    });
    const turned = muscle && TURNED_VIEWS[this.id]?.[muscle];
    const yaw = (turned ? turned[flight ? 1 : 0] : shot.yaw) + THREE.MathUtils.radToDeg(this.heading);
    const fitted = fitView(points, yaw, shot.pitch, { ...picture, fov: this.studio.camera.fov });
    const view: Goal = { ...fitted, yaw, pitch: shot.pitch, seconds: flight?.takes };
    this.views.set(key, view);
    return view;
  }

  /** `isOn`: he is there. True while something still moves. */
  step(
    seconds: number,
    isOn: boolean,
    { time, moment, isStill = false }: { time: number | null; moment: number; isStill?: boolean },
  ): boolean {
    const { studio } = this;
    const change = seconds * (isOn ? 1 / ARRIVES : -1 / GOES);
    this.shown = isStill ? Number(isOn) : clamp01(this.shown + change);
    const flow = seconds * this.flowRate;
    const now: PlaceMoment = { seconds: clamp(flow, 0, 0.05), time, moment };
    this.group.visible = this.shown > 0;
    this.time.value += now.seconds;
    const pictureHeight = Math.max(1, studio.height * studio.renderer.getPixelRatio());
    this.pixel.value = ((Math.tan(radians(studio.camera.fov) / 2) * 2) / pictureHeight) * 0.62;
    const grown = smoothest(this.shown);
    this.reach.value = this.size * grown ** (isOn ? 1.7 : 2.2) * 1.18;
    studio.floor.material.uniforms.rings.value = 1 - smoothest(this.shown / 0.45);
    this.placeLamp(grown);
    if (this.hidesStudioFloor) {
      studio.floor.material.uniforms.strength.value = 1 - smoothest(this.shown / 0.5);
      studio.mirror.visible = this.shown < 0.25;
    }
    if (!this.group.visible) {
      this.nets.forEach(net => net.reset());
      this.behaviour?.restart?.();
      return false;
    }
    if (this.shown <= 0.02 && isOn) {
      this.behaviour?.restart?.();
    }
    this.behaviour?.step(now);
    this.movingGround?.step(flow, now);
    this.moveBall(isOn, now);
    return this.shown < 1 || time !== null || this.nets.some(net => net.isSwinging);
  }

  private placeLamp(strength: number): void {
    const { lamp } = this.studio.lights;
    const { at, width, power } = this.lamp;
    const target = this.group.localToWorld(at.clone());
    lamp.target.position.copy(target);
    lamp.target.updateMatrixWorld();
    lamp.position.set(
      target.x - Math.sin(this.heading) * width * 1.1,
      target.y + width * 2.6,
      target.z - Math.cos(this.heading) * width * 1.1,
    );
    lamp.intensity = 2.6 * power * strength;
  }

  /** What the ball does to the place: it pushes nets, draws a line of light, and leaves a ring where it lands. */
  private moveBall(isOn: boolean, { seconds, time }: PlaceMoment): void {
    const { flight } = this;
    if (!flight) {
      return;
    }
    const sinceHit = time === null ? -1 : time - (this.data.ball?.at ?? 0);
    const ball = flight.at(Math.max(0, sinceHit));
    const before = this.lastBall ?? ball;
    this.lastBall = ball;
    for (const net of this.nets) {
      if (time === null && !isOn) {
        net.reset();
      } else {
        const push = sinceHit > 0 && seconds > 0 ? net.pushedBy?.(ball, before) : null;
        net.step(Math.min(seconds, 0.034), push ?? null);
      }
    }
    this.drawLanding(flight, sinceHit);
    this.streak?.draw(sinceHit);
  }

  private drawLanding(flight: Flight, sinceHit: number): void {
    const bounce = flight.sounds.find(sound => sound[1] === 'bounce');
    const since = bounce ? sinceHit - bounce[0] : -1;
    if (!bounce || since <= 0 || since >= 0.8) {
      this.landing.value.w = 0;
      return;
    }
    const [x, , z] = flight.at(bounce[0]);
    const spread = this.id === 'golf' ? 5 : 1; // so far away that a small ring could not be seen
    this.landing.value.set(x, z, 4 + 60 * (1 - Math.exp(-since * 3.2)) * spread, (1 - since / 0.8) ** 1.6);
  }
}
