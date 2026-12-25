// Works out where the camera has to stand to show something well. It tries views out on small unseen pictures (see
// figure/picker.ts) instead of guessing.
import type { App } from '../app';
import { isMuscle, ONE_IN_THE_MIDDLE, type PartId, type Side } from '../data/muscles';
import type { Picker } from '../figure/picker';
import { mix, shortestTurn } from '../maths/numbers';
import type { Target } from '../state';
import { PART_CLOSENESS, type Point, type View, viewOfMuscle } from './view';

type Place = [x: number, y: number];

export class Framing {
  private readonly visibleShare = new Map<string, ReturnType<Picker['previewSoon']>>();

  constructor(private readonly app: App) {}

  /** One muscle, from its own best side. */
  muscle(part: PartId, side: Side, further = 1): Required<Omit<View, 'light'>> {
    const { phone, focus } = this.app.state;
    if (!isMuscle(part)) {
      throw new Error(`${part} has no view of its own`);
    }
    const { yaw, pitch, h, at } = viewOfMuscle(part);
    const mirror = side < 0 ? -1 : 1; // his right side is his left side mirrored
    return {
      at: [at[0] * mirror, at[1], 0],
      yaw: yaw * mirror,
      pitch,
      h: h * further * (phone ? 1.25 : 1),
      shift: phone ? focus : [focus[0] - 0.055, 0],
    };
  }

  /** Moving in: what you point at stays under the pointer while the rest of the picture grows round it. */
  async moveIn(target: Target): Promise<View> {
    const { state, studio, figure, picker, camera } = this.app;
    const { part, side } = target;
    if (target.fromList) {
      return this.muscle(part, 1, 1.3);
    }
    const partCloseness = PART_CLOSENESS[part];
    const best = partCloseness
      ? { yaw: camera.front.yaw, pitch: 2, h: partCloseness * (state.phone ? 1.25 : 1) }
      : this.muscle(part, target.face ?? 1);
    const centre = figure.centreOf(part, side);
    const here: Place = state.pointer ?? studio.toPage(centre);
    const touched = picker.pointUnder(part, side, here);
    const underPointer: Place = [here[0] / studio.width - 0.5, 0.5 - here[1] / studio.height];
    const yaw = partCloseness ? camera.front.yaw : await this.leastTurn(part, side, best.yaw);

    // then slide it towards the middle of its half, for as long as the pointer is still on it
    const viewAt = (t: number): View => ({
      at: touched.map((v, i) => mix(v, centre[i], t)) as Point,
      yaw,
      pitch: best.pitch,
      h: best.h * 1.42,
      shift: [mix(underPointer[0], state.focus[0], t), mix(underPointer[1], state.focus[1], t)],
    });
    const around: Place[] = [
      [0, 0],
      [10, 0],
      [-10, 0],
      [0, 10],
      [0, -10],
    ];
    for (const t of [0.75, 0.45, 0.2, 0]) {
      const view = viewAt(t);
      const preview = await picker.previewSoon(view);
      if (around.every(([x, y]) => preview.isOn(part, side, here[0] + x, here[1] + y))) {
        return view;
      }
    }

    // it had to turn a long way: bring the middle of what now shows under the pointer instead
    const view = { ...viewAt(1), shift: underPointer };
    const preview = await picker.previewSoon(view);
    const middle = preview.middle(part, side) ?? preview.middle(part, 0);
    if (middle) {
      view.shift = [
        underPointer[0] + (here[0] - middle[0]) / studio.width,
        underPointer[1] - (here[1] - middle[1]) / studio.height,
      ];
    }
    return view;
  }

  /** Where the label's line should touch: the middle of what can really be seen of a part. */
  async touchPoint(part: PartId, side: Side, view: View): Promise<Point> {
    const { state, studio, figure, picker } = this.app;
    const { width, height } = studio;
    const free = (x: number, y: number): boolean =>
      x > width * 0.03 &&
      x < width * (state.phone ? 0.97 : 0.5) &&
      y > height * 0.1 &&
      y < height * (state.phone ? 0.6 : 0.94);
    const preview = await picker.previewSoon(view);
    const middle = preview.middle(part, side, free) ?? preview.middle(part, 0, free);
    return middle ? picker.pointUnder(part, 0, middle, view) : figure.centreOf(part, side || 1);
  }

  /** Turns only as far as it takes to see at least half of what its best view shows. */
  private async leastTurn(part: PartId, side: Side, bestYaw: number): Promise<number> {
    const from = this.app.camera.front.yaw;
    const turn = shortestTurn(bestYaw - from);
    const all = await this.howMuchShows(part, side, bestYaw);
    for (let degrees = Math.min(26, Math.abs(turn)); ; degrees = Math.min(degrees + 16, Math.abs(turn))) {
      const yaw = from + Math.sign(turn) * degrees;
      if (degrees >= Math.abs(turn) || (await this.howMuchShows(part, side, yaw)) > all * 0.5) {
        return yaw;
      }
    }
  }

  private async howMuchShows(part: PartId, side: Side, yaw: number): Promise<number> {
    const rounded = Math.round(shortestTurn(yaw) / 6) * 6;
    const key = `${part} ${side} ${rounded}`;
    let preview = this.visibleShare.get(key);
    if (!preview) {
      const at = this.app.figure.centreOf(part, side);
      preview = this.app.picker.previewSoon({ at, yaw: rounded, pitch: 2, h: 90, shift: [0, 0] }, 9);
      this.visibleShare.set(key, preview);
    }
    return (await preview).count(part, side);
  }
}

/** A muscle in the middle counts as one: its two sides are lit and looked at together. */
export const sideOf = (part: PartId, side: Side): Side => (ONE_IN_THE_MIDDLE.has(part) ? 0 : side);
