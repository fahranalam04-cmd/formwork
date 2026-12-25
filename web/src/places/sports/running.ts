import { roundHim } from '../fit-view';
import { Ground, type GroundLook, SECOND_COLOUR } from '../ground';
import { GroundSign } from '../ground-sign';
import { MovingGround } from '../moving-ground';
import type { PlacePlan } from '../place';

const LANE = 122;
/** Ten metres between two marks. */
const EVERY = 1000;
const LOOK: GroundLook = { kind: 'track', colour: [0.108, 0.034, 0.022] };

export const running: PlacePlan = {
  build(place) {
    const track = new Ground(place, { ...LOOK, secondColour: [0.018, 0.056, 0.03], size: 3400 });
    track.rect(549, -3400, 3400, 3400, SECOND_COLOUR).rect(-3400, -3400, -1000, 3400, SECOND_COLOUR);
    for (let i = -4; i <= 4; i++) {
      track.line(i * LANE + 61, -3400, i * LANE + 61, 3400);
    }
    place.add(track.build());

    // marks painted across the lanes slide past at the speed he runs
    const passing = (place.movingGround = new MovingGround(EVERY, place.run, place.data.speed));
    const marks = new Ground(place, LOOK).onlyLines();
    for (let i = -4; i < 4; i++) {
      marks.line(i * LANE + 61, 0, i * LANE + 183, 0);
    }
    for (let k = -3; k <= 3; k++) {
      const line = marks.build();
      line.position.z = k * EVERY;
      line.renderOrder = -4.4;
      const sign = new GroundSign(place, String((k + 4) * 10));
      sign.mesh.position.set(LANE, 0.06, k * EVERY + 90);
      passing.group.add(line, sign.mesh);
      passing.signs.push(sign);
    }
    place.add(passing.group);
    place.light([0, 40, 700], 420, 0.5);
    place.far.value = 1500;
    place.middle.value.set(0, 100);
    place.size = 2600;
    place.shots = { ready: { yaw: -122, pitch: 7, mustSee: roundHim(192, 0, 0, 74) } };
  },
};
