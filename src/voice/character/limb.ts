import { BufferAttribute, BufferGeometry, CatmullRomCurve3, DynamicDrawUsage, Vector2, Vector3, Vector4, type WebGLProgramParametersWithUniforms } from "three";

/**
 * Arms that are part of the body, as on a figure pressed from one piece of clay. An arm is a soft
 * tube that starts inside the chest. Around the place where it leaves the body lies a third piece,
 * the seam: skin that starts flat on the body, runs through the corner in one curve and ends flat
 * on the arm. It is worked out again for every drawing, so there is no joint however the arm moves.
 */

export const armShape = {
  /** Where the arm starts and turns, inside the chest. The other arm mirrors it. */
  start: [0.42, -0.06, 0.03] as const,
  upper: 0.84,
  lower: 0.6,
  /** Thick where it leaves the body, thinner to the hand. */
  root: 0.198,
  elbow: 0.115,
  wrist: 0.1,
  /** How wide the curve between the body and the arm is. */
  soft: 0.36,
};

/** How much of the arm is taken up by the curve of the elbow. */
const roundElbow = 0.3;

/** Where the body begins and the neck above it ends. */
const top = 0.42;
const slice = 0.055;
/** Slices of the neck, and of the neck and the body together. */
const above = 6;
const slices = 28 + above;

export interface SkinUniforms {
  /** For each arm: the start and its thickness, the elbow and its thickness. Left of the picture first. */
  uArms: { value: Vector4[] };
  /** The width of the neck and the body from the top down, and how fast it changes. */
  uTrunk: { value: Vector2[] };
  uTrunkLong: { value: number };
}

export function skinUniforms(spine: Vector3[], radius: (along: number) => number): SkinUniforms {
  const length = new CatmullRomCurve3(spine).getLength();
  const width = (i: number): number => radius(((i - above) * slice) / length);
  return {
    uArms: { value: Array.from({ length: 4 }, () => new Vector4()) },
    uTrunk: { value: Array.from({ length: slices }, (_, i) => new Vector2(width(i), (width(i - 1) - width(i + 1)) / (2 * slice))) },
    uTrunkLong: { value: length },
  };
}

const f = (value: number): string => value.toFixed(4);

