// A real pitch comes in, and he hits it over the fence. Home plate is beside him, the pitcher 18 metres away.
import type { Point } from '../../camera/view';
import { readLine } from '../../maths/keyframes';
import { clamp01, smoothest } from '../../maths/numbers';
import type { Uniform } from '../../scene/room';
import { roundHim } from '../fit-view';
import { throwTo } from '../flight';
import { OtherMan } from '../other-man';
import type { Behaviour, Place, PlaceMoment, PlacePlan } from '../place';
import { ALL_GONE, letComeApart, putWhereSaved } from '../worn';
import { cap } from '../worn/headgear';
import { Ballpark, FENCE } from './ballpark';

/** Seconds from the bat to the stands. */
const FLIGHT = 2.45;

export const baseball: PlacePlan = {
  build(place, ball) {
    const [x, z] = [ball[0], ball[2] - 30];
    new Ballpark(place, x, z);
    const lands: Point = [x + 900, 760, z + FENCE + 900];
    const gravity = 1350;
    const drag = 0.05;
    let isThere = false;
    place.throwBall(
      {
        from: ball,
        velocity: throwTo(ball, lands, FLIGHT, gravity, drag),
        gravity,
        drag,
        radius: 3.7,
        duration: 3.4,
        // it stays where it came down, between the seats
        meets: ({ at, velocity, time, hear }) => {
          if (time < FLIGHT) {
            return;
          }
          if (!isThere) {
            isThere = true;
            hear('land', 0.22);
          }
          at.splice(0, 3, ...lands);
          velocity.fill(0);
        },
      },
      { watchFor: 0.5 },
    );
    place.streakLength = 9;
    place.behaviour = new BatterAndPitcher(place);
    place.light([0, 90, 0], 520, 0.9);
    place.far.value = 11500;
    place.middle.value.set(0, 5200);
    const onTheWay = [0.5, 1, 1.5, 2, 2.5].map(seconds => place.flight!.at(seconds));
    place.shots = {
      ready: { yaw: -174, pitch: 4, mustSee: [...roundHim(238, 0, 0, 70), [x - 30, 0, z]] },
      flight: {
        yaw: -175,
        pitch: -2,
        leaves: 0.06,
        takes: 1.3,
        mustSee: [...roundHim(205, 0, 0, 56), ...onTheWay],
      },
    };
    place.size = 17000;
  },
};

class BatterAndPitcher implements Behaviour {
  private readonly gone: Uniform<number> = { value: 1 };
  private readonly helmet = letComeApart(cap('#4d5763', true), this.gone);
  private readonly others: OtherMan[];
  private age = 0;

  constructor(private readonly place: Place) {
    place.add(this.helmet);
    const kit = { uBody: '#93a3b6', uSkin: '#3a444f', uTendon: '#93a3b6' };
    this.others = place.data.men!.map((_, i) => new OtherMan(place, i, kit, { head: cap('#4a6282') }));
  }

  restart(): void {
    if (!this.place.group.visible) {
      this.others.forEach(man => man.hide());
    }
  }

  step({ seconds, moment }: PlaceMoment): void {
    const { shown, data } = this.place;
    this.age += seconds;
    this.gone.value = 1 - smoothest((shown - 0.28) / 0.5);
    this.helmet.visible = this.gone.value < ALL_GONE;
    putWhereSaved(this.helmet, data.wear!.head, moment);
    const notYetHere = 1 - smoothest((shown - 0.3) / 0.55);
    // on his way back for another go the pitcher leaves, and stands ready again in the second half of it
    const over = clamp01((moment - data.finish) / (data.keys - 1 - data.finish));
    const isNext = over > 0.46;
    const left = isNext ? 1 - smoothest((over - 0.5) / 0.4) : smoothest(over / 0.36);
    for (const man of this.others) {
      const part = isNext ? -2 : readLine(data.real!, moment) - man.at;
      man.show(part, Math.max(notYetHere, left), [man.x, 0, man.z], this.age);
    }
  }
}
