// American football: he runs into two defenders and through them. The field is carried past underneath him, so the
// camera can stay close.
import * as THREE from 'three';
import { readCurve, readLine } from '../../maths/keyframes';
import { clamp01, smoothest } from '../../maths/numbers';
import type { Uniform } from '../../scene/room';
import { roundHim } from '../fit-view';
import { Ground } from '../ground';
import { GroundSign } from '../ground-sign';
import { OtherMan } from '../other-man';
import type { Behaviour, Place, PlaceMoment, PlacePlan } from '../place';
import { Puffs } from '../puffs';
import { ALL_GONE, letComeApart, putWhereSaved } from '../worn';
import { americanFootball, chestPads, shoulderCap } from '../worn/football-gear';
import { helmet } from '../worn/headgear';

const YARD = 91.44;
const TEN_YARDS = 10 * YARD;
/** What stands on the field every ten yards. */
const YARD_NUMBERS = [50, 40, 30, 20, 10, 20, 30, 40];

export const gridiron: PlacePlan = {
  build(place) {
    place.behaviour = new RunIntoContact(place);
    place.light([0, 90, 60], 420, 0.8);
    place.far.value = 1500;
    place.middle.value.set(0, 120);
    place.turningPoint = place.data.mark ?? 0;
    place.size = 3200;
    place.shots = {
      ready: { yaw: 52, pitch: 5, mustSee: [...roundHim(186, 0, 0, 62), ...roundHim(176, -30, 170, 40)] },
      flight: {
        yaw: 78,
        pitch: 5,
        leaves: -0.22,
        takes: 1.5,
        mustSee: [...roundHim(186, 0, 0, 70), ...roundHim(150, 0, 128, 60), ...roundHim(60, 0, -90, 60)],
      },
    };
  },
};

class RunIntoContact implements Behaviour {
  private readonly field = new THREE.Group();
  private readonly signs: { sign: GroundSign; at: number }[] = [];
  private readonly gone: Uniform<number> = { value: 1 };
  private readonly helmet = letComeApart(helmet('#8d97a3', '#aab4bf'), this.gone);
  private readonly ball = letComeApart(americanFootball(), this.gone);
  private readonly defenders: OtherMan[];
  /** seconds since each defender's part began, one frame ago */
  private readonly lastPart: (number | undefined)[] = [];
  private readonly turf: Puffs;
  /** how far he has run in every moment */
  private readonly ways: number[][];
  private rounds = 0;
  private lastMoment: number | null = null;
  private lastWay: number | undefined;
  private age = 0;

  constructor(private readonly place: Place) {
    this.ways = place.data.go!.map(way => [way]);
    this.paintField();
    place.add(this.helmet, this.ball);
    // the other team is in blue, so you can tell who is who
    const kit = { uBody: '#1b2027', uSkin: '#0c0e11', uTendon: '#1b2027' };
    this.defenders = place.data.men!.map(
      (_, i) =>
        new OtherMan(place, i, kit, {
          head: helmet('#1d438f', '#8d98a5'),
          chest: chestPads('#17326b'),
          'clav.L': shoulderCap(1, '#1f4691'),
          'clav.R': shoulderCap(-1, '#1f4691'),
        }),
    );
    this.turf = new Puffs(place, 160, [0.34, 0.42, 0.4]);
    place.add(this.turf.mesh);
  }

  private paintField(): void {
    const { place, field } = this;
    const ground = new Ground(place, { kind: 'field', colour: [0.018, 0.056, 0.03], size: 3600 });
    for (let i = -7; i <= 7; i++) {
      ground.line(-2400, i * YARD * 5, 2400, i * YARD * 5, 9);
    }
    for (let i = -36; i <= 36; i++) {
      for (const x of i % 5 ? [-250, 250, -1050, 1050] : []) {
        ground.line(x - 24, i * YARD, x + 24, i * YARD, 7, 0.85);
      }
    }
    field.add(ground.build());
    for (let k = -3; k <= 3; k++) {
      for (const side of [-1, 1]) {
        const sign = new GroundSign(place, '50', 260);
        sign.mesh.position.set(side * 560, 0.06, k * TEN_YARDS);
        sign.mesh.rotation.y = (side * Math.PI) / 2;
        field.add(sign.mesh);
        this.signs.push({ sign, at: k });
      }
    }
    place.add(field);
  }

