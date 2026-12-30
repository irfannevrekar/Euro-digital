import {
  AdditiveBlending,
  BufferAttribute,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  NeutralToneMapping,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Scene,
  ShaderMaterial,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
  type BufferGeometry,
  type Material,
} from "three";
import type { AgentState } from "../realtime/client";
import { drawBadge, drawFace, type FaceUniforms } from "./face";
import { handGeometries } from "./hand";
import { keepClear } from "./clear";
import { armShape, Limb, seamGeometry, sewSkin, skinUniforms, type SkinUniforms } from "./limb";
import { closedMouth, type MouthShape } from "./mouth";
import { inStudio, satin } from "./studio";
import { Swish, swishCode } from "./tail";
import { blobGeometry, flowingPath, patchGeometry, patchOutline, sweptGeometry, type Blob, type Patch } from "./shapes";

/**
 * EuroJini, the character on the industry pages: a small genie in white and glass, drawn in
 * real 3D. This file knows nothing about React or the voice engine; it is told what the call
 * is doing (setState), and asks for the sound while it draws (the two functions in `Senses`).
 */

export interface Senses {
  /** The shape of the mouth for the sound leaving the speakers at this moment. */
  mouth(): MouthShape;
  /** Loudness of the visitor's microphone and of the assistant's voice, 0 to 1. */
  levels(): { mic: number; out: number };
}

const WHITE = "#ffffff";
const BLUE = "#18b6e3";
const GREEN = "#86c440";
const NAVY = "#0b1a3f";

/** A value that glides to where it is sent. `speed` is how much of the way it covers in a second, roughly. */
class Glide {
  value: number;
  target: number;
  private readonly speed: number;
  constructor(value: number, speed: number) {
    this.value = value;
    this.target = value;
    this.speed = speed;
  }
  step(dt: number): number {
    this.value += (this.target - this.value) * (1 - Math.exp(-this.speed * dt));
    return this.value;
  }
}

/** The same for a place, with a little overshoot, so hands feel like they have weight. */
class Swing {
  readonly value: Vector3;
  readonly target: Vector3;
  private readonly velocity = new Vector3();
  private readonly pull: number;
  private readonly drag: number;
  constructor(at: [number, number, number], pull: number, drag: number) {
    this.value = new Vector3(...at);
    this.target = new Vector3(...at);
    this.pull = pull;
    this.drag = drag;
  }
  step(dt: number): Vector3 {
    // Small steps keep the spring steady when a frame was late.
    for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 120) {
      const step = Math.min(left, 1 / 120);
      this.velocity.x += ((this.target.x - this.value.x) * this.pull - this.velocity.x * this.drag) * step;
      this.velocity.y += ((this.target.y - this.value.y) * this.pull - this.velocity.y * this.drag) * step;
      this.velocity.z += ((this.target.z - this.value.z) * this.pull - this.velocity.z * this.drag) * step;
      this.value.addScaledVector(this.velocity, step);
    }
    return this.value;
  }
  /** Something is in the way: it is moved by this much, and slides along instead of pressing on. */
  slide(by: Vector3): void {
    this.value.add(by);
    const long = by.length();
    const against = long > 0 ? this.velocity.dot(by) / long : 0;
    // A light touch slows it a little, a firm one stops it.
    if (against < 0) this.velocity.addScaledVector(by, (-against / long) * Math.min(1, long / 0.05));
  }
}

/** Slow, uneven movement that never repeats visibly. */
const drift = (time: number, seed: number): number => Math.sin(time * 0.73 + seed) * 0.5 + Math.sin(time * 1.31 + seed * 2.1) * 0.3 + Math.sin(time * 2.17 + seed * 3.7) * 0.2;

const head: Blob = { size: [1.24, 0.96, 0.94], boxy: 2.7, taper: -0.05 };
/** Where the middle of the head is, and the point on the neck that the head turns on. */
const neck = { head: 1.31, joint: 0.41 };
const visor: Patch = { on: head, width: 0.985, height: 0.665, rise: -0.04, boxy: 3, lift: 0.045 };

/** What the body does in each state of the call. */
interface Pose {
  /** Hands, in body space. The first is on the left of the picture. */
  left: [number, number, number];
  right: [number, number, number];
  /** Turn of the hands around their own arm, and lean of the hand. */
  leftTurn: [number, number, number];
  rightTurn: [number, number, number];
  /** How far the left elbow hangs down. */
  leftDrop: number;
  lean: number;
  headTurn: number;
  headNod: number;
  headTilt: number;
  look: [number, number];
  happy: number;
  sad: number;
  smile: number;
  eyes: number;
}

