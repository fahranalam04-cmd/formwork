import { type CordLook, type Line, stretchCords } from '../cords';
import type { Place } from '../place';
import { block } from '../solids';
import type * as THREE from 'three';

interface HungNet {
  /** the middle of the court, and how far the net is from him */
  x: number;
  z: number;
  halfWidth: number;
  /** its upper edge: it hangs a little lower in the middle */
  top: (x: number) => number;
  /** the height of a cross thread; j counts from the top */
  threadHeight: (x: number, j: number) => number;
  uprights: number;
  threads: number;
  /** a cross thread is this many straight pieces */
  pieces: number;
  radius: number;
  look: CordLook;
  tape: { height: number; depth: number; below: number; overlap: number; material: THREE.Material };
}

/** A net across a court, with a white tape along its upper edge. */
export function hangNet(place: Place, net: HungNet): void {
  const { x, z, halfWidth, top, threadHeight, pieces, tape } = net;
  const lines: Line[] = [];
  for (let i = 0; i <= net.uprights; i++) {
    const at = ((i / net.uprights) * 2 - 1) * halfWidth;
    lines.push([
      [x + at, threadHeight(at, net.threads), z],
      [x + at, top(at), z],
    ]);
  }
  const along = (k: number): number => ((k / pieces) * 2 - 1) * halfWidth;
  for (let j = 0; j <= net.threads; j++) {
    for (let i = 0; i < pieces; i++) {
      const [from, to] = [along(i), along(i + 1)];
      lines.push([
        [x + from, threadHeight(from, j), z],
        [x + to, threadHeight(to, j), z],
      ]);
    }
  }
  place.add(stretchCords(lines, net.radius, place, net.look));
  for (let i = 0; i < pieces; i++) {
    const [from, to] = [along(i), along(i + 1)];
    const middle = [x + (from + to) / 2, (top(from) + top(to)) / 2 - tape.below, z];
    const piece = block([to - from + tape.overlap, tape.height, tape.depth], middle, tape.material);
    piece.rotation.z = Math.atan2(top(to) - top(from), to - from);
    place.add(piece);
  }
}
