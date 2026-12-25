// What can be heard, and when: the way in, the page itself, a lift, a sport. How a sound is played is in
// sound-player.ts, how it is mixed in mixing-desk.ts.
import type { PartId } from '../data/muscles';
import { isSport, type SportId } from '../data/sports';
import { clamp } from '../maths/numbers';
import type { Landing } from '../way-in/pieces';
import { isTouch, nameOfTouch, playTouch, type Touch, weightOf } from './lift-sounds';
import { fromDecibels } from './mixing-desk';
import { allTakes, pointingNote, pressingNote } from './sound-names';
import { type Handle, remember, SoundPlayer } from './sound-player';
import {
  PLACES_GAIN,
  type ScoredSound,
  scoreRound,
  SCORES,
  type SportCue,
  SPORTS_GAIN,
} from './sport-scores';
import { planWayIn } from './way-in-sounds';

/** What happens to a weight on a cable, or to one he takes in his hands. */
export type LiftSound = 'arrive' | 'leave' | 'grip' | 'touch' | 'pull' | 'return' | 'down';

const NO_CUES: SportCue[] = [];

export class Sound extends SoundPlayer {
  private readonly sports = new Map<SportId, Promise<void>>();
  /** the sport he is at, and whether its place can be heard */
  private place: SportId | null = null;
  private isPlaceHeard = false;
  private round: { key: unknown[]; sounds: ScoredSound[] } | null = null;
  private arriving: Handle | null = null;
  private cable: Handle | null = null;

  // ---- the way in

  /** Enter was pressed with sound. `from`: that moment, `headAt`: seconds until his head lands. */
  startWayIn(landings: Landing[], from: number, headAt: number): void {
    this.isOn = true;
    remember(true);
    this.showSwitch();
    this.log.push({ t: from, mute: false });
    for (const { name, how, at } of planWayIn(landings, headAt)) {
      this.play(name, how, from + at * 1000);
    }
    this.startBed(4, from + (headAt + 0.5) * 1000);
  }

  /** The way in is cut short: his head lands after so many seconds. */
  skipWayIn(headAfter: number): void {
    if (!this.isOn) {
      return;
    }
    this.hush(0.22);
    const head = this.now() + headAfter * 1000;
    this.play('head', { gain: -3, send: -9 }, head);
    this.play('wave', { gain: -4, send: -10 }, head + 600);
  }

  // ---- using the page. x: where on the page, 0 left to 1 right

  nameAppears(part: PartId, x = 0.3): void {
    if (this.mayPlayAgain('tick', 95)) {
      this.play('tick', { gain: -4, rate: pointingNote(part), pan: (x - 0.5) * 0.7, send: -22 });
    }
  }

  /** `amount`: how far the camera goes, 0 to 1. */
  cameraMoves(seconds: number, amount: number): void {
    if (amount > 0.3 && this.mayPlayAgain('glide', 1200)) {
      this.play('glide', {
        gain: -14 + 6 * clamp(amount, 0, 1),
        rate: clamp(1.05 / seconds, 0.4, 1.5),
        send: -20,
      });
    }
  }

  choose(x = 0.5, part?: PartId): void {
    this.play('choose', {
      gain: -5.5,
      rate: part ? pressingNote(part) : 0.749,
      pan: x * 0.3 - 0.15,
      send: -14,
    });
  }

  back(): void {
    this.play('back', { gain: -4, send: -16 });
  }

  // ---- a lift

  /** `reps`: how many he has done. `pull`: how far down the bar is as he leaves. `weight`: 0 light, 1 heavy. */
  liftSound(what: LiftSound, reps = 0, pull = 0, weight = 1): void {
    const lightness = 1 - weight;
    const quieter = -Math.min(8, reps * 2);
    switch (what) {
      case 'arrive':
        this.arriving = this.play('arrive', { gain: reps ? -5 : 0, send: -13 });
        break;
      case 'leave':
        this.arriving?.stop(0.35);
        this.cable?.stop(0.12);
        this.arriving = this.cable = null;
        this.play('depart', { gain: -6, send: -14 });
        if (pull > 0.2) {
          this.play('down', { gain: -6, send: -14 }, this.now() + 350);
        }
        break;
      case 'grip':
        this.play('grip', { gain: -1, send: -18 });
        break;
      case 'touch':
        this.play('grip', { gain: -9 + quieter / 2, rate: 0.9, send: -18 });
        break;
      case 'pull':
        this.cable = this.play('pull', { gain: quieter - 3 - 4 * lightness, send: -16 });
        break;
      case 'return':
        this.cable = this.play('return', {
          gain: quieter - (reps > 3 ? 6 : 0) - 4 * lightness,
          send: -18,
        });
        break;
      case 'down':
        this.play('down', { gain: 2 + quieter - 6 * lightness, rate: 1 + 0.16 * lightness, send: -14 });
        break;
    }
  }

