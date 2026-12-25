// The whole page: one object of every kind, and all of them know each other through it. (So pressing a muscle can
// move the camera, light him up, change the words and make a sound.) What changes while it runs is in state.ts.
import { CameraControl } from './camera/camera-control';
import { Framing } from './camera/framing';
import type { Content } from './data/types';
import type { Figure } from './figure/figure';
import { Picker } from './figure/picker';
import { PoseStore } from './figure/pose-store';
import { Hall } from './hall/hall';
import { Controls } from './input/controls';
import { Hand } from './input/hand';
import { Pointing } from './input/pointing';
import { StillMouse } from './input/still-mouse';
import { Highlight } from './light/highlight';
import { Motes } from './light/motes';
import { Loop } from './loop';
import { CameraCarry } from './movement/camera-carry';
import { Cues } from './movement/lift-cues';
import { MovementLibrary } from './movement/movement-library';
import { Player } from './movement/player';
import { type Grip, Pulldown } from './movement/pulldown';
import { BrowserHistory } from './navigation/browser-history';
import { Rehearsal } from './rehearsal';
import type { Studio } from './scene/studio';
import { Sound } from './sound/sound';
import { makeState, type State } from './state';
import { find } from './ui/dom';
import { Label } from './ui/label';
import { MusclePage } from './ui/muscle-page';
import { PlayerControls } from './ui/player-controls';
import { Sheet } from './ui/sheet';
import { Strip } from './ui/strip';
import { WorkoutPage } from './ui/workout-page';
import { WayIn } from './way-in/way-in';

/** What has to be loaded before the page can begin. */
export interface Loaded {
  root: HTMLElement;
  content: Content;
  studio: Studio;
  figure: Figure;
  grips: Grip[];
}

export class App {
  readonly root: HTMLElement;
  readonly content: Content;
  readonly state: State = makeState();
  /** this visitor asked their computer for less movement */
  readonly reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- what is seen and heard
  readonly studio: Studio;
  readonly figure: Figure;
  readonly poses: PoseStore;
  readonly motes: Motes;
  readonly hall: Hall;
  readonly highlight: Highlight;
  readonly sound: Sound;

  // ---- time
  readonly loop: Loop;
  readonly rehearsal: Rehearsal;
  readonly wayIn: WayIn;

  // ---- the camera, and what it can see
  readonly camera: CameraControl;
  readonly framing: Framing;
  readonly picker: Picker;

  // ---- his movements
  readonly movements: MovementLibrary;
  readonly player: Player;
  readonly pulldown: Pulldown;
  readonly cues: Cues;
  readonly carry: CameraCarry;

  // ---- the words
  readonly label: Label;
  readonly musclePage: MusclePage;
  readonly workoutPage: WorkoutPage;
  readonly strip: Strip;
  readonly sheet: Sheet;
  readonly history: BrowserHistory;

  // ---- what the visitor does
  readonly pointing: Pointing;
  readonly stillMouse: StillMouse;
  readonly playerControls: PlayerControls;
  readonly hand: Hand;
  readonly controls: Controls;

  constructor({ root, content, studio, figure, grips }: Loaded) {
    this.root = root;
    this.content = content;
    this.studio = studio;
    this.figure = figure;
    this.poses = new PoseStore(studio, figure.count);
    this.motes = new Motes(studio, figure);
    this.hall = new Hall(studio);
    studio.scene.add(this.hall.group);
    this.highlight = new Highlight(this);
    this.sound = new Sound(find(root, '.sound'));

    this.loop = new Loop(this);
    this.rehearsal = new Rehearsal(this);
    this.wayIn = new WayIn(this);

    this.camera = new CameraControl(this);
    this.framing = new Framing(this);
    this.picker = new Picker(studio, figure);

    this.movements = new MovementLibrary(this);
    this.player = new Player(this);
    this.pulldown = new Pulldown(this, grips);
    this.cues = new Cues(this);
    this.carry = new CameraCarry(this);

    this.label = new Label(this);
    this.musclePage = new MusclePage(this);
    this.workoutPage = new WorkoutPage(this);
    this.strip = new Strip(this);
    this.sheet = new Sheet(this);
    this.history = new BrowserHistory(this);

    // these listen to the page, and some of them need others from above to begin with
    this.pointing = new Pointing(this);
    this.stillMouse = new StillMouse(this);
    this.playerControls = new PlayerControls(this);
    this.hand = new Hand(this);
    this.controls = new Controls(this);
  }
}
