import { alreadySaid, carryOnCue, greetingCue, gemini, heardNote, isListeningSound, preferenceRule, resumeCue, sayCue, sayInCue, silentNote, bookingInvited, notAskedFor, notOpenedYet, typedInEnglish, typedInItsLanguage } from "../config/gemini";
import { changePreference, conditioningFor, defaultPreference, type SpeakingPreference } from "../config/preference";
import { IDLE_NOTE, type AgentState, type AudioSink, type ClientEvent, type EndReason, type SocketFactory, type Timers, type ToolCall, type WebSocketLike } from "./client";
import { detectLanguage, LANGUAGE_LABELS, looksEnglish } from "./language";
import { base64ToPcm16, pcm16ToBase64 } from "./pcm";
import type { GeminiCarry, SessionGrant, SessionMetrics } from "./types";

/**
 * Client for Google's Gemini Live WebSocket (model gemini-4-live): the second engine of the
 * voice assistant. One model listens, thinks and speaks, so there is no separate speech
 * engine and no second voice to fall back to.
 *
 * It gives the page the same events as the xAI client (client.ts), so the card, the island,
 * the captions and the tools do not know which engine answers. Like that client it has no
 * browser or React dependency: socket, audio output and tool runner are passed in.
 *
 * The protocol as read in Google's documentation and seen from the live service on
 * 15 Dec 2026 (voice-bench/gemini-probe.ts):
 * - every server message is JSON, sent as a binary frame;
 * - the first client message is {setup}; the token already carries the real setup;
 * - microphone audio: {realtimeInput:{audio:{data, mimeType}}}; typed text: {realtimeInput:{text}};
 * - the answer: serverContent.modelTurn.parts[].inlineData (24 kHz PCM) with
 *   serverContent.outputTranscription for the captions, then generationComplete and turnComplete;
 * - the visitor talks over it: serverContent.interrupted, then turnComplete. There is no
 *   message to tell the service how much was heard: it keeps what it had sent;
 * - tools: {toolCall:{functionCalls:[{id,name,args}]}}, answered with
 *   {toolResponse:{functionResponses:[{id,name,response}]}}. The page tools are declared
 *   BLOCKING: the model waits for the result and then gives one answer;
 * - a note that must not be answered: {clientContent:{turns, turnComplete:false}};
 * - a connection with no input from the client for 120 s is closed, so silence is sent
 *   when the microphone is not sending.
 *
 * Languages, accents and connections (17 Dec 2026, voice-bench/gemini-facts.ts):
 * - the model changes language inside the running session; nothing is done here for it;
 * - what the visitor ASKS for is recorded by the model's tool set_speaking_preference, which
 *   is answered here at once and kept for the whole call;
 * - the accent of the voice is tied to the locale the connection was opened with. When the
 *   visitor asked for another accent of English, the conversation is moved to a connection
 *   with that locale between two turns (see moveIfNeeded). The call on the page goes on: the
 *   microphone, the loudspeaker, the captions and the tools are not touched, and what is said
 *   meanwhile is kept and sent on;
 * - Google keeps the conversation under a handle for two hours. A dropped connection is picked
 *   up from it; only without one is the conversation told again in words.
 */

export interface GeminiClientOptions {
  /** Gets a fresh token. On every connection after the first, `sessionId` keeps the call id and `carry` takes the conversation over. */
  fetchGrant(sessionId: string | null, carry?: GeminiCarry): Promise<SessionGrant>;
  /** A note about the page the visitor is on now, when it is not the one the call started on. Told to a new connection. */
  whereNow?(): string | null;
  createSocket: SocketFactory;
  sink: AudioSink;
  /** Runs one tool and returns the JSON string to hand back to the model. */
  executeTool(call: ToolCall): Promise<string>;
  onEvent(event: ClientEvent): void;
  /** When the visitor's microphone last carried a voice, on the clock of `now`; answers are timed from it. */
  lastVoiceAt?: () => number | null;
  now?: () => number;
  timers?: Timers;
  random?: () => number;
  backoff?: { baseMs: number; maxMs: number; maxAttempts: number };
  playbackWaitTimeoutMs?: number;
}

interface ModelTurn {
  id: string;
  text: string;
  queuedMs: number;
  cut: boolean;
  timedAudio: boolean;
  timedText: boolean;
  /** Most sound that was waiting to be played during this reply. */
  bufferedMs: number;
  /** The words this reply was asked to say exactly (the greeting), if any. */
  script?: string;
}

/** Letters and digits only: what is left of a caption when its spacing and punctuation are ignored. */
const lettersOf = (text: string): string => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

/**
 * The service's caption of a line it was asked to say word for word sometimes stops before
 * the last words or loses spaces ("What" for "What do you look after…", 18 Dec 2026) while
 * the sound is complete. Such a caption is shown as the line itself; one that says something
 * else is left as the service wrote it.
 */
export function captionOf(heard: string, script: string | undefined): string {
  if (!script) return heard;
  const said = lettersOf(heard);
  return said.length >= 12 && lettersOf(script).startsWith(said) ? script : heard;
}

const OPEN = 1;
/** Ten seconds of the 40 ms pieces this engine is sent. */
const MAX_BUFFERED_CHUNKS = 250;
const WRAP_UP_LEAD_MS = 12_000;
const FAREWELL_TIMEOUT_MS = 20_000;
/** A cue or a question that the model chose not to answer must not leave the card on "Thinking". */
const NO_ANSWER_MS = 10_000;
/** Silence is sent when nothing else has been for this long (the service closes after 120 s without input). */
const KEEPALIVE_AFTER_MS = 5_000;
const KEEPALIVE_SAMPLES = 2400;
const HISTORY_LINES = 40;
/** After a listening sound stopped a reply, this long is left for the service to answer by itself. */
const CARRY_ON_AFTER_MS = 600;
/** A call is moved to another accent only after this much quiet from the visitor. */
const QUIET_BEFORE_MOVE_MS = 700;
/** This much said before a page tool ran is an answer, not a "जी, देखिए". */
const ANSWERED_CHARS = 60;
/** A goodbye that has not begun this long after end_call is not coming. */
const GOODBYE_GRACE_MS = 2500;
/** A move that failed is tried again after a later reply, this many times in all. */
const MOVE_ATTEMPTS = 2;

