// Every part of the body the figure is made of, and how the camera looks at each one.

/** The parts that have a page of their own, in the order "Next" goes through them. */
export const MUSCLES = [
  'chest',
  'front-delt',
  'side-delt',
  'rear-delt',
  'biceps',
  'triceps',
  'forearms',
  'abs',
  'obliques',
  'lats',
  'traps',
  'upper-back',
  'lower-back',
  'glutes',
  'quads',
  'adductors',
  'hamstrings',
  'calves',
  'shins',
  'neck',
] as const;
export type MuscleId = (typeof MUSCLES)[number];

/** Every part, in the order the figure's file numbers them (zone.bin). */
export const PARTS = [
  ...MUSCLES,
  'serratus',
  'outer-hip',
  'bone',
  'skin',
  'deep',
  'cuff',
  'head',
  'hands',
  'feet',
  'knees',
  'ribs',
  'spine',
  'hip-bone',
  'collarbone',
] as const;
export type PartId = (typeof PARTS)[number];

/** Parts nobody asks about: pointing at them does nothing. */
export const UNNAMED: readonly PartId[] = ['deep', 'bone', 'skin'];

/** -1 his right side, 1 his left side, 0 the middle or both. */
export type Side = -1 | 0 | 1;

export const isMuscle = (part: string): part is MuscleId => (MUSCLES as readonly string[]).includes(part);

/** Parts with no lifts of their own: they are named, and that is all. */
export const NAMED_ONLY: Partial<Record<PartId, [name: string, what: string]>> = {
  head: ['Head', 'Your neck muscles hold it up and turn it.'],
  hands: ['Hand', 'Most of your grip comes from the forearm, not the hand.'],
  feet: ['Foot', 'Your calves point it down. Your shins pull it back up.'],
  knees: ['Knee', 'Your quads straighten it. Your hamstrings bend it.'],
  ribs: ['Rib cage', 'Lifts and opens each time you breathe in.'],
  spine: ['Spine', 'Your abs and lower back hold it steady.'],
  'hip-bone': ['Hip bone', 'Where your trunk and legs join.'],
  collarbone: ['Collarbone', 'Props your shoulder out to the side.'],
  serratus: ['Side of the ribs', 'Holds your shoulder blade against your ribs when you push or punch.'],
  'outer-hip': ['Outer hip', 'Lifts your leg to the side and keeps your hips level as you walk.'],
  cuff: ['Rotator cuff', 'Small muscles that turn your arm outward and keep the shoulder joint steady.'],
};

/** Left and right halves that read as one thing. */
export const ONE_IN_THE_MIDDLE: ReadonlySet<PartId> = new Set<PartId>([
  'chest',
  'abs',
  'lats',
  'traps',
  'upper-back',
  'lower-back',
  'glutes',
  'neck',
  'ribs',
  'spine',
  'head',
  'hip-bone',
]);
