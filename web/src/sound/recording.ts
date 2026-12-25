// The same sounds again, as a file: every sound is written down when it is asked for, so the mix can be made once
// more, silently. The checks and the films use it.
import { clamp } from '../maths/numbers';
import { MixingDesk, type PlayedSound, type Playing, type SoundBank } from './mixing-desk';

/** One line of the log. `t` is when, in milliseconds on the page's own clock. (The checks read these names.) */
export type LogEntry = { t: number } & (
  | (PlayedSound & { id: number })
  | { stop: number; fade: number }
  | { mute: boolean }
  | { bed: number; over: number }
  | { place: string; to: number; over: number }
);

export const SAMPLE_RATE = 48000;

/** From a moment on the page's clock, so many seconds: 16 bit stereo, as base64. */
export async function record(
  log: LogEntry[],
  bank: SoundBank,
  from: number,
  seconds: number,
): Promise<string> {
  const context = new OfflineAudioContext(2, Math.ceil(seconds * SAMPLE_RATE), SAMPLE_RATE);
  const desk = new MixingDesk(context, bank);
  const played = new Map<number, Playing | null>();
  let bedVolume = 0;
  for (const entry of log) {
    const at = (entry.t - from) / 1000;
    const start = Math.max(0, at);
    if ('mute' in entry) {
      desk.switch.gain.setValueAtTime(entry.mute ? 1 : 0, start);
      desk.switch.gain.linearRampToValueAtTime(entry.mute ? 0 : 1, start + (at < 0 ? 0 : 0.12));
    } else if ('place' in entry) {
      desk.setPlace(start, `${entry.place}/place`, entry.to, entry.over);
    } else if ('bed' in entry) {
      if (!desk.hasBed) {
        desk.startBed(0);
        desk.bedVolume.gain.setValueAtTime(0, 0);
      }
      if (at >= 0) {
        desk.bedVolume.gain.setValueAtTime(bedVolume, at);
      }
      desk.bedVolume.gain.linearRampToValueAtTime(entry.bed, Math.max(0, at + entry.over));
      bedVolume = entry.bed;
    } else if ('stop' in entry) {
      if (at > 0) {
        played.get(entry.stop)?.stop(at, entry.fade);
      }
    } else if (at < seconds && at > -4) {
      played.set(entry.id, desk.play(entry, at));
    }
  }
  return toBase64(await context.startRendering());
}

function toBase64(sound: AudioBuffer): string {
  const [left, right] = [sound.getChannelData(0), sound.getChannelData(1)];
  const samples = new Int16Array(left.length * 2);
  for (let i = 0; i < left.length; i++) {
    samples[i * 2] = clamp(left[i], -1, 1) * 32767;
    samples[i * 2 + 1] = clamp(right[i], -1, 1) * 32767;
  }
  const bytes = new Uint8Array(samples.buffer);
  let text = '';
  for (let i = 0; i < bytes.length; i += 32768) {
    text += String.fromCharCode(...bytes.subarray(i, i + 32768));
  }
  return btoa(text);
}
