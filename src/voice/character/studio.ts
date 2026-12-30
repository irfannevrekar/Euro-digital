import { Color, ShaderChunk, Vector3, type MeshPhysicalMaterial, type WebGLProgramParametersWithUniforms } from "three";

/**
 * The light the character stands in: a dark studio with six soft lamps. What the lamps look
 * like in a shiny surface is worked out while drawing. The usual way, a picture of the
 * surroundings prepared beforehand, took more than half a second on a laptop, during which
 * the page could not be scrolled.
 */

interface Lamp {
  color: string;
  strength: number;
  /** Width and height, and where it stands; it faces the character. */
  size: [number, number];
  at: [number, number, number];
  /** A coloured lamp for the edges: soft white skin takes less of the blue one, and nothing of the green one. */
  edge?: "blue" | "green";
}

const lamps: Lamp[] = [
  { color: "#ffffff", strength: 7, size: [9, 5], at: [-3, 11, 5] },
  { color: "#eaf4ff", strength: 4.5, size: [4, 11], at: [-12, 2, 6] },
  { color: "#5fd8ff", strength: 5, size: [3, 12], at: [12, 1, -1], edge: "blue" },
  { color: "#b6f06a", strength: 2.6, size: [3, 8], at: [-10, -2, -7], edge: "green" },
  { color: "#7fb0ff", strength: 1.4, size: [14, 5], at: [0, -10, 4] },
  { color: "#ffffff", strength: 1.7, size: [6, 3], at: [7, 5, 11] },
];
const room = new Color("#58688c");

const n = (value: number): string => value.toFixed(5);
const vec = (v: Vector3 | Color): string => (v instanceof Color ? `vec3(${n(v.r)}, ${n(v.g)}, ${n(v.b)})` : `vec3(${n(v.x)}, ${n(v.y)}, ${n(v.z)})`);

function lampCode(): { seen: string; lit: string } {
  let seen = "";
  let lit = "";
  for (const { color, strength, size, at, edge } of lamps) {
    const much = edge ? `${edge}Lamp * ` : "";
    const to = new Vector3(...at);
    const far = to.length();
    to.normalize();
    const side = new Vector3(0, 1, 0).cross(to).normalize();
    const up = new Vector3().crossVectors(to, side);
    const light = new Color(color).multiplyScalar(strength);
    const [w, h] = [size[0] / 2 / far, size[1] / 2 / far];
    seen += `sum += ${much}${vec(light)} * softLamp(d, ${vec(to)}, ${vec(side)}, ${vec(up)}, vec2(${n(w)}, ${n(h)}), blur);\n`;
    lit += `sum += ${much}${vec(light.multiplyScalar((4 * w * h) / Math.PI))} * max(0.0, dot(d, ${vec(to)}));\n`;
  }
  return { seen, lit };
}

const { seen, lit } = lampCode();

const functions = /* glsl */ `
  uniform float uStudio;
  float softLamp(vec3 d, vec3 to, vec3 side, vec3 up, vec2 size, float blur) {
    float ahead = dot(d, to);
    if (ahead <= 0.02) return 0.0;
    vec2 at = abs(vec2(dot(d, side), dot(d, up))) / ahead;
    vec2 inside = smoothstep(-vec2(blur), vec2(blur), size - at) * size / (size + blur * 0.5);
    return inside.x * inside.y;
  }
  vec3 studioSeen(vec3 toEye, vec3 normal, float roughness) {
    vec3 d = reflect(-toEye, normal);
    d = normalize(mix(d, normal, roughness * roughness * roughness * roughness));
    d = inverseTransformDirection(d, viewMatrix);
    float blur = 0.02 + roughness * 1.05;
    vec3 sum = ${vec(room)};
    ${seen}
    return sum * uStudio;
  }
  vec3 studioLit(vec3 normal) {
    vec3 d = inverseTransformDirection(normal, viewMatrix);
    vec3 sum = ${vec(room)};
    ${lit}
    return sum * PI * uStudio;
  }
`;

const apply = /* glsl */ `
  irradiance += studioLit(geometryNormal);
  radiance += studioSeen(geometryViewDir, geometryNormal, material.roughness);
  clearcoatRadiance += studioSeen(geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness);
`;

// The lamps behind the character are coloured as well.
const lampsBehind = "float blueLamp = 1.0;\nfloat greenLamp = 1.0;\n" + ShaderChunk.lights_pars_begin.replace("light.color = directionalLight.color;", "light.color = directionalLight.color;\nif (directionalLight.color.b < 0.9 * directionalLight.color.g) light.color *= greenLamp;\nelse if (directionalLight.color.r < 0.9 * directionalLight.color.g) light.color *= blueLamp;");

/** Soft white skin instead of polished: hardly any shine, and little of the coloured lamps. Both are 0 to 1, in the drawing code's own words. */
export const satin = (much: string, blue = "1.0 - 0.85 * much"): string => /* glsl */ `#include <lights_physical_fragment>
  {
    float much = ${much};
    material.clearcoat *= 1.0 - 0.88 * much;
    material.roughness = mix(material.roughness, 0.52, much);
    blueLamp = ${blue};
    greenLamp = 1.0 - much;
    // A gentle lilac shade on everything that faces down.
    vec3 shade = mix(vec3(1.0), mix(vec3(0.73, 0.78, 0.95), vec3(0.97, 0.98, 1.0), smoothstep(-0.75, 0.5, normal.y)), much);
    material.diffuseColor *= shade;
    material.diffuseContribution *= shade;
  }`;

/**
 * Puts a material in the studio. `amount` is how strongly it takes the light. `change` may add
 * to its drawing code; materials with the same `kind` must have the same change.
 */
export function inStudio(material: MeshPhysicalMaterial, amount: number, kind = "plain", change?: (shader: WebGLProgramParametersWithUniforms) => void): MeshPhysicalMaterial {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uStudio = { value: amount };
    shader.fragmentShader = shader.fragmentShader.replace("#include <lights_pars_begin>", lampsBehind).replace("#include <lights_physical_pars_fragment>", `#include <lights_physical_pars_fragment>\n${functions}`).replace("#include <lights_fragment_maps>", apply);
    change?.(shader);
  };
  material.customProgramCacheKey = () => `eurojini-${kind}`;
  return material;
}