/** Adds the seams to a material's drawing code. `flat` is how flat the body is from front to back. */
export function sewSkin(shader: WebGLProgramParametersWithUniforms, uniforms: SkinUniforms, flat: number): void {
  Object.assign(shader.uniforms, uniforms);
  shader.vertexShader = shader.vertexShader
    .replace(
      "#include <common>",
      /* glsl */ `#include <common>
      // Only for a seam: which arm (-1 or 1, 0 for everything else), the spoke around it, and the place across: -1 on the body, 1 on the arm.
      attribute vec3 seam;
      uniform vec4 uArms[4];
      uniform vec2 uTrunk[${slices}];
      uniform float uTrunkLong;
      // How far a place is from the body, and the direction away from it.
      float toTrunk(vec3 p, out vec3 way) {
        float at = clamp((${f(top + above * slice)} - p.y) / ${f(slice)}, 0.0, ${f(slices - 1.001)});
        int i = int(at);
        vec2 here = mix(uTrunk[i], uTrunk[i + 1], at - float(i));
        vec2 round = vec2(p.x, p.z / ${f(flat)});
        float wide = max(length(round), 0.0001);
        way = vec3(round.x / wide, -here.y, round.y / wide / ${f(flat)});
        float steep = length(way);
        way /= steep;
        return (wide - here.x) / steep;
      }
      // The same for an arm. down is how far down the upper arm the place is, 0 to 1.
      float toArm(vec4 from, vec4 to, vec3 p, out vec3 way, out float down) {
        vec3 line = to.xyz - from.xyz;
        down = clamp(dot(p - from.xyz, line) / dot(line, line), 0.0, 1.0);
        way = p - from.xyz - line * down;
        float away = max(length(way), 0.0001);
        way /= away;
        return away - mix(from.w, to.w, down);
      }
      // The curve gets narrower down the arm, so an arm that hangs beside the body stays free of it, and up the neck,
      // so the shoulders stay round beside it.
      float softAt(float down, vec3 p) {
        return ${f(armShape.soft)} * (1.0 - smoothstep(0.45, 0.78, down)) * mix(1.0, 0.55, smoothstep(0.0, 0.26, p.y)) + 0.0001;
      }
      // Two shapes joined by a curve of this width. The direction away from both goes into a.
      float join(float one, inout vec3 a, float two, vec3 b, float soft) {
        float both = max(soft - abs(one - two), 0.0) / soft;
        a = mix(b, a, one < two ? 1.0 - both * both * 0.5 : both * both * 0.5);
        return min(one, two) - both * both * both * soft / 6.0;
      }
      // The body with the other arm already on it.
      float toBody(vec3 p, out vec3 way) {
        int arm = seam.x < 0.0 ? 2 : 0;
        vec3 b;
        float down;
        float one = toArm(uArms[arm], uArms[arm + 1], p, way, down);
        return join(one, way, toTrunk(p, b), b, softAt(down, p));
      }
      vec3 onArm(vec4 from, vec4 to, vec3 spoke, float down) {
        return mix(from.xyz, to.xyz, down) + spoke * mix(from.w, to.w, down);
      }
      vec3 onBody(vec3 p) {
        vec3 way;
        for (int i = 0; i < 4; i++) {
          float away = toBody(p, way);
          p -= way * away / max(dot(way, way), 0.2);
        }
        return p;
      }
      void sew(out vec3 p, out vec3 way, out float body) {
        int arm = seam.x < 0.0 ? 0 : 2;
        vec4 from = uArms[arm], to = uArms[arm + 1];
        vec3 line = normalize(to.xyz - from.xyz);
        vec3 side = normalize(cross(line, vec3(0.0, 0.0, 1.0)));
        vec3 spoke = side * cos(seam.y) + cross(line, side) * sin(seam.y);
        vec3 a, b;
        float down, low = 0.0, high = 1.0;
        // Where this spoke of the arm leaves the body.
        for (int i = 0; i < 12; i++) {
          float middle = 0.5 * (low + high);
          if (toBody(onArm(from, to, spoke, middle), b) < 0.0) low = middle;
          else high = middle;
        }
        float leaves = high;
        if (seam.z > 0.0) {
          // On along the arm, to where the curve has ended.
          low = leaves;
          high = 1.0;
          for (int i = 0; i < 9; i++) {
            float middle = 0.5 * (low + high);
            p = onArm(from, to, spoke, middle);
            if (toBody(p, b) < softAt(middle, p)) low = middle;
            else high = middle;
          }
          p = onArm(from, to, spoke, mix(leaves, high, seam.z));
        } else {
          // Back over the body, away from the arm.
          p = onArm(from, to, spoke, leaves);
          toBody(p, b);
          b = normalize(b);
          // Beside an arm that lies along the body that is back the way the arm came, over the shoulder.
          vec3 back = spoke - 0.7 * line;
          back = normalize(back - b * dot(back, b) + 0.0001 * side);
          low = 0.0;
          high = 0.8;
          for (int i = 0; i < 9; i++) {
            float middle = 0.5 * (low + high);
            vec3 there = onBody(p + back * middle);
            if (toArm(from, to, there, a, down) < softAt(down, there)) low = middle;
            else high = middle;
          }
          p = onBody(p - back * high * seam.z);
        }
        // From there out to the skin that lies around everything. Both arms count alike, so the two seams are one
        // surface where they meet under the neck.
        for (int i = 0; i < 8; i++) {
          float arms = toArm(from, to, p, way, down);
          body = toTrunk(p, a);
          float off = join(arms, way, body, a, softAt(down, p)) + toBody(p, b) - body;
          way += b - a;
          p -= way * clamp(off / max(dot(way, way), 0.04), -0.1, 0.1);
        }
        way = normalize(way);
        // A hair above the body and the arm, and under them where the seam ends, so its edges never show:
        // deeper on the body, where the last strip would otherwise bridge the hollow of the neck.
        p += way * (seam.z < 0.0 ? mix(0.0012, -0.045, smoothstep(0.78, 1.0, -seam.z)) : mix(0.0012, -0.005, smoothstep(0.88, 1.0, seam.z)));
      }`,
    )
    .replace(
      "#include <beginnormal_vertex>",
      /* glsl */ `#include <beginnormal_vertex>
      vec3 sewn = position;
      float ownAlong = along;
      // 0 on the body, 1 on an arm, which has no line running through it.
      float armness = dot(heading, heading) > 0.0 ? 0.0 : 1.0;
      if (seam.x != 0.0) {
        float body;
        sew(sewn, objectNormal, body);
        // The colour of the body where it starts, the white of the arm where it ends.
        armness = smoothstep(0.02, 0.2, body);
        ownAlong = mix((${f(top)} - sewn.y) / uTrunkLong, 0.3, armness);
      }`,
    )
    .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed = sewn;");
}

/** The seam of one arm. Its points only say which spoke and how far across; the drawing code puts them in place. */
export function seamGeometry(which: 1 | -1): BufferGeometry {
  const [spokes, across] = [84, 26];
  const seam: number[] = [];
  const index: number[] = [];
  for (let k = 0; k <= spokes; k += 1) {
    // Closer together on the upper side, where they spread out over the hollow of the neck.
    const turn = (k / spokes) * Math.PI * 2;
    const spoke = turn + which * 0.45 * Math.sin(turn);
    for (let i = 0; i <= across; i += 1) seam.push(which, spoke, (i / across) * 2 - 1);
  }
  for (let k = 0; k < spokes; k += 1) {
    for (let i = 0; i < across; i += 1) {
      const at = k * (across + 1) + i;
      index.push(at, at + across + 1, at + 1, at + 1, at + across + 1, at + across + 2);
    }
  }
  const points = seam.length / 3;
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(points * 3), 3));
  geometry.setAttribute("normal", new BufferAttribute(new Float32Array(points * 3), 3));
  geometry.setAttribute("seam", new BufferAttribute(new Float32Array(seam), 3));
  geometry.setIndex(index);
  return geometry;
}

