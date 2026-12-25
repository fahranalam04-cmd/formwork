// The mixing desk: every sound goes through it to the speakers. The same one is used for the live page and for a
// recording of it.
import { clamp } from '../maths/numbers';

/** Decibels as a factor: 0 dB is 1, -6 dB about a half. */
export const fromDecibels = (decibels: number): number => 10 ** (decibels / 20);

/** All sounds that have been loaded, by name. */
export type SoundBank = Record<string, AudioBuffer>;

export interface PlayedSound {
  /** which take of which sound */
  n: string;
  /** its speed, which is also its pitch */
  rate?: number;
  /** in dB */
  gain?: number;
  /** -1 left, 1 right */
  pan?: number;
  /** how much of it goes into the room and comes back as an echo, in dB */
  send?: number;
}

export interface Playing {
  stop(at: number, fade?: number): void;
}

/** A recording that goes round and round: two copies of it, half a round apart. */
interface PlaceLoop {
  volume: GainNode;
  goal: number;
  sources: AudioBufferSourceNode[];
}

export class MixingDesk {
  private readonly dry: GainNode;
  private readonly echo: GainNode;
  /** where everything comes together, just before the switch for "sound off" */
  private readonly level: GainNode;
  readonly switch: GainNode;
  /** the quiet tone under everything */
  readonly bedVolume: GainNode;
  private bedSource: AudioBufferSourceNode | null = null;
  private readonly places = new Map<string, PlaceLoop>();

  constructor(
    private readonly context: BaseAudioContext,
    private readonly bank: SoundBank,
  ) {
    this.dry = this.makeGain(1);
    this.echo = this.makeGain(1);
    const room = context.createConvolver();
    room.normalize = true;
    room.buffer = bank.room;
    // holds back what would be too loud when many plates land together
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -9;
    limiter.ratio.value = 8;
    limiter.knee.value = 6;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.14;
    this.level = this.makeGain(fromDecibels(-1.5));
    this.switch = this.makeGain(1);
    this.bedVolume = this.makeGain(0);
    this.dry.connect(limiter);
    this.echo.connect(room).connect(this.makeGain(0.9)).connect(limiter);
    limiter.connect(this.level);
    this.bedVolume.connect(this.level);
    this.level.connect(this.switch).connect(context.destination);
  }

  private makeGain(value: number): GainNode {
    const gain = this.context.createGain();
    gain.gain.value = value;
    return gain;
  }

  /** Plays one sound at a time on the desk's own clock. If that has passed already, it joins in the middle. */
  play(sound: PlayedSound, at: number): Playing | null {
    const { context } = this;
    const buffer = this.bank[sound.n];
    if (!buffer) {
      return null;
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = sound.rate ?? 1;
    const volume = this.makeGain(fromDecibels(sound.gain ?? 0));
    const direction = context.createStereoPanner();
    direction.pan.value = clamp(sound.pan ?? 0, -1, 1);
    source.connect(volume).connect(direction);
    direction.connect(this.dry);
    direction.connect(this.makeGain(fromDecibels(sound.send ?? -16))).connect(this.echo);
    const late = Math.max(0, context.currentTime - at);
    source.start(
      Math.max(at, context.currentTime),
      Math.min(late, buffer.duration) * source.playbackRate.value,
    );
    return {
      stop: (when, fade = 0.2) => {
        const from = Math.max(when, context.currentTime);
        volume.gain.setValueAtTime(volume.gain.value, from);
        volume.gain.linearRampToValueAtTime(0, from + fade);
        try {
          source.stop(from + fade + 0.02);
        } catch {
          // it had already come to its end
        }
      },
    };
  }

  startBed(at: number): void {
    if (this.bedSource) {
      return;
    }
    this.bedSource = this.context.createBufferSource();
    this.bedSource.buffer = this.bank.bed;
    this.bedSource.loop = true;
    this.bedSource.connect(this.bedVolume);
    this.bedSource.start(at);
  }

  get hasBed(): boolean {
    return this.bedSource !== null;
  }

  setBed(at: number, volume: number, seconds: number): void {
    const start = Math.max(at, this.context.currentTime);
    this.startBed(start);
    slideTo(this.bedVolume.gain, this.bedVolume.gain.value, volume, start, seconds);
  }

  setSwitch(at: number, isOff: boolean, seconds = 0.12): void {
    const start = Math.max(at, this.context.currentTime);
    slideTo(this.switch.gain, this.switch.gain.value, isOff ? 0 : 1, start, seconds);
  }

  /**
   * The place a sport is played in: one long recording that joins up with itself, a different moment of it in each
   * ear. Half a second at both ends is left out, because an mp3 has a gap there.
   */
  setPlace(at: number, name: string, volume: number, seconds: number): void {
    const { context } = this;
    const start = Math.max(at, context.currentTime);
    const place = this.places.get(name) ?? (volume ? this.startPlace(name, start) : null);
    if (!place) {
      return;
    }
    // while a recording is made, a volume cannot be asked for what it will be by then
    const from = context instanceof OfflineAudioContext ? place.goal : place.volume.gain.value;
    slideTo(place.volume.gain, from, volume, start, seconds);
    place.goal = volume;
    if (!volume) {
      place.sources.forEach(source => source.stop(start + seconds + 0.05));
      this.places.delete(name);
    }
  }

  private startPlace(name: string, start: number): PlaceLoop | null {
    const { context } = this;
    const buffer = this.bank[name];
    if (!buffer) {
      return null;
    }
    const length = buffer.duration - 1;
    const volume = this.makeGain(0);
    const ears = context.createChannelMerger(2);
    const sources = [0, 0.5].map((offset, ear) => {
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.loopStart = 0.5;
      source.loopEnd = 0.5 + length;
      source.connect(ears, 0, ear);
      source.start(start, 0.5 + length * offset);
      return source;
    });
    ears.connect(volume).connect(this.level);
    const place = { volume, goal: 0, sources };
    this.places.set(name, place);
    return place;
  }
}

function slideTo(value: AudioParam, from: number, to: number, start: number, seconds: number): void {
  value.cancelScheduledValues(start);
  value.setValueAtTime(from, start);
  value.linearRampToValueAtTime(to, start + seconds);
}