const rest: Pose = {
  left: [-1.1, -0.68, 0.5],
  right: [1.1, -0.68, 0.5],
  leftTurn: [0.35, 0.9, 1.5],
  rightTurn: [0.35, -0.9, -1.5],
  leftDrop: 0.72,
  lean: 0,
  headTurn: 0,
  headNod: 0,
  headTilt: 0,
  look: [0, 0],
  happy: 0,
  sad: 0,
  smile: 0.75,
  eyes: 1,
};

const poses: Record<AgentState, Pose> = {
  // Before a call one flat hand carries the industry's piece, and the other points out the messages.
  idle: { ...rest, left: [-1.44, -0.38, 0.62], leftTurn: [0, 1.8, 1.27], leftDrop: 0.4, right: [1.36, -0.2, 0.56], rightTurn: [-0.25, -0.9, -1.15] },
  connecting: { ...rest, left: [-0.5, -0.5, 0.98], right: [0.5, -0.5, 0.98], leftTurn: [0.2, 0.9, -0.5], rightTurn: [0.2, -0.9, 0.5], headNod: -0.05, smile: 0.5, eyes: 1.05 },
  reconnecting: { ...rest, headTilt: 0.1, look: [0.5, 0.6], smile: 0.2, eyes: 0.95 },
  listening: { ...rest, right: [1.55, 0.67, 0.36], rightTurn: [0.05, -0.9, 0.14], lean: 0.1, headTilt: -0.13, headNod: 0.05, smile: 0.7, eyes: 1.08 },
  thinking: { ...rest, right: [0.46, 0.27, 1.04], rightTurn: [-0.15, -0.3, 0.55], left: [-0.62, -0.62, 0.9], leftTurn: [0.4, 1, -0.9], headTilt: 0.12, headTurn: -0.12, headNod: -0.08, look: [-0.75, 0.95], smile: 0.25, eyes: 0.92 },
  working: { ...rest, right: [1.42, 0.28, 0.6], rightTurn: [-0.2, -0.6, -0.55], headTurn: 0.2, look: [0.6, -0.1], smile: 0.9, eyes: 1 },
  speaking: { ...rest, left: [-1.08, -0.38, 0.84], right: [1.08, -0.38, 0.84], leftTurn: [-0.5, 0.5, 0.7], rightTurn: [-0.5, -0.5, -0.7], lean: 0.05, smile: 0.62 },
  ended: { ...rest, happy: 0.85, smile: 0.95, headTilt: 0.07 },
};

const { upper: upperArm, lower: lowerArm } = armShape;
/** How far a hand can bend away from its forearm: about as far as a real wrist. */
const wristLimit = 0.7;

interface Arm {
  side: 1 | -1;
  limb: Limb;
  /** The cuff sits on the forearm, so it stays in line with it however the hand turns. */
  cuff: Mesh;
  hand: Mesh;
  at: Swing;
  turn: Swing;
  drop: Glide;
}

export class Character {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(25, 1, 0.1, 60);
  private readonly root = new Group();
  private readonly body = new Group();
  private readonly headGroup = new Group();
  private readonly tuft = new Group();
  private readonly arms: Arm[] = [];
  private readonly face: FaceUniforms = {
    uLook: { value: new Vector2() },
    uEyes: { value: new Vector4(1, 1, 0, 0) },
    uMouth: { value: new Vector4(0, 0, 0, 0.7) },
    uDots: { value: 0 },
    uLight: { value: 1 },
    uTime: { value: 0 },
  };
  private readonly bars = { value: [0.1, 0.2, 0.3, 0.2, 0.1] };
  private swish: Swish | null = null;
  private readonly ground = { uTime: { value: 0 }, uLevel: { value: 0 }, uOn: { value: 0 } };
  private readonly earLight: MeshBasicMaterial;
  private readonly trash: { dispose(): void }[] = [];
  private readonly senses: Senses;
  private readonly calm: boolean;

  private state: AgentState = "idle";
  private pose: Pose = poses.idle;
  private failed = false;
  private time = 0;
  private nextBlink = 1.6;
  private blinkAt = -1;
  private greetUntil = 0;
  private readonly pointer = new Vector2();
  private pointerOn = false;
  private attention: "messages" | null = null;
  private beat = 0;
  private lastOpen = 0;
  private hand: 1 | -1 = 1;

  private readonly g = {
    lookX: new Glide(0, 9),
    lookY: new Glide(0, 9),
    turn: new Glide(0, 5),
    nod: new Glide(0, 5),
    tilt: new Glide(0, 4),
    lean: new Glide(0, 4),
    happy: new Glide(0, 9),
    sad: new Glide(0, 6),
    smile: new Glide(0.7, 7),
    eyes: new Glide(1, 8),
    dots: new Glide(0, 9),
    open: new Glide(0, 34),
    wide: new Glide(0, 24),
    round: new Glide(0, 24),
    loud: new Glide(0, 14),
    mic: new Glide(0, 12),
    stretch: new Glide(0, 13),
    on: new Glide(0, 3),
  };