  /** One moment of a lift: his foot, the plates, a pad, or what happens on the cable. */
  liftCue(touch: Touch): void {
    const { what, lift, reps, level, isLeaving } = touch;
    if (!isTouch(what)) {
      this.liftSound(what as LiftSound, reps, 0, weightOf(lift));
      return;
    }
    if (!(level > 0)) {
      return;
    }
    const name = nameOfTouch(what);
    const sinceLast = this.now() - (this.lastHeard[name] ?? -1e9);
    if (isLeaving && level >= 0.5 && sinceLast < (name === 'plates' ? 1100 : 500)) {
      return; // it has only just come to rest: it cannot land again
    }
    if (this.mayPlayAgain(name, 70)) {
      this.play(name, playTouch(touch));
    }
  }

  // ---- a sport

  protected override onSwitchedOn(): void {
    const { place } = this;
    if (place) {
      this.place = null;
      this.enterPlace(place);
    }
  }

  /** The files of a sport come only when it is opened. */
  fetchSport(sport: string): Promise<void> {
    if (!isSport(sport)) {
      return Promise.resolve();
    }
    this.load();
    const known = this.sports.get(sport);
    if (known) {
      return known;
    }
    const pack = `sound/${sport}.bin`;
    const files = allTakes(SCORES[sport].takes).map(name => [`${sport}/${name}`, pack, `${name}.flac`]);
    files.push([`${sport}/place`, pack, 'place.mp3']);
    const loading = this.ready
      .then(() => this.decode(files as [string, string, string][]))
      .catch((error: Error) => {
        this.sports.delete(sport);
        console.warn('no sound:', error.message);
      });
    this.sports.set(sport, loading);
    return loading;
  }

  /** Where he is now: a sport, or null for the page itself. */
  enterPlace(place: string | null, seconds = place ? 1.6 : 0.9): void {
    const before = this.place;
    if (place === before) {
      return;
    }
    const sport = place !== null && isSport(place) ? place : null;
    this.place = sport;
    if (before && this.isPlaceHeard) {
      this.setPlace(before, 0, seconds);
      this.isPlaceHeard = false;
    }
    if (sport && this.isOn) {
      void this.fetchSport(sport).then(() => {
        if (this.place === sport && this.isOn) {
          this.isPlaceHeard = true;
          this.setPlace(sport, fromDecibels(SCORES[sport].place + PLACES_GAIN), seconds);
        }
      });
    }
  }

  private setPlace(sport: SportId, volume: number, seconds: number): void {
    this.log.push({ t: this.now(), place: sport, to: volume, over: seconds });
    void this.wake().then(desk => {
      if (!volume || this.place === sport) {
        desk.setPlace(this.toContextTime(this.now()), `${sport}/place`, volume, seconds);
      }
    });
  }

  /** Every sound of one round, worked out once for as long as he stays at the same sport. */
  roundOf(sport: string, hisCues: SportCue[] = NO_CUES, ballCues: SportCue[] = NO_CUES): ScoredSound[] {
    if (!isSport(sport)) {
      return [];
    }
    const key = [sport, hisCues, ballCues];
    if (!this.round || this.round.key.some((part, i) => part !== key[i])) {
      this.round = { key, sounds: scoreRound(sport, hisCues, ballCues) };
    }
    return this.round.sounds;
  }

  playScored(sound: ScoredSound, sport: string, x = 0.3, round = 0): void {
    if (!isSport(sport)) {
      return;
    }
    const { later, send } = SCORES[sport];
    const level = sound.level ?? 1;
    const quieter = round ? (later?.[sound.name] ?? 0) : 0;
    if (level > 0 && quieter > -60) {
      this.play(`${sport}/${sound.name}`, {
        gain: sound.gain + quieter - Math.min(3, round) + SPORTS_GAIN + 20 * Math.log10(Math.min(1, level)),
        send: sound.send ?? send,
        pan: (x - 0.5) * 0.5,
      });
    }
  }
}