/** Marathi and Hindi share a script; these everyday words are Marathi only. */
const MARATHI_WORDS = /(^|[\s,.])(आहे|आहेत|आणि|तुम्ही|तुमच्या|तुम्हाला|तुमचा|नक्कीच|आम्ही|काय|करतो)(?=[\s,.?!]|$)/;

/** Languages whose script tells them apart in a transcript, with the ids detectLanguage gives them. */
const SCRIPT_IDS: Record<string, string[]> = {
  Hindi: ["hi", "hinglish"], Hinglish: ["hi", "hinglish"], English: ["en"], Marathi: ["mr"], Odia: ["or"], Bengali: ["bn"], Gujarati: ["gu"],
  Punjabi: ["pa"], Tamil: ["ta"], Telugu: ["te"], Kannada: ["kn"], Malayalam: ["ml"],
};

const defaultTimers: Timers = {
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

/** The part of a reply that was heard when it was cut after `share` of its sound, ended at a word. */
export function heardPart(text: string, share: number): string {
  const whole = text.trim();
  if (share >= 0.98) return whole;
  const upTo = Math.floor(whole.length * Math.max(0, share));
  const cut = whole.slice(0, upTo);
  const lastSpace = cut.lastIndexOf(" ");
  const words = (lastSpace > 0 ? cut.slice(0, lastSpace) : upTo >= whole.length ? cut : "").trim();
  return words ? `${words} …` : "";
}

export class GeminiClient {
  private readonly now: () => number;
  private readonly timers: Timers;
  private readonly random: () => number;
  private readonly backoff: { baseMs: number; maxMs: number; maxAttempts: number };
  private readonly playbackWaitTimeoutMs: number;
  private readonly options: GeminiClientOptions;

  private grant: SessionGrant | null = null;
  private ws: WebSocketLike | null = null;
  private state: AgentState = "idle";
  private configured = false;
  private greeted = false;
  private closed = false;
  private reconnectAttempts = 0;
  private connectStartedAt = 0;

  private micBuffer: Int16Array[] = [];
  private lastInputAt = 0;

  private turn: ModelTurn | null = null;
  private turnSeq = 0;
  /** The rest of a reply that was cut here (typed text, a closing line) is not played. */
  private dropTurn = false;
  /** A line the next reply was asked to say word for word. */
  private nextScript: string | null = null;
  /** The reply that ended on a question before its page tool ran, and whether more came after it. */
  private handedOver: ModelTurn | null = null;
  private unheard = false;
  private userItem: string | null = null;
  private userText = "";
  private userSeq = 0;
  private textTurn = 0;
  private voiceSinceTurn = false;
  /** When a typed message was sent, until its answer starts. */
  private typedAt: number | null = null;
  private runningTools = 0;
  /** The calendar was held back at the last attempt because nobody had asked for it. */
  private bookingHeld = false;
  private cancelledCalls = new Set<string>();
  private history: string[] = [];
  /** Lines ever added to the history, and how many of them Google's latest handle covers. */
  private remembered = 0;
  private handle: string | null = null;
  private handleCovers = 0;
  /** Whether the connection being opened was opened from a handle. */
  private resuming = false;

  private preference: SpeakingPreference = { ...defaultPreference };
  private locale: string = gemini.languageCode;
  private moving = false;
  private moveFailures = 0;
  private movedAt: number | null = null;
  /** Counts everything that happens in the conversation: a move is called off when it changes. */
  private activity = 0;
  /** A language was asked for: the next whole reply is checked against it. */
  private languageCheck: string | null = null;
  /** What was typed or noted while the line was being moved. */
  private held: (() => void)[] = [];

  /** The last reply whose sound may still be playing after the service has finished it. */
  private playingOut: ModelTurn | null = null;
  /** What the visitor has said since they last started to speak; userText may hold more, when a reply in between was cut. */
  private lastWords = "";
  /** A reply the visitor's voice has just stopped, and how much of it was heard. */
  private stopped: { heard: string; share: number } | null = null;
  private carryOnTimer: unknown = null;
  /** The assistant has said goodbye: the call ends when that has been heard. */
  private endAsked = false;
  private goodbyeTimer: unknown = null;

  private idleCheckins = 0;
  private idleEndEnabled = true;
  private currentLanguage: string | null = null;
  private closingReason: EndReason | null = null;
  private farewellAsked = false;

  private idleTimer: unknown = null;
  private wrapUpTimer: unknown = null;
  private hardStopTimer: unknown = null;
  private reconnectTimer: unknown = null;
  private farewellTimer: unknown = null;
  private noAnswerTimer: unknown = null;
  private keepaliveTimer: unknown = null;

  private metrics: SessionMetrics;

  constructor(options: GeminiClientOptions) {
    this.options = options;
    this.now = options.now ?? Date.now;
    this.timers = options.timers ?? defaultTimers;
    this.random = options.random ?? Math.random;
    this.backoff = options.backoff ?? { baseMs: 500, maxMs: 8000, maxAttempts: 4 };
    this.playbackWaitTimeoutMs = options.playbackWaitTimeoutMs ?? 30_000;
    this.metrics = this.freshMetrics();
  }

  /* ───────────────────────── public API (the same as RealtimeClient's) ───────────────────────── */

  get sessionId(): string | null {
    return this.grant?.session_id ?? null;
  }

  /** How the visitor wants to be spoken to, as recorded so far in this call. */
  get speakingPreference(): SpeakingPreference {
    return { ...this.preference };
  }

  /** Model, voice and locale of the connection in use. */
  get setup(): { model: string; voice: string; locale: string } | null {
    return this.grant ? { model: this.grant.gemini?.model ?? gemini.model, voice: this.grant.voice, locale: this.locale } : null;
  }

  /** The last lines of the conversation, for testing at the visitor's own browser. */
  transcript(): string[] {
    return [...this.history];
  }

  get currentState(): AgentState {
    return this.state;
  }

  async start(): Promise<void> {
    if (this.grant || this.closed) return;
    this.metrics = this.freshMetrics();
    this.setState("connecting");
    this.connectStartedAt = this.now();
    try {
      await this.connect();
    } catch (error) {
      this.emitError(error instanceof Error ? error.message : String(error), "connect_failed", false);
      this.finish("error");
    }
  }

  /** One chunk of 24 kHz mono PCM16 from the microphone. */
  sendAudio(pcm: Int16Array): void {
    if (this.closed) return;
    if (!this.ready()) {
      this.micBuffer.push(pcm);
      if (this.micBuffer.length > MAX_BUFFERED_CHUNKS) this.micBuffer.shift();
      return;
    }
    this.sendAudioNow(pcm);
  }

  /** Typed input, and what the suggestion chips use. */
  sendText(text: string): string | null {
    const trimmed = text.trim();
    if (!trimmed || this.closed) return null;
    if (!this.ready()) {
      // The line is being moved or picked up again: it is sent as soon as it is back.
      if (this.greeted) this.held.push(() => void this.sendText(trimmed));
      return null;
    }
    this.activity += 1;
    this.endAsked = false;
    this.stopped = null;
    this.idleCheckins = 0;
    this.cutLocally();
    this.finishUserTurn();
    this.textTurn += 1;
    const itemId = `text_${this.textTurn}`;
    this.sendInput({ text: this.typedForModel(trimmed) });
    this.typedAt = this.now();
    this.remember("Visitor", trimmed);
    this.options.onEvent({ type: "user_transcript", itemId, text: trimmed, final: true });
    this.setState("thinking");
    return itemId;
  }

  /**
   * A typed English sentence says that it is English; a language that was asked for stays.
   * First only after a reply in another language; since 19 Dec 2026 always, after the first
   * English question of a call was answered in Hindi (1 browser test of 2 on the digital
   * marketing page). English by its words, not only by its letters: a French or Spanish
   * sentence carried the note too and was answered in English (21 Dec 2026).
   */
  private typedForModel(text: string): string {
    const words = text.match(/[A-Za-z']+/g) ?? [];
    if (this.preference.explicitLanguagePreference || words.length < 4) return text;
    if (looksEnglish(text)) return `${text}\n${typedInEnglish}`;
    // Latin letters, not English and not Hinglish: after a French reply a Spanish question was answered in French.
    return detectLanguage(text).id === "en" ? `${text}\n${typedInItsLanguage}` : text;
  }

  /** A silent note for the model, for example which page the visitor opened. Nothing is spoken. */
  note(text: string): void {
    if (!text || this.closed) return;
    if (!this.ready()) {
      if (this.greeted) this.held.push(() => this.note(text));
      return;
    }
    this.sendSilently(silentNote(text));
  }

  setIdleEnd(enabled: boolean): void {
    this.idleEndEnabled = enabled;
  }

  noteLanguage(languageId: string): void {
    this.currentLanguage = languageId;
    if (!this.metrics.languages.includes(languageId)) this.metrics.languages.push(languageId);
  }

  stop(reason: EndReason = "user"): void {
    this.finish(reason);
  }

  /* ───────────────────────── connection ───────────────────────── */

  private freshMetrics(): SessionMetrics {
    return {
      started_at: this.now(),
      ended_at: null,
      connect_ms: null,
      first_audio_ms: null,
      time_to_first_audio_ms: [],
      first_text_ms: [],
      recognition_ms: [],
      idle_checkins: 0,
      interruptions: 0,
      reconnects: 0,
      tools: [],
      languages: [],
      turn_tokens: 0,
      gemini: {
        tokens_total: 0,
        languages_asked: 0,
        languages_answered: 0,
        transitions: 0,
        transitions_failed: 0,
        transition_ms: [],
        resumed: 0,
        retold: 0,
        buffered_ms: [],
        playback_errors: 0,
        carried_on: 0,
      },
    };
  }

  private isOpen(): boolean {
    return this.ws !== null && this.ws.readyState === OPEN;
  }

  /** Open and past the setup: only then does the service accept input. */
  private ready(): boolean {
    return this.isOpen() && this.configured;
  }

  private carry(locale = this.locale): GeminiCarry {
    return { handle: this.handle, locale, preference: this.speakingPreference };
  }

  private async connect(): Promise<void> {
    const carry = this.grant ? this.carry() : undefined;
    const grant = await this.options.fetchGrant(this.grant?.session_id ?? null, carry);
    if (this.closed) return;
    if (!this.grant) {
      this.metrics.languages = [grant.language];
      if (grant.gemini) this.preference = { ...grant.gemini.preference };
    }
    this.openLine(grant, Boolean(carry?.handle));
  }

  private openLine(grant: SessionGrant, resuming: boolean): void {
    this.grant = grant;
    this.locale = grant.gemini?.locale ?? this.locale;
    this.resuming = resuming;
    // This engine speaks itself: its audio is played as it arrives.
    this.options.sink.useSpeech?.(null);

    const ws = this.options.createSocket(`${grant.ws_url}?access_token=${encodeURIComponent(grant.token)}`, []);
    ws.binaryType = "arraybuffer";
    this.ws = ws;
    this.configured = false;

    ws.onopen = () => {
      if (this.ws !== ws) return;
      // The token carries the instructions, the tools and the voice; this names the model only.
      ws.send(JSON.stringify({ setup: { model: `models/${grant.gemini?.model ?? gemini.model}` } }));
    };
    ws.onmessage = (event) => {
      if (this.ws !== ws) return;
      this.handleMessage(event.data);
    };
    ws.onerror = () => {
      /* the close handler decides what to do */
    };
    ws.onclose = (event) => {
      if (this.ws !== ws) return;
      this.ws = null;
      this.stopKeepalive();
      if (this.closed) return;
      const reason = String(event.reason ?? "");
      if (/quota|billing|rate limit/i.test(reason)) {
        // Google's limit for this key (on its free tier, tokens per minute). Trying again at once would be refused too.
        this.emitError("The voice service's usage limit for this minute was reached. Please try again in a minute.", "quota", false);
        this.finish("error");
        return;
      }
      // Refused before it began: the handle is no good, so the conversation is told in words next time.
      if (this.resuming && !this.configured) this.handle = null;
      this.scheduleReconnect();
    };
  }

  private onSetupComplete(): void {
    if (this.configured) return;
    this.configured = true;
    this.reconnectAttempts = 0;
    if (this.metrics.connect_ms === null) this.metrics.connect_ms = this.now() - this.connectStartedAt;
    this.startSessionClock();
    this.startKeepalive();

    if (!this.greeted && this.grant) {
      this.greeted = true;
      // A Live model waits for input before it speaks: the greeting is asked for.
      this.nextScript = this.grant.greeting;
      this.sendInput({ text: greetingCue(this.grant.greeting) });
      this.flushMicBuffer();
      this.setState("thinking");
      return;
    }
    if (this.resuming) {
      this.metrics.gemini!.resumed += 1;
      // Google remembers up to the handle; anything said after it is added.
      const missed = this.remembered - this.handleCovers;
      if (missed > 0) this.sendSilently(silentNote(`The line dropped for a moment. Since then was also said:\n${this.history.slice(-missed).join("\n")}`));
    } else if (this.history.length > 0) {
      // A connection without a handle remembers nothing: it is told what was said.
      this.metrics.gemini!.retold += 1;
      this.sendSilently(resumeCue(this.history.join("\n")));
    }
    if (this.movedAt !== null) {
      this.metrics.gemini!.transition_ms.push(this.now() - this.movedAt);
      this.movedAt = null;
    }
    const where = this.options.whereNow?.();
    if (where) this.sendSilently(silentNote(where));
    this.flushMicBuffer();
    this.setState("listening");
    this.armIdle();
    const held = this.held;
    this.held = [];
    for (const act of held) act();
  }

  /**
   * Moves the conversation to a connection whose voice is conditioned for the accent the
   * visitor asked for. The service refuses a second connection to a conversation that is
   * still connected, so the old one is closed first: everything slow (the new token) is done
   * before that, and it happens only while nobody is speaking. Measured: away for 1.1 to
   * 2.2 s. What the visitor says in that time is kept and sent on.
   */
  private async moveIfNeeded(): Promise<void> {
    const grant = this.grant;
    if (!grant?.gemini || grant.gemini.native || this.moving || this.moveFailures >= MOVE_ATTEMPTS || !this.handle) return;
    const target = conditioningFor(this.preference, this.locale);
    if (target === this.locale || !this.quiet()) return;
    this.moving = true;
    const before = this.activity;
    try {
      const next = await this.options.fetchGrant(grant.session_id, this.carry(target));
      // Somebody spoke meanwhile, or the line dropped: not now, the next reply's end is another chance.
      if (this.closed || before !== this.activity || !this.quiet()) return;
      const old = this.ws;
      this.ws = null;
      this.stopKeepalive();
      if (old) {
        old.onclose = null;
        old.close(1000, "accent");
      }
      this.metrics.gemini!.transitions += 1;
      this.movedAt = this.now();
      this.openLine(next, true);
    } catch {
      // The call simply goes on with the accent it has; the instructions still ask for the new one.
      this.moveFailures += 1;
      this.metrics.gemini!.transitions_failed += 1;
    } finally {
      this.moving = false;
    }
  }

  /** Nothing is being said, done or ended. */
  private quiet(): boolean {
    const last = this.options.lastVoiceAt?.() ?? null;
    return (
      this.ready() && this.state === "listening" && this.turn === null && this.runningTools === 0 && !this.voiceSinceTurn && !this.closingReason && !this.endAsked &&
      !this.options.sink.isPlaying() && (last === null || this.now() - last >= QUIET_BEFORE_MOVE_MS)
    );
  }

  private scheduleReconnect(): void {
    if (this.closed || this.reconnectTimer !== null) return;
    this.options.sink.stop();
    this.turn = null;
    this.playingOut = null;
    this.stopped = null;
    this.clearCarryOn();
    this.dropTurn = false;
    this.voiceSinceTurn = false;
    this.runningTools = 0;
    this.movedAt = null;
    this.reconnectAttempts += 1;
    if (this.reconnectAttempts > this.backoff.maxAttempts) {
      this.emitError("Connection lost and could not be restored.", "connection_lost", false);
      this.finish("connection_lost");
      return;
    }
    this.setState("reconnecting");
    const ceiling = Math.min(this.backoff.maxMs, this.backoff.baseMs * 2 ** (this.reconnectAttempts - 1));
    const delay = Math.round(ceiling * (0.5 + this.random() * 0.5));
    this.reconnectTimer = this.timers.setTimeout(() => {
      this.reconnectTimer = null;
      if (this.closed) return;
      this.metrics.reconnects += 1;
      this.connect().catch(() => this.scheduleReconnect());
    }, delay);
  }

  private startSessionClock(): void {
    if (!this.grant || this.wrapUpTimer !== null) return;
    const totalMs = this.grant.max_session_seconds * 1000;
    const elapsed = this.now() - this.metrics.started_at;
    this.wrapUpTimer = this.timers.setTimeout(() => this.endGracefully("time_limit", this.closing("wrap_up")), Math.max(0, totalMs - WRAP_UP_LEAD_MS - elapsed));
    this.hardStopTimer = this.timers.setTimeout(() => this.finish("time_limit"), Math.max(0, totalMs + 5_000 - elapsed));
  }

  private closing(kind: "wrap_up" | "idle_goodbye"): string {
    const spoken = this.currentLanguage;
    return (spoken ? this.grant?.profiles[spoken]?.[kind] : undefined) ?? this.grant?.[kind] ?? "";
  }

  /** The closing lines are written in English, Hindi and Hinglish; to a visitor speaking another language they are said in it. */
  private closingCue(line: string): string {
    const asked = this.preference.explicitLanguagePreference ? this.preference.activeLanguage : null;
    const language = asked && !["Hindi", "Hinglish", "English", "Other"].includes(asked) ? asked : this.currentLanguage && !this.grant?.profiles[this.currentLanguage] ? LANGUAGE_LABELS[this.currentLanguage] : null;
    return language ? sayInCue(line, language) : sayCue(line);
  }

  /** Says a closing line, then ends the call once it has been heard. */
  private endGracefully(reason: EndReason, farewell: string): void {
    if (this.closed || this.closingReason) return;
    if (!this.ready() || !farewell) {
      this.finish(reason);
      return;
    }
    this.closingReason = reason;
    this.cutLocally();
    this.farewellAsked = true;
    this.sendInput({ text: this.closingCue(farewell) });
    this.farewellTimer = this.timers.setTimeout(() => this.finish(reason), FAREWELL_TIMEOUT_MS);
  }

  private finish(reason: EndReason): void {
    if (this.closed) return;
    this.closed = true;
    for (const timer of [this.idleTimer, this.wrapUpTimer, this.hardStopTimer, this.reconnectTimer, this.farewellTimer, this.noAnswerTimer, this.keepaliveTimer, this.carryOnTimer, this.goodbyeTimer]) {
      if (timer !== null) this.timers.clearTimeout(timer);
    }
    this.options.sink.stop();
    const ws = this.ws;
    this.ws = null;
    if (ws) {
      ws.onclose = null;
      try {
        ws.close(1000, reason);
      } catch {
        /* already closed */
      }
    }
    this.metrics.ended_at = this.now();
    this.state = "ended";
    this.options.onEvent({ type: "state", state: "ended" });
    this.options.onEvent({ type: "ended", reason, metrics: this.metrics });
  }

  /* ───────────────────────── sending ───────────────────────── */

  private send(message: Record<string, unknown>): void {
    if (this.isOpen()) this.ws?.send(JSON.stringify(message));
  }

  /** Taken in by the model without a reply. */
  private sendSilently(text: string): void {
    this.send({ clientContent: { turns: [{ role: "user", parts: [{ text }] }], turnComplete: false } });
  }

  private sendInput(input: Record<string, unknown>): void {
    this.lastInputAt = this.now();
    this.send({ realtimeInput: input });
  }

  private sendAudioNow(pcm: Int16Array): void {
    this.sendInput({ audio: { data: pcm16ToBase64(pcm), mimeType: gemini.inputMime } });
  }

  private flushMicBuffer(): void {
    const buffered = this.micBuffer;
    this.micBuffer = [];
    for (const chunk of buffered) this.sendAudioNow(chunk);
  }

  private startKeepalive(): void {
    this.stopKeepalive();
    const tick = (): void => {
      this.keepaliveTimer = null;
      if (this.closed || !this.ready()) return;
      // Muted, still ringing, or a typed conversation: the service must keep hearing from us.
      if (this.now() - this.lastInputAt >= KEEPALIVE_AFTER_MS) this.sendAudioNow(new Int16Array(KEEPALIVE_SAMPLES));
      this.keepaliveTimer = this.timers.setTimeout(tick, KEEPALIVE_AFTER_MS);
    };
    this.keepaliveTimer = this.timers.setTimeout(tick, KEEPALIVE_AFTER_MS);
  }

  private stopKeepalive(): void {
    if (this.keepaliveTimer !== null) this.timers.clearTimeout(this.keepaliveTimer);
    this.keepaliveTimer = null;
  }

  /* ───────────────────────── receiving ───────────────────────── */

  private handleMessage(data: unknown): void {
    let text: string;
    if (typeof data === "string") text = data;
    else if (data instanceof ArrayBuffer) text = new TextDecoder().decode(new Uint8Array(data));
    else if (ArrayBuffer.isView(data)) text = new TextDecoder().decode(new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
    else return;
    let message: Record<string, unknown>;
    try {
      message = JSON.parse(text) as Record<string, unknown>;
    } catch {
      return;
    }
    try {
      this.handleServer(message);
    } catch (error) {
      this.emitError(error instanceof Error ? error.message : String(error), "client_error", true);
    }
  }

  private handleServer(message: Record<string, unknown>): void {
    if (message.setupComplete) this.onSetupComplete();

    const usage = message.usageMetadata as { totalTokenCount?: number } | undefined;
    if (usage?.totalTokenCount) this.metrics.gemini!.tokens_total += usage.totalTokenCount;
    if (usage?.totalTokenCount) this.metrics.turn_tokens = Math.max(this.metrics.turn_tokens ?? 0, usage.totalTokenCount);

    const resumption = message.sessionResumptionUpdate as { newHandle?: string; resumable?: boolean } | undefined;
    if (resumption?.resumable && resumption.newHandle) {
      this.handle = resumption.newHandle;
      this.handleCovers = this.remembered;
      void this.moveIfNeeded();
    }

    const activity = message.voiceActivity as { type?: string } | undefined;
    if (activity?.type) this.onVoiceActivity(activity.type);

    const cancelled = message.toolCallCancellation as { ids?: string[] } | undefined;
    for (const id of cancelled?.ids ?? []) this.cancelledCalls.add(id);

    const toolCall = message.toolCall as { functionCalls?: { id?: string; name?: string; args?: unknown }[] } | undefined;
    if (toolCall?.functionCalls?.length) void this.runTools(toolCall.functionCalls);

    const content = message.serverContent as
      | {
          modelTurn?: { parts?: { inlineData?: { data?: string }; thought?: boolean }[] };
          outputTranscription?: { text?: string };
          inputTranscription?: { text?: string };
          interrupted?: boolean;
          turnComplete?: boolean;
        }
      | undefined;
    if (!content) return;

    if (content.inputTranscription?.text) this.onHeard(content.inputTranscription.text);

    const audio = (content.modelTurn?.parts ?? []).filter((part) => part.inlineData?.data && !part.thought);
    const words = content.outputTranscription?.text ?? "";
    if ((audio.length > 0 || words) && this.dropTurn && this.handedOver) this.unheard = true;
    if ((audio.length > 0 || words) && !this.dropTurn) {
      const turn = this.openTurn();
      for (const part of audio) this.onAudio(turn, base64ToPcm16(part.inlineData!.data!));
      if (words) this.onWords(turn, words);
    }

    if (content.interrupted) this.onInterrupted();
    if (content.turnComplete) this.onTurnComplete();
  }

  /** The service's own detection of the visitor's voice. */
  private onVoiceActivity(type: string): void {
    if (type === "ACTIVITY_START") {
      this.activity += 1;
      this.voiceSinceTurn = true;
      this.lastWords = "";
      // The visitor has more to say after all.
      this.endAsked = false;
      this.idleCheckins = 0;
      this.clearIdle();
      this.clearCarryOn();
    } else if (type === "ACTIVITY_END") {
      this.options.onEvent({ type: "turn_ended" });
      this.considerCarryingOn();
      if (this.state === "listening" && !this.options.sink.isPlaying()) this.setState("thinking");
    }
  }

  private onHeard(text: string): void {
    if (!this.userItem) {
      this.userSeq += 1;
      this.userItem = `heard_${this.userSeq}`;
      this.userText = "";
    }
    this.activity += 1;
    this.voiceSinceTurn = true;
    this.idleCheckins = 0;
    // Two stretches of speech without an answer in between are two sentences, not one word.
    if (this.userText && !this.lastWords && !/\s$/.test(this.userText) && !/^\s/.test(text)) this.userText += " ";
    this.userText += text;
    this.lastWords += text;
    this.options.onEvent({ type: "user_transcript", itemId: this.userItem, text: this.userText.trim(), final: false });
    this.considerCarryingOn();
  }

  /**
   * The service stops a reply at any voice, also at a mere "हम्म" that means "go on", and
   * then often says nothing (17 Dec 2026: 9 s of silence). When that is all the visitor said,
   * the assistant is asked to go on from where it was stopped.
   */
  private considerCarryingOn(): void {
    const stopped = this.stopped;
    this.clearCarryOn();
    if (!stopped || stopped.share > 0.9 || !isListeningSound(this.lastWords)) return;
    this.carryOnTimer = this.timers.setTimeout(() => {
      this.carryOnTimer = null;
      // Something else was said, or the model has gone on by itself.
      if (this.closed || !this.ready() || this.turn !== null || this.stopped !== stopped || !isListeningSound(this.lastWords)) return;
      this.stopped = null;
      this.finishUserTurn();
      this.metrics.gemini!.carried_on += 1;
      this.sendInput({ text: carryOnCue(stopped.heard) });
      this.setState("thinking");
    }, CARRY_ON_AFTER_MS);
  }

  private clearGoodbye(): void {
    if (this.goodbyeTimer !== null) this.timers.clearTimeout(this.goodbyeTimer);
    this.goodbyeTimer = null;
  }

  private clearCarryOn(): void {
    if (this.carryOnTimer !== null) this.timers.clearTimeout(this.carryOnTimer);
    this.carryOnTimer = null;
  }

  private finishUserTurn(): void {
    const item = this.userItem;
    const text = this.userText.trim();
    this.userItem = null;
    this.userText = "";
    if (!item || !text) return;
    this.remember("Visitor", text);
    this.options.onEvent({ type: "user_transcript", itemId: item, text, final: true });
  }

  private openTurn(): ModelTurn {
    if (this.turn) return this.turn;
    this.turnSeq += 1;
    this.turn = { id: `reply_${this.turnSeq}`, text: "", queuedMs: 0, cut: false, timedAudio: false, timedText: false, bufferedMs: 0, script: this.nextScript ?? undefined };
    this.nextScript = null;
    this.activity += 1;
    this.playingOut = null;
    this.stopped = null;
    this.clearCarryOn();
    this.clearNoAnswer();
    return this.turn;
  }

  /** From when the answer is timed: a typed message's send, or the visitor's last sound. */
  private answerStart(): number | null {
    if (this.typedAt !== null) return this.typedAt;
    if (!this.voiceSinceTurn) return null;
    const last = this.options.lastVoiceAt?.() ?? null;
    return last !== null && this.now() - last < 15_000 ? last : null;
  }

  private onAudio(turn: ModelTurn, pcm: Int16Array): void {
    // Google: a reply can begin with a few empty samples. Played or timed, they would only mislead.
    if (pcm.length === 0 || (!turn.timedAudio && pcm.length <= 2 && pcm.every((sample) => sample === 0))) return;
    if (this.metrics.first_audio_ms === null) this.metrics.first_audio_ms = this.now() - this.connectStartedAt;
    if (!turn.timedAudio) {
      turn.timedAudio = true;
      const from = this.answerStart();
      if (from !== null) this.metrics.time_to_first_audio_ms.push(Math.max(0, this.now() - from));
    }
    turn.queuedMs += (pcm.length / gemini.outputRate) * 1000;
    try {
      this.options.sink.enqueue(pcm, turn.id);
    } catch {
      this.metrics.gemini!.playback_errors += 1;
      return;
    }
    turn.bufferedMs = Math.max(turn.bufferedMs, this.options.sink.bufferedMs?.() ?? 0);
    this.setState("speaking");
  }

  private onWords(turn: ModelTurn, words: string): void {
    if (!turn.timedText) {
      turn.timedText = true;
      const from = this.answerStart();
      if (from !== null) this.metrics.first_text_ms.push(Math.max(0, this.now() - from));
    }
    turn.text += words;
    this.options.onEvent({ type: "assistant_transcript", itemId: turn.id, text: turn.text, final: false });
  }

  /**
   * Stops the reply that is playing and shows the part of it that was heard. The service
   * keeps no record of how far the sound got, so the share of the sound that was played
   * is applied to the words. The service may have finished the reply already while its sound
   * was still playing here.
   */
  private cutPlayback(): boolean {
    const wasPlaying = this.options.sink.isPlaying();
    const stopped = this.options.sink.stop();
    const turn = this.turn ?? this.playingOut;
    const finished = this.turn === null;
    this.playingOut = null;
    if (!wasPlaying) return false;
    const cut = stopped.items ?? (stopped.itemId ? [{ itemId: stopped.itemId, playedMs: stopped.playedMs }] : []);
    const mine = turn ? cut.find((item) => item.itemId === turn.id) : undefined;
    if (turn && mine && !turn.cut) {
      turn.cut = true;
      const share = turn.queuedMs > 0 ? mine.playedMs / turn.queuedMs : 0;
      const heard = heardPart(turn.text, share);
      // A finished reply is in the history as a whole: it is replaced by what was heard.
      if (finished) this.forget(`You: ${turn.text.trim()}`);
      turn.text = heard;
      if (heard) this.remember("You", heard);
      this.stopped = { heard, share };
      // The service keeps every word it had sent; it is told which of them were heard.
      if (share < 0.98 && this.ready()) this.sendSilently(heardNote(heard));
      this.options.onEvent({ type: "assistant_transcript", itemId: turn.id, text: heard, final: true, cut: true });
    }
    this.metrics.interruptions += 1;
    this.options.onEvent({ type: "interrupted" });
    return true;
  }

  /** Cut from this side (typed text, a closing line): the rest of that reply is not played when it arrives. */
  private cutLocally(): void {
    this.cutPlayback();
    if (this.turn) {
      this.turn.cut = true;
      this.dropTurn = true;
    }
  }

  private onInterrupted(): void {
    if (this.turn?.cut) return;
    this.cutPlayback();
    if (this.turn) {
      this.turn.cut = true;
      // Whatever of the old reply is still on its way is not played.
      this.dropTurn = true;
    }
  }

  private onTurnComplete(): void {
    // The service counts what it sent after the question as said: it is told what was heard.
    if (this.handedOver && this.unheard && this.handedOver === this.turn && this.ready()) this.sendSilently(heardNote(this.handedOver.text.trim().slice(-300)));
    this.handedOver = null;
    this.unheard = false;
    this.dropTurn = false;
    this.typedAt = null;
    const turn = this.turn;
    this.turn = null;
    // A turn that ends because the visitor spoke over it is not an answer to what they are saying.
    if (!turn?.cut) {
      this.voiceSinceTurn = false;
      this.finishUserTurn();
    }
    if (turn) this.metrics.gemini!.buffered_ms.push(turn.bufferedMs);
    if (turn && !turn.cut) this.playingOut = turn;
    if (turn && !turn.cut) turn.text = captionOf(turn.text, turn.script);
    if (turn) this.checkLanguage(turn.text);
    if (turn && !turn.cut && turn.text.trim()) {
      this.remember("You", turn.text.trim());
      this.options.onEvent({ type: "assistant_transcript", itemId: turn.id, text: turn.text, final: true });
    }
    const farewell = this.farewellAsked && Boolean(turn) && !turn?.cut;
    void this.waitForPlayback().then(() => {
      if (this.closed) return;
      if (farewell && this.closingReason) {
        this.finish(this.closingReason);
        return;
      }
      if (this.playingOut === turn) this.playingOut = null;
      // The goodbye has been heard to its end and the visitor added nothing.
      if (this.endAsked && this.turn === null && this.runningTools === 0) {
        this.finish("user");
        return;
      }
      // Nothing more is coming unless a tool is still running or the next reply has begun.
      if (this.turn === null && this.runningTools === 0 && this.state !== "reconnecting") {
        this.setState("listening");
        void this.moveIfNeeded();
      }
    });
  }

  /** Was the reply in the language that was asked for? Only for languages a transcript can tell apart. */
  private checkLanguage(text: string): void {
    const wanted = this.languageCheck;
    if (!wanted || text.trim().length < 12) return;
    this.languageCheck = null;
    const id = MARATHI_WORDS.test(text) ? "mr" : detectLanguage(text).id;
    if (SCRIPT_IDS[wanted]?.includes(id)) this.metrics.gemini!.languages_answered += 1;
  }

  /** The two tools that concern the call itself, not the page. No state is shown for them. */
  private runOwnTool(name: string, args: Record<string, unknown>): Record<string, unknown> | null {
    if (name === "set_speaking_preference") {
      const before = this.preference;
      this.preference = changePreference(before, args);
      this.moveFailures = 0;
      if (args.language !== undefined && SCRIPT_IDS[this.preference.activeLanguage]) {
        this.metrics.gemini!.languages_asked += 1;
        this.languageCheck = this.preference.activeLanguage;
      }
      return { ok: true, preference: this.preference, rule: preferenceRule(this.preference) };
    }
    if (name === "end_call") {
      this.endAsked = true;
      // Asked for after the goodbye was already finished: nothing else will end the call.
      if (this.turn === null) {
        // The goodbye may also still be on its way, so it gets a moment to begin.
        this.clearGoodbye();
        this.goodbyeTimer = this.timers.setTimeout(() => {
          this.goodbyeTimer = null;
          if (this.turn !== null) return;
          void this.waitForPlayback().then(() => {
            if (!this.closed && this.endAsked && this.turn === null && this.runningTools === 0) this.finish("user");
          });
        }, GOODBYE_GRACE_MS);
      }
      return { ok: true };
    }
    return null;
  }

  /**
   * Has this reply, so far, ended on a question? The captions run a little behind the sound,
   * so they are given a moment to stand still first.
   */
  private async askedSomething(): Promise<boolean> {
    let words = this.turn?.text ?? "";
    for (let round = 0; round < 3; round += 1) {
      await new Promise<void>((resolve) => this.timers.setTimeout(resolve, 250));
      const now = this.turn?.text ?? "";
      if (now === words) break;
      words = now;
    }
    return Boolean(this.turn && !this.turn.cut) && /[?？]["”'’)]*$/.test(words.trim());
  }

  /** Did the visitor's last words ask for the calendar, or did the reply before them offer it? */
  private invitedToBook(): boolean {
    const said = this.history.filter((line) => line.startsWith("Visitor: "));
    const visitor = this.userText.trim() || (said.at(-1) ?? "").slice("Visitor: ".length);
    const offered = this.history.filter((line) => line.startsWith("You: ")).at(-1) ?? "";
    return bookingInvited(visitor, offered);
  }

  /** Tools run while the model may still be talking; each result is sent as soon as it is there. */
  private async runTools(calls: { id?: string; name?: string; args?: unknown }[]): Promise<void> {
    const forPage = calls.filter((raw) => {
      const name = String(raw.name ?? "");
      const own = this.runOwnTool(name, raw.args && typeof raw.args === "object" ? (raw.args as Record<string, unknown>) : {});
      if (!own) return true;
      this.send({ toolResponse: { functionResponses: [{ id: String(raw.id ?? ""), name, response: own, ...(name === "end_call" ? { scheduling: "SILENT" } : {}) }] } });
      return false;
    });
    if (forPage.length === 0) return;
    this.runningTools += forPage.length;
    this.activity += 1;
    // Asked "shall I open the calendar?" and opened it in the same breath (3 calls of 6, 18 and 19 Dec 2026): the answer comes first.
    const booking = forPage.some((raw) => raw.name === "open_booking");
    const asking = booking ? await this.askedSomething() : false;
    if (this.closed) return;
    // Or opened it when the visitor had only asked a question (1 call of 9, 19 Dec 2026). Held back once, never twice running.
    const unasked = booking && !asking && !this.bookingHeld && !this.invitedToBook();
    if (booking && !asking) this.bookingHeld = unasked;
    if (!asking && !this.options.sink.isPlaying()) this.setState("working");
    await Promise.all(
      forPage.map(async (raw) => {
        const call: ToolCall = { call_id: String(raw.id ?? ""), name: String(raw.name ?? ""), arguments: JSON.stringify(raw.args ?? {}) };
        if (unasked && call.name === "open_booking") {
          this.runningTools -= 1;
          this.metrics.tools.push({ name: call.name, ok: false, ms: 0 });
          this.send({ toolResponse: { functionResponses: [{ id: call.call_id, name: call.name, response: notAskedFor(this.turn && !this.turn.cut ? this.turn.text : "") }] } });
          return;
        }
        if (asking && call.name === "open_booking") {
          this.runningTools -= 1;
          this.metrics.tools.push({ name: call.name, ok: false, ms: 0 });
          this.send({ toolResponse: { functionResponses: [{ id: call.call_id, name: call.name, response: notOpenedYet }] } });
          if (this.turn && !this.dropTurn) {
            this.dropTurn = true;
            this.handedOver = this.turn;
          }
          return;
        }
        const started = this.now();
        this.options.onEvent({ type: "tool_started", call });
        let output: string;
        let ok = true;
        try {
          output = await this.options.executeTool(call);
          ok = !/"ok"\s*:\s*false/.test(output);
        } catch {
          ok = false;
          output = JSON.stringify({ ok: false, summary: "The tool could not be reached. Say briefly that there was a small hiccup and offer to open the booking calendar." });
        }
        const ms = this.now() - started;
        this.metrics.tools.push({ name: call.name, ok, ms });
        this.options.onEvent({ type: "tool_finished", call, ok, ms });
        this.runningTools -= 1;
        if (this.closed || this.cancelledCalls.delete(call.call_id)) return;
        let result: unknown;
        try {
          result = JSON.parse(output);
        } catch {
          result = { result: output };
        }
        const response = result && typeof result === "object" ? result : { result };
        // It answered first and opened the section afterwards: left alone, it would answer a second time.
        const said = this.turn && !this.turn.cut ? this.turn.text.trim() : "";
        this.send({ toolResponse: { functionResponses: [{ id: call.call_id, name: call.name, response: said.length >= ANSWERED_CHARS ? { ...response, already_said: alreadySaid(said) } : response }] } });
        // It ended on a question: the turn is the visitor's. Told so, it still went on with a second answer
        // (2 of 2 English tool turns, 18 Dec 2026), so whatever follows in this turn is not played.
        if (said.length >= ANSWERED_CHARS && /[?？]["”'’)]*$/.test(said) && this.turn && !this.dropTurn) {
          this.dropTurn = true;
          this.handedOver = this.turn;
        }
      }),
    );
    if (this.closed || this.runningTools > 0) return;
    // The page has been shown: the card must not go on saying "Showing you". The model speaks again by itself.
    if (this.state === "working") this.setState(this.options.sink.isPlaying() ? "speaking" : "thinking");
  }

  /* ───────────────────────── silence ───────────────────────── */

  private armIdle(): void {
    this.clearIdle();
    const ms = this.grant?.session.turn_detection.idle_timeout_ms;
    if (!ms || !this.idleEndEnabled || this.closed || this.closingReason) return;
    this.idleTimer = this.timers.setTimeout(() => {
      this.idleTimer = null;
      if (this.closed || !this.ready() || !this.grant || this.state !== "listening") return;
      // Somebody is still talking: the silence has not begun yet.
      const last = this.options.lastVoiceAt?.() ?? null;
      if (this.turn !== null || this.options.sink.isPlaying() || (last !== null && this.now() - last < 2000)) {
        this.armIdle();
        return;
      }
      if (this.idleCheckins >= this.grant.max_idle_checkins) {
        this.endGracefully("idle", this.closing("idle_goodbye"));
        return;
      }
      this.idleCheckins += 1;
      this.metrics.idle_checkins += 1;
      this.sendInput({ text: IDLE_NOTE });
      this.setState("thinking");
    }, ms);
  }

  private clearIdle(): void {
    if (this.idleTimer !== null) this.timers.clearTimeout(this.idleTimer);
    this.idleTimer = null;
  }

  private clearNoAnswer(): void {
    if (this.noAnswerTimer !== null) this.timers.clearTimeout(this.noAnswerTimer);
    this.noAnswerTimer = null;
  }

  /* ───────────────────────── helpers ───────────────────────── */

  private remember(who: "Visitor" | "You", text: string): void {
    this.remembered += 1;
    this.history.push(`${who}: ${text}`);
    if (this.history.length > HISTORY_LINES) this.history.splice(0, this.history.length - HISTORY_LINES);
  }

  /** Takes the last line equal to `line` out of the history. */
  private forget(line: string): void {
    const at = this.history.lastIndexOf(line);
    if (at < 0) return;
    this.history.splice(at, 1);
    this.remembered -= 1;
  }

  private waitForPlayback(): Promise<void> {
    return new Promise((resolve) => {
      let settled = false;
      const done = (): void => {
        if (settled) return;
        settled = true;
        this.timers.clearTimeout(timer);
        resolve();
      };
      const timer = this.timers.setTimeout(done, this.playbackWaitTimeoutMs);
      void this.options.sink.waitForPlaybackComplete().then(done);
    });
  }

  private setState(state: AgentState): void {
    if (this.closed || this.state === state) return;
    this.state = state;
    if (state === "listening") this.armIdle();
    else this.clearIdle();
    this.clearNoAnswer();
    if (state === "thinking") {
      // The model may choose not to answer (a noise, a cue it ignores): go back to listening.
      this.noAnswerTimer = this.timers.setTimeout(() => {
        this.noAnswerTimer = null;
        if (!this.closed && this.state === "thinking" && this.turn === null && this.runningTools === 0) this.setState("listening");
      }, NO_ANSWER_MS);
    }
    this.options.onEvent({ type: "state", state });
  }

  private emitError(message: string, code: string | null, recoverable: boolean): void {
    this.options.onEvent({ type: "error", message, code, recoverable });
  }
}

export type { WebSocketLike };