  /**
   * Makes the character in small steps with a pause after each, and lets the browser prepare
   * the drawing programs in the background, so the page stays free to scroll meanwhile.
   */
  static async create(canvas: HTMLCanvasElement, senses: Senses, options: { calm: boolean; sharpness: number }, size: { width: number; height: number }): Promise<Character> {
    const character = new Character(canvas, senses, options);
    for (const step of character.steps()) {
      step();
      await pause();
    }
    character.resize(size.width, size.height);
    let broken = false;
    character.renderer.debug.onShaderError = () => {
      broken = true;
    };
    const seen = new Set<Material | Material[]>();
    const parts: Mesh[] = [];
    character.scene.traverse((part) => {
      if (!(part instanceof Mesh) || seen.has(part.material)) return;
      seen.add(part.material);
      parts.push(part);
    });
    for (const part of parts) {
      character.renderer.compile(part, character.camera, character.scene);
      await pause();
    }
    await character.renderer.compileAsync(character.scene, character.camera);
    character.render(0);
    if (broken) {
      // This device cannot draw a part of it: better no figure than half of one.
      character.dispose();
      throw new Error("The character cannot be drawn on this device");
    }
    return character;
  }

  private constructor(canvas: HTMLCanvasElement, senses: Senses, options: { calm: boolean; sharpness: number }) {
    this.senses = senses;
    this.calm = options.calm;
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(options.sharpness);
    this.renderer.toneMapping = NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.camera.position.set(0, 0.55, 13.6);
    this.camera.lookAt(0, 0.08, 0);
    this.earLight = this.keep(new MeshBasicMaterial({ color: BLUE }));
  }

  private *steps(): Generator<() => void> {
    yield () => this.lights();
    yield* this.build();
    yield () => {
      this.scene.add(this.root);
      this.settle();
    };
  }

  // ── What the page tells it ──

  setState(state: AgentState, failed = false): void {
    if (state === this.state && failed === this.failed) return;
    this.state = state;
    this.failed = failed;
    this.pose = failed ? { ...poses.ended, happy: 0, sad: 0.9, smile: -0.05, headNod: 0.1, headTilt: 0.12 } : poses[state];
    this.greetUntil = 0;
    if (state === "ended" && !failed) this.greet(2.6);
    if (state === "connecting") this.g.stretch.value = -0.09;
    this.nextBlink = Math.min(this.nextBlink, this.time + 0.05);
  }

  /** A wave of the hand. */
  greet(seconds = 2.4): void {
    if (!this.calm) this.greetUntil = this.time + seconds;
  }

  /** Where the mouse is, seen from the middle of the character: -1 to 1 each way. Null when there is no mouse. */
  setPointer(at: { x: number; y: number } | null): void {
    this.pointerOn = at !== null;
    if (at) this.pointer.set(at.x, at.y);
  }

  /** The visitor is about to pick a message: look at it. */
  setAttention(on: "messages" | null): void {
    this.attention = on;
  }

  /** Pixels drawn for each pixel of the page. */
  setSharpness(sharpness: number): void {
    this.renderer.setPixelRatio(sharpness);
  }

  resize(width: number, height: number): void {
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    // The figure keeps its size when the canvas is wide, and shrinks to fit when it is narrow.
    this.camera.zoom = Math.min(1, this.camera.aspect / 0.74);
    this.camera.updateProjectionMatrix();
  }

  render(dt: number): void {
    this.move(Math.min(dt, 0.1));
    this.renderer.render(this.scene, this.camera);
  }

  /** Runs the movement ahead without drawing, so the first picture is a settled one. */
  settle(seconds = 2.5): void {
    for (let t = 0; t < seconds; t += 1 / 30) this.move(1 / 30);
  }

  dispose(): void {
    for (const item of this.trash) item.dispose();
    this.renderer.dispose();
  }

  // ── Movement ──

