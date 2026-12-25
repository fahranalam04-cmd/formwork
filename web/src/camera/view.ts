import type { MuscleId, PartId } from '../data/muscles';

export type Point = [x: number, y: number, z: number];

/** Where the camera is, said the way a photographer would. */
export interface View {
  /** the point it looks at, in centimetres (0, 0, 0 is the floor between his feet) */
  at: Point;
  /** how far round him it stands, in degrees: 0 is in front of him */
  yaw: number;
  /** how far it looks down, in degrees */
  pitch?: number;
  /** how close it is: how many centimetres of the world fit in the height of the picture */
  h: number;
  /** moves the whole picture sideways and up on the page, in parts of the page */
  shift?: [x: number, y: number];
  /** which way the lights face, when that is not the way the camera faces */
  light?: number;
}

/** For each muscle: turn, tilt, the height it looks at, sideways, and how many centimetres fill the picture. */
const MUSCLE_VIEWS: Record<MuscleId, [yaw: number, pitch: number, y: number, x: number, h: number]> = {
  chest: [24, 3, 136, 2, 58],
  'front-delt': [34, 6, 141, 16, 46],
  'side-delt': [72, 6, 140, 16, 46],
  'rear-delt': [138, 8, 141, 15, 48],
  biceps: [28, 2, 129, 21, 46],
  triceps: [128, 2, 129, 21, 50],
  forearms: [52, 0, 104, 27, 52],
  abs: [18, 2, 113, 1, 62],
  obliques: [56, 2, 113, 8, 60],
  lats: [150, 5, 121, 4, 70],
  traps: [160, 12, 150, 3, 50],
  'upper-back': [160, 6, 139, 5, 58],
  'lower-back': [170, 2, 107, 0, 52],
  glutes: [152, 0, 94, 4, 58],
  quads: [20, 2, 73, 6, 74],
  adductors: [4, 2, 78, 2, 62],
  hamstrings: [162, 0, 72, 5, 70],
  calves: [150, 0, 36, 7, 62],
  shins: [34, 0, 34, 8, 60],
  neck: [32, 2, 151, 1, 42],
};

/** The parts that are only named: how close to come, in centimetres. */
export const PART_CLOSENESS: Partial<Record<PartId, number>> = {
  serratus: 52,
  'outer-hip': 60,
  cuff: 48,
  head: 52,
  hands: 46,
  feet: 56,
  knees: 56,
  ribs: 60,
  spine: 60,
  'hip-bone': 56,
  collarbone: 48,
};

export function viewOfMuscle(muscle: MuscleId): Required<Pick<View, 'at' | 'yaw' | 'pitch' | 'h'>> {
  const [yaw, pitch, y, x, h] = MUSCLE_VIEWS[muscle];
  return { yaw, pitch, h, at: [x, y, 0] };
}
