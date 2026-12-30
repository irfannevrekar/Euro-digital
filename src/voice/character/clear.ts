import { Quaternion, Vector3, type Object3D } from "three";
import type { Blob } from "./shapes";

/**
 * Keeps the hands out of the head and the ears. The head tilts, nods and turns while the hands move
 * on their own, so no pose alone can promise that they never meet. A hand that comes too close is
 * moved aside along the surface, softly, before the arm bends to reach it.
 */

/** Room that is always left between a hand and the head, and how early a hand begins to give way. */
const room = 0.045;
const soft = 0.05;

/** A hand as a few balls: place in the hand (the thumb is on the side of the head) and size. */
const balls: [x: number, y: number, z: number, size: number][] = [
  [0, -0.035, 0, 0.168],
  [0.075, 0.2, 0, 0.146],
  [-0.075, 0.2, 0, 0.146],
  [0.166, 0.478, 0.025, 0.064],
  [0, 0.503, 0.029, 0.065],
  [-0.166, 0.478, 0.025, 0.064],
  [-0.297, 0.267, 0.03, 0.067],
];

/** Both ears with their caps, seen from the middle of the head. */
const ears: Blob = { size: [0.2, 0.32, 0.32], boxy: 2.5 };
const earAt = new Vector3(1.24, -0.03, 0);

/** About how far a place is from the surface of a solid, below 0 inside it. Leaves the way out in `out`. */
function gap(place: Vector3, { size: [a, b, c], boxy }: Blob, out: Vector3): number {
  const [x, y, z] = [Math.abs(place.x / a), Math.abs(place.y / b), Math.abs(place.z / c)];
  const far = Math.max(Math.pow(Math.pow(x, boxy) + Math.pow(y, boxy) + Math.pow(z, boxy), 1 / boxy), 0.001);
  out.set(
    (Math.sign(place.x) * Math.pow(x / far, boxy - 1)) / a,
    (Math.sign(place.y) * Math.pow(y / far, boxy - 1)) / b,
    (Math.sign(place.z) * Math.pow(z / far, boxy - 1)) / c,
  );
  const steep = out.length();
  out.divideScalar(steep);
  return (far - 1) / steep;
}

const ball = new Vector3();
const way = new Vector3();
const aside = new Vector3();
const back = new Quaternion();

/** Moves `hand` (a wrist, in the space of the body) if it is needed; an arm from `from` reaches no further than `reach`. */
export function keepClear(hand: Vector3, turn: Quaternion, side: 1 | -1, headGroup: Object3D, head: Blob, from: Vector3, reach: number): boolean {
  back.copy(headGroup.quaternion).invert();
  let moved = false;
  for (let round = 0; round < 4; round += 1) {
    let most = 0;
    for (const [x, y, z, size] of balls) {
      for (const ear of [false, true]) {
        ball.set(x * side, y, z).applyQuaternion(turn).add(hand).sub(headGroup.position).applyQuaternion(back);
        if (ear) ball.sub(way.copy(earAt).setX(earAt.x * side));
        const left = gap(ball, ear ? ears : head, way) - size - room;
        const need = left >= soft ? 0 : left <= -soft ? -left : (soft - left) ** 2 / (4 * soft);
        if (need > most) {
          most = need;
          aside.copy(way);
        }
      }
    }
    if (most < 0.0005) break;
    moved = true;
    hand.addScaledVector(aside.applyQuaternion(headGroup.quaternion), most);
    const far = hand.distanceTo(from);
    if (far > reach) hand.sub(from).multiplyScalar(reach / far).add(from);
  }
  return moved;
}
