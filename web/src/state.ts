// Everything about the page that changes while somebody uses it, in one place. The parts of the page (see app.ts)
// read it and change it; nothing else is remembered anywhere that matters.
import type { Point, View } from './camera/view';
import type { MuscleId, PartId, Side } from './data/muscles';
import type { Performance } from './movement/performance';

/** A part of him that is pointed at. */
export interface Target {
  part: PartId;
  side: Side;
  /** the side it was seen from, for parts that count as one in the middle */
  face?: Side;
  /** chosen from the list of names, not on the figure */
  fromList?: boolean;
  /** where the camera goes for it, once that has been worked out */
  view?: View;
}

/** The muscle whose page is open. */
export interface OpenMuscle {
  part: MuscleId;
  side: Side;
}

/** The lift or sport that is open. */
export interface Workout {
  id: string;
  isSport: boolean;
  /** the lat pulldown has a machine and a way of moving of its own, all others are played from saved movements */
  isPulldown: boolean;
  /** opened from the front page, so "Back" leads there */
  fromFront: boolean;
  /** the muscle that is lit, the ones that help, and the ones the lift is really for */
  main: MuscleId;
  helps: MuscleId[];
  own: MuscleId[];
  /** he has started: the message "Loading" is no longer needed */
  hasBegun: boolean;
  paused: boolean;
  /** the place on the strip he is being pulled to by hand, 0 to 1, or null */
  seek: number | null;
  /** how fast time goes for him right now: 1 normal, .5 half speed, 0 paused, and everything in between */
  speed: number;
  /** how fast light flows along the muscle, and how hard it works, 0 to 1 */
  flowRate: number;
  work: number;
}

export interface State {
  /** a narrow screen: the words go under him instead of beside him */
  phone: boolean;
  /** where on the page the middle of the picture is, in parts of the page */
  focus: [x: number, y: number];
  pixelRatio: number;

  /** the part under the pointer, and the one the camera has moved in on */
  pointed: Target | null;
  closeUp: Target | null;
  open: OpenMuscle | null;
  workout: Workout | null;
  /** the phone's sheet with all sports and muscles is up */
  sheetOpen: boolean;

  /** the pointer on the picture in pixels, or null; and the mouse in parts of the page, for the gentle sway */
  pointer: [x: number, y: number] | null;
  mouse: [x: number, y: number];
  /** he is being turned by hand */
  dragging: boolean;
  /** how far he has been turned by hand while something is open, in degrees */
  spin: number;

  /** 0 he stands, 1 he is ready to begin (or seated); in between he is on his way */
  readiness: number;
  /** the movement that is being played */
  performance: Performance | null;
  /** how hard he pulls on the pulldown machine, 0 to 1 */
  effort: number;
  /** how far the camera is carried along with him, in centimetres */
  carried: Point;
  /** how much of his left and his right side is lit, for a lift done with one arm or leg */
  halves: [left: number, right: number];

  /** how much of the light is gone, 0 to 1. A little above 1: a few frames of full dark */
  dusk: number;
  /** how much light there is for dust and fibres to catch */
  roomLight: number;
  /** seconds since the page came up */
  age: number;
}

export const makeState = (): State => ({
  phone: false,
  focus: [-0.17, 0],
  pixelRatio: 1,
  pointed: null,
  closeUp: null,
  open: null,
  workout: null,
  sheetOpen: false,
  pointer: null,
  mouse: [0, 0],
  dragging: false,
  spin: 0,
  readiness: 0,
  performance: null,
  effort: 0,
  carried: [0, 0, 0],
  halves: [1, 1],
  dusk: 0,
  roomLight: 0,
  age: 0,
});