  restart(): void {
    this.rounds = 0;
    this.lastMoment = null;
    this.lastPart.length = 0;
    if (!this.place.group.visible) {
      this.defenders.forEach(man => man.hide());
    }
  }

  step({ seconds, time, moment }: PlaceMoment): void {
    const { place } = this;
    const { finish, ready, keys, wear, oval, step = 0 } = place.data;
    const hasStartedAgain = this.lastMoment !== null && this.lastMoment > finish && moment <= ready + 1;
    if (hasStartedAgain) {
      this.rounds++;
    }
    this.lastMoment = moment;
    this.age += seconds;
    const way = this.wayAt(moment) + this.rounds * step;
    this.moveField(way);

    this.gone.value = 1 - smoothest((place.shown - 0.28) / 0.5);
    this.helmet.visible = this.ball.visible = this.gone.value < ALL_GONE;
    putWhereSaved(this.helmet, wear!.head, moment);
    putWhereSaved(this.ball, oval!, moment);

    const isPlaying = seconds > 0 && time !== null;
    const over = clamp01((moment - finish) / (keys - 1 - finish));
    this.defenders.forEach((man, i) => this.moveDefender(man, i, moment, over, isPlaying));

    // what is thrown up stays with the ground it came from
    const drift = seconds > 0 && this.lastWay !== undefined ? -(way - this.lastWay) / seconds : 0;
    this.turf.step(seconds, [0, 0, drift], 150, 0.8);
    this.lastWay = way;
  }

  /** How far he has run by then. */
  private wayAt(moment: number): number {
    return readCurve(this.ways, moment)[0];
  }

  /** Every ten yards the field looks the same again, except for the numbers. */
  private moveField(way: number): void {
    const tens = Math.floor(way / TEN_YARDS);
    this.field.position.z = -(way - tens * TEN_YARDS);
    this.place.run.value = tens * TEN_YARDS;
    for (const { sign, at } of this.signs) {
      sign.write(String(YARD_NUMBERS[(((tens + at) % 8) + 8) % 8]));
    }
  }

  /** `over`: how far he is on his way back for another go, 0 to 1. The next defenders come in the second half of it. */
  private moveDefender(man: OtherMan, i: number, moment: number, over: number, isPlaying: boolean): void {
    const { place } = this;
    const isNext = over > 0.46;
    const part = isNext ? -2 : readLine(place.data.real!, moment) - man.at;
    const notYetHere = 1 - smoothest((place.shown - 0.3) / 0.55);
    const gone = isNext ? 1 - smoothest((over - 0.5 - i * 0.06) / 0.4) : smoothest((over - i * 0.05) / 0.36);
    const aside = part > 0.03 ? 60 * (1 - Math.exp(-9 * (part - 0.03))) : 0;
    const x = man.x - aside;
    const z = man.z - this.wayAt(moment) + (isNext ? (place.data.step ?? 0) : 0);
    if (!man.show(part, Math.max(notYetHere, gone), [x, 0, z], this.age)) {
      return;
    }
    const before = this.lastPart[i];
    this.lastPart[i] = part;
    if (!isPlaying || before === undefined) {
      return;
    }
    const [sin, cos] = [Math.sin(man.turn), Math.cos(man.turn)];
    if (before < 0 && part >= 0 && part < 0.2) {
      // the hit: turf flies up under their feet
      const from = [man.x + 8, 4, man.z - this.wayAt(moment) + 6];
      this.turf.burst(from, [-sin * 90, 110, -cos * 90], 34, 26, 0.55);
    }
    if (before < 0.45 && part >= 0.45 && part < 0.65) {
      // and again where he lands on his back
      const from = [x - sin * 90, 5, man.z - this.wayAt(moment) - cos * 90];
      this.turf.burst(from, [0, 120, 0], 44, 46, 0.6);
    }
  }
}