const around = 28;
/** Rings from the chest to the elbow, round it, and on to the wrist. */
const rings = { upper: 6, elbow: 12, lower: 3 };
const count = rings.upper + rings.elbow + rings.lower + 1;

const [from, to, upper, lower, tangent, side, over, ring, foot] = Array.from({ length: 9 }, () => new Vector3()) as [Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3, Vector3];

/** One arm: a soft tube that bends at the elbow like rubber. */
export class Limb {
  readonly geometry = new BufferGeometry();
  readonly start: Vector3;
  private readonly position: BufferAttribute;
  private readonly normal: BufferAttribute;
  private readonly chest: Vector4;
  private readonly bow: Vector4;

  constructor(which: 1 | -1, { uArms }: SkinUniforms) {
    const [x, y, z] = armShape.start;
    this.start = new Vector3(which * x, y, z);
    [this.chest, this.bow] = which === -1 ? [uArms.value[0]!, uArms.value[1]!] : [uArms.value[2]!, uArms.value[3]!];
    this.chest.set(this.start.x, y, z, armShape.root);
    const points = count * (around + 1);
    const index: number[] = [];
    for (let i = 0; i < count - 1; i += 1) {
      for (let k = 0; k < around; k += 1) {
        const at = i * (around + 1) + k;
        index.push(at, at + 1, at + around + 1, at + 1, at + around + 2, at + around + 1);
      }
    }
    this.position = new BufferAttribute(new Float32Array(points * 3), 3).setUsage(DynamicDrawUsage);
    this.normal = new BufferAttribute(new Float32Array(points * 3), 3).setUsage(DynamicDrawUsage);
    this.geometry.setAttribute("position", this.position);
    this.geometry.setAttribute("normal", this.normal);
    this.geometry.setAttribute("along", new BufferAttribute(new Float32Array(points).fill(0.3), 1));
    this.geometry.setIndex(index);
  }

  /** Bends the arm over this elbow to this wrist. */
  bend(elbow: Vector3, wrist: Vector3): void {
    upper.copy(elbow).sub(this.start).normalize();
    lower.copy(wrist).sub(elbow).normalize();
    this.bow.set(elbow.x, elbow.y, elbow.z, armShape.elbow);

    let at = 0;
    const thick = (down: number): number => armShape.root + (armShape.elbow - armShape.root) * down;
    const straight = 1 - roundElbow / armShape.upper;
    side.set(0, 0, 1);
    tangent.copy(upper);
    for (let i = 0; i <= rings.upper; i += 1) {
      const down = (straight * i) / rings.upper;
      ring.lerpVectors(this.start, elbow, down);
      this.write(at++, thick(down));
    }
    from.copy(elbow).addScaledVector(upper, -roundElbow);
    to.copy(elbow).addScaledVector(lower, roundElbow);
    for (let i = 1; i <= rings.elbow; i += 1) {
      const u = i / rings.elbow;
      const v = 1 - u;
      ring.set(0, 0, 0).addScaledVector(from, v * v).addScaledVector(elbow, 2 * v * u).addScaledVector(to, u * u);
      tangent.set(0, 0, 0).addScaledVector(upper, v).addScaledVector(lower, u).normalize();
      this.write(at++, thick(straight + (1 - straight) * (1 - v * v)));
    }
    tangent.copy(lower);
    for (let i = 1; i <= rings.lower; i += 1) {
      ring.lerpVectors(to, wrist, i / rings.lower);
      this.write(at++, armShape.elbow + ((armShape.wrist - armShape.elbow) * i) / rings.lower);
    }
    this.position.needsUpdate = true;
    this.normal.needsUpdate = true;
  }

  private write(row: number, thick: number): void {
    // The ring turns with the arm, without twisting it.
    side.addScaledVector(tangent, -side.dot(tangent)).normalize();
    over.crossVectors(tangent, side);
    for (let k = 0; k <= around; k += 1) {
      const angle = (k / around) * Math.PI * 2;
      const [x, y] = [Math.cos(angle), Math.sin(angle)];
      foot.set(side.x * x + over.x * y, side.y * x + over.y * y, side.z * x + over.z * y);
      const at = row * (around + 1) + k;
      this.normal.setXYZ(at, foot.x, foot.y, foot.z);
      this.position.setXYZ(at, ring.x + foot.x * thick, ring.y + foot.y * thick, ring.z + foot.z * thick);
    }
  }
}