  private move(dt: number): void {
    const { g, pose, state } = this;
    this.time += dt;
    const time = this.time;
    const live = this.calm ? 0 : 1;
    const greeting = time < this.greetUntil;

    // The mouth follows the sound itself, never the state of the call: it opens on the first
    // sound that reaches the speakers and is shut again in every pause.
    const mouth = state === "idle" ? closedMouth : this.senses.mouth();
    const { mic, out } = state === "idle" ? { mic: 0, out: 0 } : this.senses.levels();
    g.open.target = mouth.open;
    g.wide.target = mouth.wide;
    g.round.target = mouth.round;
    const open = g.open.step(dt);
    g.loud.target = out;
    const loud = g.loud.step(dt);
    g.mic.target = state === "listening" ? mic : 0;
    const heard = g.mic.step(dt);
    const talking = Math.min(1, loud * 1.6);

    // A stressed syllable: a small nod and a move of one hand.
    if (open - this.lastOpen > 0.055 && open > 0.42 && time - this.beat > 0.42) {
      this.beat = time;
      if (Math.random() < 0.6) this.hand = this.hand === 1 ? -1 : 1;
      if (live) g.stretch.value += 0.028;
    }
    this.lastOpen = open;
    const accent = Math.exp(-(time - this.beat) * 5) * (this.beat > 0 ? 1 : 0) * live;

    // Eyes and head.
    let lookX = pose.look[0];
    let lookY = pose.look[1];
    let turn = pose.headTurn;
    let nod = pose.headNod;
    if (this.attention === "messages" && state === "idle") {
      lookX = 0.95;
      lookY = -0.05;
      turn = 0.34;
    } else if (this.pointerOn && (state === "idle" || state === "listening" || state === "speaking" || state === "ended") && !this.calm) {
      const much = state === "idle" ? 1 : 0.45;
      lookX += this.pointer.x * 0.9 * much;
      lookY += this.pointer.y * 0.8 * much;
      turn += this.pointer.x * 0.36 * much;
      nod -= this.pointer.y * 0.2 * much;
    } else {
      lookX += Math.round(drift(time * 0.5, 2) * 1.6) * 0.22 * live;
      turn += drift(time * 0.6, 5) * 0.08 * live;
    }
    g.lookX.target = lookX;
    g.lookY.target = lookY;
    g.turn.target = turn + drift(time * 1.5, 1) * 0.1 * talking * live;
    g.nod.target = nod + drift(time * 1.9, 3) * 0.05 * talking * live;
    g.tilt.target = pose.headTilt + drift(time * 0.8, 8) * (0.03 + talking * 0.05) * live + (greeting ? 0.12 : 0);
    g.lean.target = pose.lean;
    this.face.uLook.value.set(g.lookX.step(dt), g.lookY.step(dt));

    // Blinks: quick, uneven, sometimes two in a row.
    if (time > this.nextBlink) {
      this.blinkAt = time;
      this.nextBlink = time + (Math.random() < 0.18 ? 0.32 : 2.2 + Math.random() * 3.2);
    }
    const blink = time - this.blinkAt;
    const lid = blink >= 0 && blink < 0.17 && this.blinkAt >= 0 ? Math.abs(blink - 0.075) / 0.095 : 1;
    g.happy.target = greeting ? 0.9 : this.attention === "messages" && state === "idle" ? 0.55 : pose.happy;
    g.sad.target = pose.sad;
    g.smile.target = greeting ? 1 : pose.smile;
    g.eyes.target = pose.eyes + heard * 0.12;
    g.dots.target = state === "thinking" || state === "connecting" || state === "reconnecting" ? 1 : 0;
    // A sound always shows as a mouth, even if the call still counts as thinking.
    if (open > 0.05) g.dots.value *= 0.6;
    const wide = g.eyes.step(dt) * Math.min(1, Math.max(0.06, lid));
    this.face.uEyes.value.set(wide, wide, g.happy.step(dt), g.sad.step(dt));
    this.face.uMouth.value.set(open, g.wide.step(dt), g.round.step(dt), g.smile.step(dt));
    this.face.uDots.value = g.dots.step(dt);
    this.face.uTime.value = time;

    // Body: it floats, breathes, and gives a little with each stressed syllable.
    g.stretch.target = 0;
    const stretch = g.stretch.step(dt);
    const float = Math.sin(time * 1.25) * 0.065 * live;
    const breath = Math.sin(time * 1.7) * 0.008 * live;
    this.root.position.y = float;
    this.body.scale.set(1 - stretch * 0.5 - breath * 0.5, 1 + stretch + breath, 1 - stretch * 0.5 - breath * 0.5);
    this.body.rotation.set(g.lean.step(dt), g.turn.value * 0.32 + drift(time * 0.5, 4) * 0.05 * live, drift(time * 0.7, 6) * 0.03 * live);
    // The head turns on the neck, not around its own middle.
    this.headGroup.rotation.set(g.nod.step(dt) + accent * 0.055 - open * 0.03, g.turn.step(dt), -g.tilt.step(dt));
    this.headGroup.position.set(0, neck.joint, 0).applyEuler(this.headGroup.rotation);
    this.headGroup.position.y += neck.head - neck.joint + stretch * 0.5 + float * 0.25;
    this.tuft.rotation.z = (drift(time * 1.4, 9) * 0.06 - (g.turn.target - g.turn.value) * 0.5) * live;
    this.swish?.swing(time * live);

    // Arms.
    for (const arm of this.arms) {
      const left = arm.side === -1;
      const [x, y, z] = left ? pose.left : pose.right;
      const [a, b, c] = left ? pose.leftTurn : pose.rightTurn;
      arm.at.target.set(x, y, z);
      arm.turn.target.set(a, b, c);
      arm.drop.target = left ? pose.leftDrop : rest.leftDrop;
      if (live) {
        arm.at.target.x += drift(time * 0.7, arm.side * 3) * 0.05;
        arm.at.target.y += drift(time * 0.9, arm.side * 5) * 0.06 + float * 0.5;
      }
      if (state === "speaking" && live) {
        const lead = arm.side === this.hand ? 1 : 0.35;
        arm.at.target.y += (talking * 0.26 + accent * 0.2) * lead + drift(time * 1.7, arm.side * 2) * 0.14 * talking;
        arm.at.target.x += arm.side * talking * 0.12 * lead;
        arm.turn.target.z -= arm.side * talking * 0.3 * lead;
      }
      if (greeting && !left) {
        arm.at.target.set(1.5, 0.5 + Math.sin(time * 9) * 0.03, 0.45);
        arm.turn.target.set(0.05, -0.1, -0.3 + Math.sin(time * 9) * 0.42);
      }
      // From one side of the head to the front of it, or back: in an arc below the face, not straight across.
      const { value, target } = arm.at;
      const across = MathUtils.smoothstep(Math.abs(target.x - value.x), 0.2, 0.9) * MathUtils.smoothstep(Math.max(target.y, value.y), 0.05, 0.4);
      target.y -= across * 0.45;
      target.z += across * 0.4;
      target.x += arm.side * across * 0.4;
      this.reach(arm, dt);
    }

    // Lights that follow the sound.
    const level = state === "listening" ? heard : talking;
    for (let i = 0; i < 5; i += 1) {
      const middle = 1 - Math.abs(i - 2) * 0.24;
      const idle = 0.245 + 0.02 * middle + Math.sin(time * 2.1 - i * 0.8) * 0.03 * live;
      const sound = level * middle * (0.7 + 0.45 * Math.sin(time * 13 + i * 2.3));
      this.bars.value[i] = Math.min(1, Math.max(0.04, idle + sound));
    }
    g.on.target = state === "idle" || state === "ended" ? 0.35 : 1;
    this.ground.uTime.value = time * (this.calm ? 0 : 1);
    this.ground.uLevel.value = level;
    this.ground.uOn.value = g.on.step(dt);
    this.earLight.color.set(BLUE).lerp(green, state === "listening" ? 0.35 + heard * 0.65 : 0).multiplyScalar(0.9 + (state === "listening" ? heard : talking) * 1.6);
  }

