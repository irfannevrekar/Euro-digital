import { BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, Vector3 } from "three";

/** The surfaces the character is made of. Everything is computed here; there is no model file to download. */

const signedPower = (value: number, power: number): number => Math.sign(value) * Math.pow(Math.abs(value), power);

export interface Blob {
  /** Half width, half height, half depth. */
  size: [number, number, number];
  /** 2 is an egg, 3 a soft box, higher is boxier. */
  boxy: number;
  /** Wider at the top (above 0) or at the bottom (below 0). */
  taper?: number;
}

/** A soft, rounded solid: between an egg and a box. */
export function blobGeometry({ size: [a, b, c], boxy, taper = 0 }: Blob, detail: number): BufferGeometry {
  const at = (direction: Vector3, out: Vector3): Vector3 => {
    const sum = Math.pow(Math.abs(direction.x / a), boxy) + Math.pow(Math.abs(direction.y / b), boxy) + Math.pow(Math.abs(direction.z / c), boxy);
    out.copy(direction).multiplyScalar(Math.pow(sum, -1 / boxy));
    const widen = 1 + (taper * out.y) / b;
    out.x *= widen;
    out.z *= widen;
    return out;
  };
  const geometry = new BoxGeometry(2, 2, 2, detail, detail, detail);
  const position = geometry.getAttribute("position") as BufferAttribute;
  const normal = geometry.getAttribute("normal") as BufferAttribute;
  const direction = new Vector3();
  const side = new Vector3();
  const up = new Vector3();
  const [p, q, r] = [new Vector3(), new Vector3(), new Vector3()];
  const step = 0.004;
  for (let i = 0; i < position.count; i += 1) {
    direction.fromBufferAttribute(position, i);
    // Even spacing over the sphere, so the corners of the starting box do not crowd.
    direction.set(Math.tan(direction.x * 0.7854), Math.tan(direction.y * 0.7854), Math.tan(direction.z * 0.7854)).normalize();
    side.set(0, 1, 0);
    if (Math.abs(direction.y) > 0.9) side.set(1, 0, 0);
    side.cross(direction).normalize();
    up.crossVectors(direction, side);
    at(direction, p);
    at(side.multiplyScalar(step).add(direction), q);
    at(up.multiplyScalar(step).add(direction), r);
    position.setXYZ(i, p.x, p.y, p.z);
    q.sub(p).cross(r.sub(p)).normalize();
    normal.setXYZ(i, q.x, q.y, q.z);
  }
  return geometry;
}

export interface Patch {
  /** The solid the patch lies on. */
  on: Blob;
  /** Half width and half height of the patch, and how far up the solid it sits. */
  width: number;
  height: number;
  rise: number;
  boxy: number;
  /** How far it stands out from the surface. */
  lift: number;
}

function front({ size: [a, b, c], boxy, taper = 0 }: Blob, x: number, y: number): number {
  const widen = 1 + (taper * y) / b;
  const rest = 1 - Math.pow(Math.abs(x / widen / a), boxy) - Math.pow(Math.abs(y / b), boxy);
  return c * widen * Math.pow(Math.max(rest, 0.0001), 1 / boxy);
}

