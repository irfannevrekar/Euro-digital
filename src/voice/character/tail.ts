import { CatmullRomCurve3, MathUtils, Vector3 } from "three";

/**
 * The swing of the tail. It bends along its length like a real one: each piece turns a little and
 * takes the rest with it. So it never gets longer or shorter, and the hook at its end stays open.
 */

const pieces = 32;
/** From here on the tail is free to move: just below the sash. */
const loose = 0.32;

const way = new Vector3();

export class Swish {
  /** How far each joint has moved from its place, with one more at both ends for a smooth line. */
  readonly moved = { value: Array.from({ length: pieces + 3 }, () => new Vector3()) };
  private readonly ways: Vector3[];
  private readonly piece: number;

  constructor(spine: Vector3[]) {
    const curve = new CatmullRomCurve3(spine);
    this.piece = curve.getLength() / pieces;
    this.ways = Array.from({ length: pieces }, (_, i) => curve.getTangentAt((i + 0.5) / pieces));
  }

  swing(time: number): void {
    const moved = this.moved.value;
    this.ways.forEach((rest, i) => {
      const at = (i + 0.5) / pieces;
      const free = MathUtils.smoothstep(at, loose, 0.95);
      const [a, b] = [Math.sin(time * 1.9 - at * 3) * 0.26 * free, Math.cos(time * 1.5 - at * 3) * 0.16 * free];
      const x = rest.x * Math.cos(a) - rest.y * Math.sin(a);
      const y = rest.x * Math.sin(a) + rest.y * Math.cos(a);
      way.set(x, y * Math.cos(b) - rest.z * Math.sin(b), y * Math.sin(b) + rest.z * Math.cos(b)).sub(rest);
      moved[i + 2]!.copy(moved[i + 1]!).addScaledVector(way, this.piece);
    });
    moved[pieces + 2]!.copy(moved[pieces + 1]!).multiplyScalar(2).sub(moved[pieces]!);
  }
}

/** The drawing code for it: where a point along the tail has moved to, and how a direction there has turned. */
export const swishCode = /* glsl */ `
  attribute vec3 core;
  attribute vec3 heading;
  uniform vec3 uMoved[${pieces + 3}];
  const float loose = ${loose.toFixed(2)};
  vec3 swing(float at) {
    float joint = at * ${pieces.toFixed(1)};
    int i = int(min(joint, ${(pieces - 1).toFixed(1)}));
    float u = joint - float(i), v = 1.0 - u;
    return (uMoved[i] * v * v * v + uMoved[i + 1] * (3.0 * u * u * u - 6.0 * u * u + 4.0) + uMoved[i + 2] * (3.0 * v * v * v - 6.0 * v * v + 4.0) + uMoved[i + 3] * u * u * u) / 6.0;
  }
  vec3 turned(vec3 way) {
    float at = min(along, 0.99);
    vec3 was = normalize(heading);
    vec3 now = normalize(heading + (swing(at + 0.01) - swing(at - 0.01)) * 50.0);
    vec3 axis = cross(was, now);
    return way * dot(was, now) + cross(axis, way) + axis * dot(axis, way) / (1.0 + dot(was, now));
  }`;