  /** Puts a hand where the spring has it, and bends the arm to reach. */
  private reach(arm: Arm, dt: number): void {
    const from = scratch.a.copy(arm.limb.start);
    const hand = scratch.b.copy(arm.at.step(dt));
    const turn = arm.turn.step(dt);
    const line = scratch.c.copy(hand).sub(from);
    let far = Math.min(line.length(), (upperArm + lowerArm) * 0.995);
    line.normalize();
    hand.copy(from).addScaledVector(line, far);
    // Never through the head, wherever the head turns meanwhile: the hand slides around it.
    const before = scratch.d.copy(hand);
    if (keepClear(hand, arm.hand.quaternion, arm.side, this.headGroup, head, from, (upperArm + lowerArm) * 0.995)) {
      arm.at.slide(before.sub(hand).negate());
      line.copy(hand).sub(from);
      far = line.length();
      line.divideScalar(far);
    }
    // The elbow hangs down, out and a little back.
    const cos = (upperArm * upperArm + far * far - lowerArm * lowerArm) / (2 * upperArm * far);
    const along = upperArm * Math.min(1, Math.max(-1, cos));
    const out = Math.sqrt(Math.max(0, upperArm * upperArm - along * along));
    const bend = scratch.d.set(arm.side * 0.62, -arm.drop.step(dt), -0.5);
    bend.addScaledVector(line, -bend.dot(line)).normalize();
    const elbow = scratch.e.copy(from).addScaledVector(line, along).addScaledVector(bend, out);
    arm.limb.bend(elbow, hand);
    // The hand continues the forearm, then turns.
    arm.hand.position.copy(hand);
    scratch.c.copy(hand).sub(elbow).normalize();
    scratch.q.setFromUnitVectors(up, scratch.c).slerp(still, 0.55);
    arm.hand.quaternion.copy(scratch.q);
    arm.hand.rotateZ(turn.z).rotateX(turn.x).rotateY(turn.y);
    const fingers = scratch.d.copy(up).applyQuaternion(arm.hand.quaternion);
    const bent = fingers.angleTo(scratch.c);
    if (bent > wristLimit) {
      const axis = scratch.e.copy(fingers).cross(scratch.c).normalize();
      arm.hand.quaternion.premultiply(scratch.q.setFromAxisAngle(axis, bent - wristLimit));
    }
    arm.cuff.position.copy(hand).addScaledVector(scratch.c, -0.035);
    arm.cuff.quaternion.setFromUnitVectors(up, scratch.c);
  }

