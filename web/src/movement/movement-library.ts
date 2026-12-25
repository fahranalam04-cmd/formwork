// Fetches movements, and keeps the last few ready to play.
import type { App } from '../app';
import { inTurns } from '../places/in-turns';
import { Place } from '../places/place';
import { planFor } from '../places/plans';
import { throwAway } from '../scene/throw-away';
import { loadMovementFiles, Movement } from './movement';

/** One movement is up to 40 MB of poses on the graphics chip. */
const KEPT = 4;
const KEPT_ON_PHONE = 3;

export class MovementLibrary {
  /** the ones that have been loaded. A sport whose poses were let go again is still here, a lift is not */
  readonly loaded = new Map<string, Movement>();
  private readonly loading = new Map<string, Promise<void>>();
  /** the ones whose poses are kept, the last one used at the end */
  private readonly kept: string[] = [];
  /** the last one that was asked for, perhaps only because the pointer is on its name */
  private wanted: string | null = null;

  constructor(private readonly app: App) {}

  get(id: string): Movement | undefined {
    return this.loaded.get(id);
  }

  whenLoaded(id: string): Promise<void> | undefined {
    return this.loading.get(id);
  }

  fetch(id: string): void {
    this.wanted = id;
    if (this.loaded.get(id)?.isPrepared) {
      this.fetchPoses(id);
      return;
    }
    if (this.loading.has(id)) {
      return;
    }
    const loading = this.load(id).catch((error: Error) => {
      this.loading.delete(id);
      this.app.workoutPage.didNotLoad(id, error);
    });
    this.loading.set(id, loading);
  }

  private async load(id: string): Promise<void> {
    const { studio, figure, poses, hall, loop } = this.app;
    const { data, cast } = await loadMovementFiles(id);
    const movement = new Movement(id, data, cast, () => studio.camera);
    // building a whole gym takes too long for one picture
    const world = { studio, figure, poses };
    const place = await inTurns(() => new Place(data.gym ? 'gym' : id, data, cast, planFor(id, data), world));
    movement.place = place;
    this.loaded.set(id, movement);
    studio.scene.add(...movement.things);
    await Promise.all([studio.prepare(...movement.things), data.gym && hall.build()]);
    movement.isPrepared = true;
    this.fetchPoses(id);
    loop.wake();
  }

  /** Asks for the poses of a movement, and lets go of the ones that were not used for longest. */
  private fetchPoses(id: string): void {
    const { state, poses, loop, workoutPage } = this.app;
    const movement = this.loaded.get(id)!;
    this.putLast(id);
    if (!movement.delivery) {
      const delivery = (movement.delivery = poses.fetch(movement.poseNames));
      delivery.wait.then(
        () => loop.wake(),
        (error: Error) => {
          if (movement.delivery === delivery) {
            movement.delivery = null;
            workoutPage.didNotLoad(id, error);
          }
        },
      );
    } else {
      poses.hurry(movement.poseNames);
    }
    for (const other of [...this.kept]) {
      if (this.kept.length <= (state.phone ? KEPT_ON_PHONE : KEPT)) {
        break;
      }
      const oldest = this.loaded.get(other)!;
      const isInUse = other === id || other === state.workout?.id || oldest === state.performance?.movement;
      if (!isInUse) {
        this.kept.splice(this.kept.indexOf(other), 1);
        this.letGo(oldest);
      }
    }
  }

  /**
   * His poses go, and with a lift its machine as well: about 4 MB each, and there are sixty of them. The thirteen
   * places of the sports are 8 MB together, so they stay and open faster the next time.
   */
  private letGo(movement: Movement): void {
    const { id, data, place } = movement;
    this.app.poses.forget(movement.poseNames);
    movement.delivery = null;
    if (!data.gym || !place) {
      return;
    }
    this.loaded.delete(id);
    this.loading.delete(id);
    place.leaveStudio();
    throwAway(
      movement.things,
      [...this.loaded.values()].flatMap(other => other.things),
    );
  }

  private putLast(id: string): void {
    const place = this.kept.indexOf(id);
    if (place >= 0) {
      this.kept.splice(place, 1);
    }
    this.kept.push(id);
  }

  /** Hands one more of its poses to the graphics chip. True when he can begin. */
  isReady(id: string): boolean {
    const delivery = this.loaded.get(id)?.delivery;
    if (!delivery) {
      return false;
    }
    if (delivery.done()) {
      return true;
    }
    delivery.handOverOne();
    return delivery.done();
  }

  /** Nothing is open: a good moment to get on with what will probably be opened next. True if there is more to do. */
  workAhead(): boolean {
    const { wanted } = this;
    const delivery = wanted ? this.loaded.get(wanted)?.delivery : null;
    if (!wanted || !delivery || delivery.done()) {
      return false;
    }
    this.isReady(wanted);
    return true;
  }
}