/** A sheet of glass fitted to the front of a solid, with a rounded edge. Its uv is the place on the sheet, in the solid's own units. */
export function patchGeometry(patch: Patch, rings = 26, spokes = 96): BufferGeometry {
  const { on, width, height, rise, boxy, lift } = patch;
  const z = (x: number, y: number): number => {
    const out = Math.pow(Math.pow(Math.abs(x / width), boxy) + Math.pow(Math.abs((y - rise) / height), boxy), 1 / boxy);
    const edge = Math.min(1, Math.max(0, (1 - out) / 0.13));
    return front(on, x, y) - 0.03 + (lift + 0.03) * Math.sqrt(1 - (1 - edge) * (1 - edge));
  };
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  const n = new Vector3();
  for (let i = 0; i <= rings; i += 1) {
    const out = Math.pow(i / rings, 0.72);
    for (let k = 0; k <= spokes; k += 1) {
      const angle = (k / spokes) * Math.PI * 2;
      const x = out * width * signedPower(Math.cos(angle), 2 / boxy);
      const y = rise + out * height * signedPower(Math.sin(angle), 2 / boxy);
      positions.push(x, y, z(x, y));
      const e = 0.006;
      n.set(z(x - e, y) - z(x + e, y), z(x, y - e) - z(x, y + e), 2 * e).normalize();
      normals.push(n.x, n.y, n.z);
      uvs.push(x, y - rise);
    }
  }
  const row = spokes + 1;
  for (let i = 0; i < rings; i += 1) {
    for (let k = 0; k < spokes; k += 1) {
      const at = i * row + k;
      index.push(at, at + row, at + 1, at + 1, at + row, at + row + 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("normal", new BufferAttribute(new Float32Array(normals), 3));
  geometry.setAttribute("uv", new BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(index);
  return geometry;
}

/** The outline of a patch, for the rim around it. */
export function patchOutline({ on, width, height, rise, boxy }: Patch, points = 80): CatmullRomCurve3 {
  const line: Vector3[] = [];
  for (let k = 0; k < points; k += 1) {
    const angle = (k / points) * Math.PI * 2;
    const x = width * signedPower(Math.cos(angle), 2 / boxy);
    const y = rise + height * signedPower(Math.sin(angle), 2 / boxy);
    line.push(new Vector3(x, y, front(on, x, y)));
  }
  return new CatmullRomCurve3(line, true);
}

/**
 * A line that is drawn towards these points, not through them, so it never changes direction in
 * jolts: how much it bends also changes gradually (a cubic B-spline). It starts and ends on them.
 */
export function flowingPath(points: [number, number, number][], each = 8): Vector3[] {
  const p = points.map((point) => new Vector3(...point));
  const last = p.length - 1;
  // One more point at both ends makes the line reach the first and the last.
  const pull = [p[0]!.clone().multiplyScalar(2).sub(p[1]!), ...p, p[last]!.clone().multiplyScalar(2).sub(p[last - 1]!)];
  const path: Vector3[] = [];
  for (let i = 0; i <= last * each; i += 1) {
    const from = Math.min(last - 1, Math.floor(i / each));
    const u = i / each - from;
    const v = 1 - u;
    const weights = [v * v * v, 3 * u * u * u - 6 * u * u + 4, 3 * v * v * v - 6 * v * v + 4, u * u * u];
    path.push(weights.reduce((sum, weight, k) => sum.addScaledVector(pull[from + k]!, weight / 6), new Vector3()));
  }
  return path;
}

/** A tube whose thickness changes along its way: the body and its tail, and the tuft on the head. `along` is 0 at the start, 1 at the tip; `core` and `heading` are the middle of the tube there and the way it runs. */
export function sweptGeometry(path: Vector3[], radius: (along: number) => number, flat = 1, steps = 120, around = 40, roundEnd = false): BufferGeometry {
  const curve = new CatmullRomCurve3(path);
  const positions: number[] = [];
  const along: number[] = [];
  const core: number[] = [];
  const heading: number[] = [];
  const long = curve.getLength();
  const middle = new Vector3();
  const index: number[] = [];
  const point = new Vector3();
  const tangent = new Vector3();
  const side = new Vector3(1, 0, 0);
  const depth = new Vector3();
  const ring = (r: number, t: number): void => {
    for (let k = 0; k <= around; k += 1) {
      const angle = (k / around) * Math.PI * 2;
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r * flat;
      positions.push(point.x + side.x * x + depth.x * z, point.y + side.y * x + depth.y * z, point.z + side.z * x + depth.z * z);
      along.push(t);
      core.push(middle.x, middle.y, middle.z);
      heading.push(tangent.x * long, tangent.y * long, tangent.z * long);
    }
  };
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    curve.getPointAt(t, point);
    curve.getTangentAt(t, tangent);
    middle.copy(point);
    // The side vector is carried along, so the tube does not twist.
    side.addScaledVector(tangent, -side.dot(tangent)).normalize();
    depth.crossVectors(tangent, side);
    ring(radius(t), t);
  }
  const caps = roundEnd ? 8 : 0;
  if (roundEnd) {
    // A round tip that carries on in the direction the sides already have.
    const lean = Math.atan((radius(0.99) - radius(1)) / (0.01 * long));
    const ball = radius(1) / Math.cos(lean);
    for (let i = 1; i <= caps; i += 1) {
      const angle = lean + ((Math.PI / 2 - lean) * i) / caps;
      point.copy(middle).addScaledVector(tangent, ball * (Math.sin(angle) - Math.sin(lean)));
      ring(ball * Math.cos(angle), 1);
    }
  }
  const row = around + 1;
  const rows = steps + caps;
  for (let i = 0; i < rows; i += 1) {
    for (let k = 0; k < around; k += 1) {
      const at = i * row + k;
      index.push(at, at + 1, at + row, at + 1, at + row + 1, at + row);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute("along", new BufferAttribute(new Float32Array(along), 1));
  geometry.setAttribute("core", new BufferAttribute(new Float32Array(core), 3));
  geometry.setAttribute("heading", new BufferAttribute(new Float32Array(heading), 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  // The first and last column of points are the same place: share one normal, or a seam shows.
  const normal = geometry.getAttribute("normal") as BufferAttribute;
  for (let i = 0; i <= rows; i += 1) {
    const [a, b] = [i * row, i * row + around];
    point.set(normal.getX(a) + normal.getX(b), normal.getY(a) + normal.getY(b), normal.getZ(a) + normal.getZ(b)).normalize();
    normal.setXYZ(a, point.x, point.y, point.z);
    normal.setXYZ(b, point.x, point.y, point.z);
  }
  return geometry;
}