  // ── Building it ──

  private keep<T extends { dispose(): void }>(item: T): T {
    this.trash.push(item);
    return item;
  }

  private mesh(geometry: BufferGeometry, material: Material, parent: Group): Mesh {
    const mesh = new Mesh(this.keep(geometry), material);
    parent.add(mesh);
    return mesh;
  }

  private lights(): void {
    this.scene.add(new HemisphereLight("#ffffff", "#5c7ec4", 1.05));
    const key = new DirectionalLight("#ffffff", 1.7);
    key.position.set(-3.5, 6, 6.5);
    const cyan = new DirectionalLight("#39cfff", 3.2);
    cyan.position.set(6, 1.5, -4.5);
    const lime = new DirectionalLight("#9be24f", 0.9);
    lime.position.set(-6, -1, -4);
    this.scene.add(key, cyan, lime);
  }

  private *build(): Generator<() => void> {
    const white = inStudio(this.keep(new MeshPhysicalMaterial({ color: WHITE, roughness: 0.3, clearcoat: 0.75, clearcoatRoughness: 0.14 })), 0.72);
    const blue = inStudio(this.keep(new MeshPhysicalMaterial({ color: "#0c9fdb", metalness: 0.42, roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.08 })), 1.1);
    const navy = inStudio(this.keep(new MeshPhysicalMaterial({ color: NAVY, metalness: 0.25, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1 })), 0.8);
    const glass = (kind: string, change: Parameters<typeof inStudio>[3]): MeshPhysicalMaterial => inStudio(this.keep(new MeshPhysicalMaterial({ color: "#050c22", metalness: 0, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.03 })), 0.55, kind, change);

    // Head.
    yield () => this.mesh(blobGeometry(head, 26), white, this.headGroup);
    yield () => {
      this.mesh(patchGeometry(visor, 20, 72), glass("face", drawFace(this.face)), this.headGroup);
      this.mesh(new TubeGeometry(patchOutline(visor), 120, 0.034, 8, true), blue, this.headGroup);
    };
    yield () => {
      const ears = blobGeometry({ size: [0.15, 0.31, 0.31], boxy: 2.5 }, 11);
      const caps = new CylinderGeometry(0.16, 0.19, 0.07, 32);
      const rings = new TorusGeometry(0.17, 0.02, 8, 36);
      for (const side of [-1, 1]) {
        this.mesh(ears, blue, this.headGroup).position.set(side * 1.25, -0.03, 0);
        const cap = this.mesh(caps, navy, this.headGroup);
        cap.rotation.z = Math.PI / 2;
        cap.position.set(side * 1.39, -0.03, 0);
        const ring = this.mesh(rings, this.earLight, this.headGroup);
        ring.rotation.y = Math.PI / 2;
        ring.position.set(side * 1.415, -0.03, 0);
      }
    };

    // The tuft of a genie, held by a ring.
    yield () => {
      const curl = this.gradient([new Color("#0c9fdb"), new Color(BLUE), new Color(GREEN)], 0.1);
      this.mesh(sweptGeometry([new Vector3(0, 0, 0), new Vector3(-0.01, 0.17, -0.01), new Vector3(0.06, 0.34, -0.02), new Vector3(0.22, 0.44, -0.03), new Vector3(0.38, 0.4, -0.02)], (t) => 0.03 + 0.155 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.78)), 0.85) * (1 - t * 0.35), 1, 40, 20), curl, this.tuft);
      const band = this.mesh(new TorusGeometry(0.135, 0.045, 14, 40), white, this.tuft);
      band.rotation.x = Math.PI / 2;
      band.position.y = 0.05;
      this.tuft.position.set(0, 0.93, -0.04);
      this.headGroup.add(this.tuft);
    };

    // Body and tail in one piece.
    // Straight down to the sash, then one swing to the right that rolls up to the left.
    const spine = flowingPath([[0, 0.42, 0], [0, 0.06, 0], [0, -0.3, 0], [0, -0.66, 0], [0.038, -0.922, 0.01], [0.076, -1.104, 0.03], [0.241, -1.858, 0.12], [-0.056, -2.162, 0.17], [-0.379, -2.092, 0.1], [-0.563, -1.854, 0]]);
    const long = new CatmullRomCurve3(spine).getLength();
    // How wide it is at which height. From the head down: the neck opens a little, has its waist, and runs out in
    // one curve into round shoulders; then the chest, and the tail that gets thinner to its tip.
    const tail = [0.55, 0.487, 0.43, 0.38, 0.338, 0.302, 0.27, 0.24, 0.212, 0.184, 0.155, 0.125, 0.093, 0.058];
    const side = flowingPath(
      [
        ...([[0.44, 0.365], [0.38, 0.357], [0.325, 0.325], [0.27, 0.298], [0.215, 0.306], [0.16, 0.352], [0.105, 0.418], [0.045, 0.474], [-0.02, 0.514], [-0.1, 0.546], [-0.19, 0.57], [-0.29, 0.588], [-0.4, 0.599], [-0.52, 0.602], [-0.64, 0.594]] as const).map(([y, wide]): [number, number, number] => [wide, y, 0]),
        ...tail.map((wide, i): [number, number, number] => [wide, 0.42 - ((i + 7) / 20) * long, 0]),
      ],
      6,
    );
    const radius = (t: number): number => {
      const y = 0.42 - t * long;
      const below = side.findIndex((point) => point.y <= y);
      if (below < 1) return side[below === 0 ? 0 : side.length - 1]!.x;
      const [over, under] = [side[below - 1]!, side[below]!];
      return under.x + ((over.x - under.x) * (y - under.y)) / (over.y - under.y);
    };
    const joined = skinUniforms(spine, radius);
    this.swish = new Swish(spine);
    const skin = this.gradient([new Color("#8fa6d4"), new Color(WHITE), new Color(WHITE), new Color("#7fdcf7"), new Color(BLUE), new Color(GREEN)], 0.32, { skin: joined, swish: this.swish });
    yield () => {
      this.mesh(sweptGeometry(spine, radius, 0.92, 190, 64, true), skin, this.body);
    };

    // The neck goes on from there, up into the head.
    yield () => {
      const piece = sweptGeometry([new Vector3(0, 0.78, 0), new Vector3(0, 0.6, 0), new Vector3(0, 0.42, 0)], (down) => radius(((down - 1) * 0.36) / joined.uTrunkLong.value), 0.92, 12, 64);
      // The colour of the body, carried on upwards.
      const along = piece.getAttribute("along") as BufferAttribute;
      along.array.forEach((down, i) => along.setX(i, ((down - 1) * 0.36) / joined.uTrunkLong.value));
      this.mesh(piece, skin, this.body);
    };

    // The sash.
    const soft = inStudio(this.keep(new MeshPhysicalMaterial({ color: WHITE, roughness: 0.3, clearcoat: 0.75, clearcoatRoughness: 0.14 })), 0.74, "satin", (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace("#include <lights_physical_fragment>", satin("1.0"));
    });
    const band = inStudio(this.keep(new MeshPhysicalMaterial({ color: "#0c9fdb", metalness: 0.42, roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.08 })), 1.1, "band", (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace("#include <lights_physical_fragment>", satin("0.8"));
    });
    yield () => {
      const sash = this.mesh(new TorusGeometry(0.527, 0.07, 18, 64), band, this.body);
      sash.rotation.x = Math.PI / 2;
      sash.scale.set(1, 0.93, 1.25);
      sash.position.y = -0.62;
      const buckle = this.mesh(blobGeometry({ size: [0.134, 0.12, 0.055], boxy: 2.1 }, 10), soft, this.body);
      buckle.position.set(0, -0.62, 0.545);
    };

    // The badge with the sound bars.
    yield () => {
      const badge = glass("badge", drawBadge(this.bars));
      const chest: Blob = { size: [0.6, 0.66, 0.54], boxy: 2.1, taper: -0.18 };
      const plate: Patch = { on: chest, width: 0.245, height: 0.176, rise: 0, boxy: 2.7, lift: 0.03 };
      this.mesh(patchGeometry(plate, 16, 56), badge, this.body).position.y = -0.16;
      this.mesh(new TubeGeometry(patchOutline(plate, 48), 80, 0.017, 8, true), blue, this.body).position.y = -0.16;
    };

    // Arms and hands.
    const cuffShape = new TorusGeometry(0.106, 0.062, 14, 36).rotateX(Math.PI / 2);
    let hands: BufferGeometry[] = [];
    yield () => {
      hands = handGeometries();
    };
    for (const side of [-1, 1] as const) {
      const limb = new Limb(side, joined);
      // It is never where the first drawing had it, so it is not to be left out by that place.
      this.mesh(limb.geometry, skin, this.body).frustumCulled = false;
      this.mesh(seamGeometry(side), skin, this.body).frustumCulled = false;
      const cuff = this.mesh(cuffShape, band, this.body);
      const hand = this.mesh(hands[side === 1 ? 1 : 0]!, soft, this.body);
      this.arms.push({ side, limb, cuff, hand, at: new Swing(side === -1 ? rest.left : poses.idle.right, 70, 12), turn: new Swing(side === -1 ? rest.leftTurn : poses.idle.rightTurn, 60, 13), drop: new Glide(poses.idle.leftDrop, 5) });
    }

    this.body.add(this.headGroup);
    this.root.add(this.body);

    // Rings of light on the ground, which spread with the voice.
    const rings = this.keep(
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        uniforms: this.ground,
        vertexShader: "varying vec2 vAt; void main() { vAt = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: /* glsl */ `
          varying vec2 vAt;
          uniform float uTime;
          uniform float uLevel;
          uniform float uOn;
          void main() {
            float r = length(vAt);
            float edge = 1.0 - smoothstep(0.55, 1.0, r);
            float glow = exp(-r * 3.6) * (0.5 + 0.4 * uOn);
            float line = 0.0;
            for (int i = 0; i < 3; i++) {
              float at = 0.34 + float(i) * 0.2;
              line += exp(-pow((r - at) * 62.0, 2.0)) * (0.62 - float(i) * 0.17);
              float run = fract(uTime * 0.28 + float(i) / 3.0);
              line += exp(-pow((r - (0.2 + run * 0.78)) * 34.0, 2.0)) * (1.0 - run) * uLevel * 1.3;
            }
            vec3 tint = mix(vec3(0.1, 0.72, 1.0), vec3(0.56, 0.86, 0.3), smoothstep(-0.7, 0.9, vAt.x));
            float light = (glow + line * (0.55 + 0.45 * uOn)) * edge;
            gl_FragColor = vec4(tint * light, light * 0.9);
          }`,
      }),
    );
    const floor = this.mesh(new PlaneGeometry(4.4, 4.4), rings, this.scene as unknown as Group);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, -2.42, 0);
    floor.renderOrder = -1;
  }

  /** A shiny material that changes colour along a swept shape and glows towards its tip. */
  private gradient(colors: Color[], glow: number, body?: { skin: SkinUniforms; swish: Swish }): MeshPhysicalMaterial {
    const material = this.keep(new MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.12 }));
    // Where along the body each colour is reached.
    const stops = colors.length === 6 ? [-0.03, 0.055, 0.44, 0.62, 0.8, 1] : [0, 0.45, 1];
    return inStudio(material, 0.74, `swept-${colors.length}`, (shader) => {
      shader.uniforms.uTints = { value: colors };
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>\nattribute float along;\nvarying float vAlong;\n${body ? `varying float vArm;\n${swishCode}` : ""}`)
        .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>\n${body ? "if (along > loose) objectNormal = turned(objectNormal);" : ""}`)
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          vAlong = ${body ? "ownAlong;\nvArm = armness" : "along"};
          ${body ? "if (along > loose) transformed = core + swing(along) + turned(transformed - core);" : ""}`,
        );
      if (body) {
        shader.uniforms.uMoved = body.swish.moved;
        sewSkin(shader, body.skin, 0.92);
      }
      const n = colors.length;
      const mixes = stops.slice(1).map((stop, i) => `tint = mix(tint, uTints[${i + 1}], smoothstep(${stops[i]!.toFixed(3)}, ${stop.toFixed(3)}, vAlong));`).join("\n");
      if (body) shader.fragmentShader = shader.fragmentShader.replace("#include <lights_physical_fragment>", satin("1.0 - smoothstep(0.37, 0.46, vAlong)", "mix(mix(0.55, 0.15, vArm), 1.0, smoothstep(0.37, 0.46, vAlong))"));
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>\nvarying float vAlong;\n${body ? "varying float vArm;" : ""}\nuniform vec3 uTints[${n}];`)
        .replace("#include <color_fragment>", `#include <color_fragment>\nvec3 tint = uTints[0];\n${mixes}\ndiffuseColor.rgb *= tint;`)
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\ntotalEmissiveRadiance += tint * ${glow.toFixed(2)} * smoothstep(0.4, 1.0, vAlong);`);
    });
  }
}

/** Gives the browser room for a frame, or for the visitor's finger. */
const pause = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 12));

const green = new Color(GREEN);
const up = new Vector3(0, 1, 0);
const still = new Quaternion();
const scratch = { a: new Vector3(), b: new Vector3(), c: new Vector3(), d: new Vector3(), e: new Vector3(), q: new Quaternion() };
