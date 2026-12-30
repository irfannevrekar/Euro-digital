import { BufferAttribute, BufferGeometry } from "three";

/**
 * A hand from one piece: wrist, palm, three fingers and the thumb flow into each other like soft
 * clay, without an edge where one part meets the next. The shapes are described by how far any
 * place is from them; the skin is then laid where that distance is nothing. It runs while the page
 * is in use, so it keeps to plain numbers and leaves out all places far from the skin.
 */

/** Joins two shapes with a curve of this width. */
const join = (a: number, b: number, soft: number): number => {
  const both = Math.max(soft - Math.abs(a - b), 0) / soft;
  return (a < b ? a : b) - (both * both * both * soft) / 6;
};

/** How far a place is from an egg this high up, with these half sizes. */
const egg = (x: number, y: number, z: number, high: number, a: number, b: number, c: number): number => {
  const [p, q, r] = [x / a, (y - high) / b, z / c];
  const out = Math.sqrt(p * p + q * q + r * r);
  const [u, v, w] = [p / a, q / b, r / c];
  return (out * (out - 1)) / Math.max(Math.sqrt(u * u + v * v + w * w), 0.001);
};

/** A finger: where it starts, the way it points (turned to the side, then bent forward) and how thick it is. */
const finger = (x: number, y: number, z: number, aside: number, forward: number, long: number, thick: number) => ({
  x,
  y,
  z,
  dx: -Math.sin(aside) * long,
  dy: Math.cos(aside) * Math.cos(forward) * long,
  dz: Math.cos(aside) * Math.sin(forward) * long,
  long2: long * long,
  thick,
});
type Finger = ReturnType<typeof finger>;

const from = (f: Finger, x: number, y: number, z: number): number => {
  const [a, b, c] = [x - f.x, y - f.y, z - f.z];
  const down = Math.min(1, Math.max(0, (a * f.dx + b * f.dy + c * f.dz) / f.long2));
  const [u, v, w] = [a - f.dx * down, b - f.dy * down, c - f.dz * down];
  return Math.sqrt(u * u + v * v + w * w) - f.thick;
};

const [first, middle, last] = [finger(-0.128, 0.325, 0, 0.24, 0.16, 0.16, 0.064), finger(0, 0.325, 0, 0, 0.16, 0.18, 0.065), finger(0.128, 0.325, 0, -0.24, 0.16, 0.16, 0.064)];
const thumb = finger(0.13, 0.14, 0.03, -0.92, 0, 0.21, 0.067);

/** How far a place is from the hand; below 0 is inside. The thumb is on the right. */
const hand = (x: number, y: number, z: number): number => {
  const palm = join(egg(x, y, z, 0.2, 0.221, 0.2, 0.146), egg(x, y, z, 0, 0.13, 0.13, 0.118), 0.045);
  const three = join(join(from(first, x, y, z), from(middle, x, y, z), 0.05), from(last, x, y, z), 0.05);
  return join(join(palm, from(thumb, x, y, z), 0.045), three, 0.035);
};

const cell = 0.019;
const [lowX, lowY, lowZ] = [-0.3, -0.17, -0.17];
const [nx, ny, nz] = [38, 41, 21];
const id = (i: number, j: number, k: number): number => i + nx * (j + ny * k);

/** The skin of both hands, and the triangles between its points: first a hand with its thumb on the right, then its mirror image. */
export function handGeometries(): [BufferGeometry, BufferGeometry] {
  // Blocks of 4 places a side are measured in their middle first: far from the skin, that is all there is to know.
  const far = new Float32Array(nx * ny * nz);
  const reach = 2.6 * cell * 1.8;
  for (let k = 0; k < nz; k += 4) {
    for (let j = 0; j < ny; j += 4) {
      for (let i = 0; i < nx; i += 4) {
        const about = hand(lowX + (i + 1.5) * cell, lowY + (j + 1.5) * cell, lowZ + (k + 1.5) * cell);
        const near = Math.abs(about) < reach;
        for (let c = k; c < Math.min(nz, k + 4); c += 1) {
          for (let b = j; b < Math.min(ny, j + 4); b += 1) {
            for (let a = i; a < Math.min(nx, i + 4); a += 1) far[id(a, b, c)] = near ? hand(lowX + a * cell, lowY + b * cell, lowZ + c * cell) : about;
          }
        }
      }
    }
  }

  // One point in every cell that the skin runs through, moved onto the skin.
  const points: number[] = [];
  const ways: number[] = [];
  const point = new Int32Array(far.length).fill(-1);
  const e = 0.004;
  for (let k = 0; k < nz - 1; k += 1) {
    for (let j = 0; j < ny - 1; j += 1) {
      for (let i = 0; i < nx - 1; i += 1) {
        let inside = 0;
        for (let c = 0; c < 8; c += 1) if (far[id(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]! < 0) inside += 1;
        if (inside === 0 || inside === 8) continue;
        let [x, y, z] = [lowX + (i + 0.5) * cell, lowY + (j + 0.5) * cell, lowZ + (k + 0.5) * cell];
        let [u, v, w] = [0, 0, 0];
        for (let n = 0; n < 3; n += 1) {
          // Four measurements around the place give both the way out and how far it is.
          const [a, b, c, d] = [hand(x + e, y - e, z - e), hand(x - e, y - e, z + e), hand(x - e, y + e, z - e), hand(x + e, y + e, z + e)];
          [u, v, w] = [a - b - c + d, -a - b + c + d, -a + b - c + d];
          const long = Math.hypot(u, v, w) || 1;
          [u, v, w] = [u / long, v / long, w / long];
          if (n === 2) break;
          const off = (a + b + c + d) / 4;
          [x, y, z] = [x - u * off, y - v * off, z - w * off];
        }
        point[id(i, j, k)] = points.length / 3;
        points.push(x, y, z);
        ways.push(u, v, w);
      }
    }
  }

  // A small sheet across every edge of the grid that the skin cuts.
  const index: number[] = [];
  const sheet = (inward: boolean, a: number, b: number, c: number, d: number): void => {
    const [p, q, r, s] = [point[a]!, point[b]!, point[c]!, point[d]!];
    if (inward) index.push(p, q, r, p, r, s);
    else index.push(p, r, q, p, s, r);
  };
  for (let k = 1; k < nz - 1; k += 1) {
    for (let j = 1; j < ny - 1; j += 1) {
      for (let i = 1; i < nx - 1; i += 1) {
        const here = far[id(i, j, k)]! < 0;
        if (far[id(i + 1, j, k)]! < 0 !== here) sheet(here, id(i, j - 1, k - 1), id(i, j, k - 1), id(i, j, k), id(i, j - 1, k));
        if (far[id(i, j + 1, k)]! < 0 !== here) sheet(here, id(i - 1, j, k - 1), id(i - 1, j, k), id(i, j, k), id(i, j, k - 1));
        if (far[id(i, j, k + 1)]! < 0 !== here) sheet(here, id(i - 1, j - 1, k), id(i, j - 1, k), id(i, j, k), id(i - 1, j, k));
      }
    }
  }

  const make = (mirror: boolean): BufferGeometry => {
    const turn = (list: number[]): Float32Array => new Float32Array(mirror ? list.map((value, i) => (i % 3 === 0 ? -value : value)) : list);
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(turn(points), 3));
    geometry.setAttribute("normal", new BufferAttribute(turn(ways), 3));
    geometry.setIndex(mirror ? [...index].reverse() : index);
    return geometry;
  };
  return [make(false), make(true)];
}
