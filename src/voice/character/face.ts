import type { Vector2, Vector4, WebGLProgramParametersWithUniforms } from "three";

/** The face is light behind the glass, drawn by the graphics chip, so it is sharp at any size and costs nothing to move. */

export interface FaceUniforms {
  /** Where the eyes look: right and up, about -1 to 1. */
  uLook: { value: Vector2 };
  /** Left eye open, right eye open, happy, sad. */
  uEyes: { value: Vector4 };
  /** Mouth: open, wide, round, smile. */
  uMouth: { value: Vector4 };
  /** 0 to 1: three dots in place of the mouth while it thinks. */
  uDots: { value: number };
  /** Brightness of the whole face. */
  uLight: { value: number };
  uTime: { value: number };
}

const functions = /* glsl */ `
  varying vec2 vSheet;
  uniform vec2 uLook;
  uniform vec4 uEyes;
  uniform vec4 uMouth;
  uniform float uDots;
  uniform float uLight;
  uniform float uTime;

  float softBox(vec2 p, vec2 b, float r) {
    r = min(r, min(b.x, b.y));
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }
  float shape(float d) {
    float w = max(fwidth(d), 0.0012);
    return 1.0 - smoothstep(-w, w, d);
  }
  float eye(vec2 p, float open, float happy, float sad, float side) {
    vec2 size = vec2(0.138, max(0.018, 0.192 * open));
    float d = softBox(p, size, 0.138);
    // Smiling: the eye closes into an arch. Sad: the lid comes down on the outside.
    vec2 q = p - vec2(0.0, -0.05);
    float arch = (q.y > 0.0 ? abs(length(q) - 0.125) : length(vec2(abs(q.x) - 0.125, q.y))) - 0.043;
    d = mix(d, arch, happy);
    float lid = p.y - (0.186 - sad * 0.13) + side * p.x * sad * 0.95;
    return max(d, sad > 0.01 ? lid : -1.0);
  }
`;

const paint = /* glsl */ `
  {
    vec2 p = vSheet;
    vec2 e = p - vec2(uLook.x * 0.085, 0.105 + uLook.y * 0.06);
    float left = eye(e - vec2(-0.36, 0.0), uEyes.x, uEyes.z, uEyes.w, -1.0);
    float right = eye(e - vec2(0.36, 0.0), uEyes.y, uEyes.z, uEyes.w, 1.0);
    float eyes = min(left, right);

    vec2 m = p - vec2(uLook.x * 0.05, -0.255 + uLook.y * 0.03 - uMouth.x * 0.012);
    float half_ = 0.135 + uMouth.y * 0.085 + uMouth.w * 0.045 - uMouth.z * 0.07 + uMouth.x * 0.025;
    float tall = 0.022 + uMouth.x * 0.165 + uMouth.z * 0.035 * uMouth.x;
    // The corners go up with a smile, less so once the mouth is open.
    float bend = (uMouth.w * 2.6 - 0.2) * (1.0 - uMouth.x * 0.55);
    m.y -= bend * (m.x * m.x - half_ * half_ * 0.35);
    // Closed it is a line. Open it is flatter above and rounder below, more so with a smile.
    float line = softBox(m, vec2(half_, 0.023), 0.023);
    float half2 = half_ + 0.012;
    vec2 bowl = vec2(half2, m.y > 0.0 ? tall * mix(0.95, 0.5, clamp(uMouth.w, 0.0, 1.0) * (1.0 - uMouth.z)) : tall * 1.22);
    float k = length(m / bowl);
    float hollow = k * (k - 1.0) / max(length(m / (bowl * bowl)), 0.001);
    float mouth = mix(line, hollow, smoothstep(0.03, 0.24, uMouth.x));

    float dots = 10.0;
    for (int i = 0; i < 3; i++) {
      float at = float(i) - 1.0;
      dots = min(dots, length(p - vec2(uLook.x * 0.05 + at * 0.115, -0.26 + 0.028 * max(0.0, sin(uTime * 5.2 - at * 0.9)))) - 0.03);
    }

    vec3 top = vec3(0.86, 0.985, 1.0);
    vec3 low = vec3(0.13, 0.78, 1.0);
    vec3 tint = mix(low, top, smoothstep(-0.34, 0.24, p.y));
    vec3 light = tint * shape(eyes) * 1.55;
    light += low * exp(-max(eyes, 0.0) * 17.0) * 0.3;

    float said = 1.0 - uDots;
    float inMouth = shape(mouth) * said;
    // The tongue rises as the jaw drops.
    float tongue = shape(length((m - vec2(0.0, -tall * 1.25)) * vec2(0.6, 1.0)) - tall * 0.8);
    vec3 lip = mix(top, low, 0.22) * 1.5;
    vec3 inside = mix(vec3(0.02, 0.09, 0.3), vec3(1.0, 0.33, 0.4) * 1.05, tongue);
    // Bright lips around a dark mouth, once it is open enough to see in.
    float rim = shape(-(mouth + 0.026));
    light = mix(light, mix(lip, inside, (1.0 - rim) * smoothstep(0.2, 0.36, uMouth.x)), inMouth);
    light += low * exp(-max(mouth, 0.0) * 19.0) * (1.0 - inMouth) * (0.2 + 0.2 * uMouth.x) * said;
    light += (top * shape(dots) * 1.4 + low * exp(-max(dots, 0.0) * 24.0) * 0.18) * uDots;

    totalEmissiveRadiance += light * uLight;
  }
`;

/** Adds the face to a sheet of glass (see `change` in studio.ts). */
export function drawFace(uniforms: FaceUniforms): (shader: WebGLProgramParametersWithUniforms) => void {
  return (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vSheet;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvSheet = uv;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\n${functions}`).replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n${paint}`);
  };
}

/** The badge on the chest: five bars that follow the sound. */
export function drawBadge(bars: { value: number[] }): (shader: WebGLProgramParametersWithUniforms) => void {
  return (shader) => {
    shader.uniforms.uBars = bars;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vSheet;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvSheet = uv;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vSheet;\nuniform float uBars[5];").replace(
      "#include <emissivemap_fragment>",
      /* glsl */ `#include <emissivemap_fragment>
      {
        float d = 10.0;
        for (int i = 0; i < 5; i++) {
          vec2 q = abs(vSheet - vec2((float(i) - 2.0) * 0.062, 0.0)) - vec2(0.0, 0.012 + uBars[i] * 0.105);
          d = min(d, length(max(q, 0.0)) - 0.019);
        }
        float w = max(fwidth(d), 0.0012);
        vec3 tint = mix(vec3(0.13, 0.78, 1.0), vec3(0.66, 0.95, 0.38), smoothstep(-0.13, 0.13, vSheet.x));
        totalEmissiveRadiance += tint * ((1.0 - smoothstep(-w, w, d)) * 1.5 + exp(-max(d, 0.0) * 34.0) * 0.22);
      }`,
    );
  };
}
