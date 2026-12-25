// Plays sounds. Nothing exists until a button is pressed, because browsers allow no sound before that. Every sound
// that is asked for is also written down, so that the same mix can be made again (see recording.ts).
import { readFile } from '../data/packs';
import { fromDecibels, MixingDesk, type PlayedSound, type Playing, type SoundBank } from './mixing-desk';
import { type LogEntry, record, SAMPLE_RATE } from './recording';
import { addedGain, PAGE_SOUNDS, TAKES, variedRate } from './sound-names';

/** How a sound is asked for: its level, pitch, direction and echo. */
export type SoundRequest = Omit<PlayedSound, 'n'>;

/** A sound on its way or being played. */
export interface Handle {
  stop(fade?: number): void;
}

/** The quiet tone under everything. */
const BED = fromDecibels(-30);

/** What he chose last time. Some browsers do not allow a page to remember anything. */
export const remember = (isOn: boolean): void => {
  try {
    localStorage.setItem('sound', isOn ? 'on' : 'off');
  } catch {
    // then it is simply off again next time
  }
};

export abstract class SoundPlayer {
  isOn = false;
  readonly log: LogEntry[] = [];
  readonly bank: SoundBank = {};
  /** the browser's sound, once a button has been pressed */
  context: AudioContext | null = null;
  /** when each kind of sound was heard last, in milliseconds */
  lastHeard: Record<string, number> = {};

  private loading: Promise<void> | null = null;
  private desk: MixingDesk | null = null;
  private readonly playing = new Set<Handle>();
  private readonly lastTake: Record<string, number> = {};
  private count = 0;
  private sleepTimer = 0;

  constructor(private readonly button: HTMLElement) {
    button.addEventListener('click', () => void this.turn(!this.isOn));
    addEventListener('keydown', event => {
      const isPlainM = event.key.toLowerCase() === 'm' && !event.ctrlKey && !event.metaKey && !event.altKey;
      const isOnWayIn = button.closest('.stage')?.matches('.waiting, .building');
      if (isPlainM && !isOnWayIn) {
        void this.turn(!this.isOn);
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        void this.context?.suspend();
      } else if (this.isOn) {
        void this.context?.resume();
      }
    });
    this.showSwitch();
  }

  /** The page's own sounds. Nobody downloads them who does not want to hear them. After a failure it tries again. */
  load(): Promise<void> {
    if (!this.loading) {
      this.loading = this.decode(PAGE_SOUNDS.map(name => [name, 'sound.bin', `${name}.flac`]));
      this.loading.catch((error: Error) => {
        this.loading = null;
        console.warn('no sound:', error.message);
      });
    }
    return this.loading;
  }

  protected async decode(files: [name: string, pack: string, file: string][]): Promise<void> {
    const decoder = new OfflineAudioContext(2, 1, SAMPLE_RATE);
    await Promise.all(
      files.map(async ([name, pack, file]) => {
        this.bank[name] = await decoder.decodeAudioData(await readFile(pack, file));
      }),
    );
  }

  showSwitch(): void {
    this.button.setAttribute('aria-pressed', String(this.isOn));
    this.button.querySelector('span')!.textContent = this.isOn ? 'Sound on' : 'Sound off';
  }

  /** The clock of the sounds, in milliseconds. (The checks and the films put their own in its place.) */
  now(): number {
    return performance.now();
  }

  /**
   * Browsers only allow sound after a press, so this is never called before one. Null if the sounds did not come:
   * then the switch says so, and pressing it tries again.
   */
  async wake(): Promise<MixingDesk | null> {
    this.context ??= new AudioContext({ latencyHint: 'interactive', sampleRate: SAMPLE_RATE });
    try {
      await Promise.all([this.context.resume(), this.load()]);
    } catch {
      this.isOn = false;
      this.showSwitch();
      return null;
    }
    this.desk ??= new MixingDesk(this.context, this.bank);
    return this.desk;
  }

  async turn(isOn: boolean): Promise<void> {
    this.isOn = isOn;
    remember(isOn);
    this.showSwitch();
    this.log.push({ t: this.now(), mute: !isOn });
    clearTimeout(this.sleepTimer);
    if (!isOn) {
      this.desk?.setSwitch(0, true);
      this.sleepTimer = window.setTimeout(() => {
        if (!this.isOn) {
          void this.context?.suspend();
        }
      }, 400);
      return;
    }
    const desk = await this.wake();
    if (!desk || !this.isOn) {
      return; // it did not load, or he has switched it off again by now
    }
    desk.setSwitch(0, false);
    this.play('switch', { gain: 0 });
    this.startBed(1.5);
    this.onSwitchedOn();
  }

  /** The place he is at can be heard again. */
  protected abstract onSwitchedOn(): void;

  protected startBed(seconds: number, from = this.now()): void {
    this.log.push({ t: from, bed: BED, over: seconds });
    void this.wake().then(desk => {
      if (this.isOn) {
        desk?.setBed(this.toContextTime(from), BED, seconds);
      }
    });
  }

  /** Sounds planned ahead leave early enough to be heard on time, even over Bluetooth. */
  protected toContextTime(milliseconds: number): number {
    const { currentTime, outputLatency } = this.context!;
    const ahead = milliseconds - this.now();
    const early = ahead > 60 ? Math.min(0.25, outputLatency || 0) : 0;
    return currentTime + ahead / 1000 - early;
  }

  /** Plays a sound: a different take each time, and never quite the same pitch or level. */
  play(name: string, how: SoundRequest = {}, at = this.now()): Handle | null {
    if (!this.isOn) {
      return null;
    }
    const id = ++this.count;
    const sound = {
      ...how,
      n: TAKES[name] ? `${name}_${this.nextTake(name)}` : name,
      rate: (how.rate ?? 1) * variedRate(name),
      gain: (how.gain ?? 0) + addedGain(name),
    };
    this.log.push({ id, t: at, ...sound });
    let isGone = false;
    let started: Playing | null = null;
    const handle: Handle = {
      stop: (fade = 0.2) => {
        if (isGone) {
          return;
        }
        isGone = true;
        this.log.push({ t: this.now(), stop: id, fade });
        started?.stop(0, fade);
        this.playing.delete(handle);
      },
    };
    this.playing.add(handle);
    void this.wake().then(desk => {
      if (!desk || isGone || !this.isOn) {
        return;
      }
      started = desk.play(sound, this.toContextTime(at));
      setTimeout(() => this.playing.delete(handle), Math.max(0, at - this.now()) + 9000);
    });
    return handle;
  }

  private nextTake(name: string): number {
    const count = TAKES[name];
    let take: number;
    do {
      take = 1 + Math.floor(Math.random() * count);
    } while (count > 1 && take === this.lastTake[name]);
    this.lastTake[name] = take;
    return take;
  }

  /** No sound may crowd itself: false if this one was heard less than so many milliseconds ago. */
  protected mayPlayAgain(name: string, milliseconds: number): boolean {
    const now = this.now();
    if (now - (this.lastHeard[name] ?? -1e9) < milliseconds) {
      return false;
    }
    this.lastHeard[name] = now;
    return true;
  }

  /** Whatever is still ringing goes with the place it came from. */
  hush(seconds = 0.45): void {
    [...this.playing].forEach(sound => sound.stop(seconds));
  }

  // ---- for the checks and the films

  /** The mix once more, as a file: from a moment on the clock, so many seconds. */
  async record(from: number, seconds: number): Promise<string> {
    await this.load();
    return record(this.log, this.bank, from, seconds);
  }
}
