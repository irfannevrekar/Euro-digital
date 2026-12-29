import type { SessionGrant, SessionMetrics, SpeechGrant } from "./types";
import { base64ToPcm16, bytesToPcm16, pcm16ToBase64, pcm16ToBytes } from "./pcm";
import type { StopResult } from "./playback";
import { typedForAssistant } from "./typed-note";

/**
 * Client for the xAI realtime voice WebSocket.
 *
 * It has no browser or React dependency: the socket, the audio output and the tool
 * runner are passed in, which is what lets the integration tests drive it against a
 * scripted server. Proven against the live xAI voice agent on 10 Dec 2026.
 */

export interface WebSocketLike {
  readyState: number;
  bufferedAmount?: number;
  binaryType?: string;
  send(data: string | ArrayBufferLike | ArrayBufferView): void;
  close(code?: number, reason?: string): void;
  onopen: ((event: unknown) => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
  onclose: ((event: { code?: number; reason?: string }) => void) | null;
  onerror: ((event: unknown) => void) | null;
}

export type SocketFactory = (url: string, protocols: string[]) => WebSocketLike;

export interface AudioSink {
  enqueue(pcm: Int16Array, itemId: string): void;
  stop(): StopResult;
  waitForPlaybackComplete(): Promise<void>;
  isPlaying(): boolean;
  /** Sound waiting to be played, in milliseconds. */
  bufferedMs?(): number;
  /**
   * Optional: a sink that speaks the reply's TEXT with another speech engine. It is told
   * where to get that speech when a session starts, and is then also given the text of each
   * reply as it arrives. It still receives the server's audio through enqueue() and decides
   * itself whether to play it.
   */
  useSpeech?(speech: SpeechGrant | null): void;
  speakText?(itemId: string, delta: string): void;
  /** The text of a reply is complete. Without an id: of every reply. */
  endText?(itemId?: string): void;
  /** The visitor's turn ended at `at` (the client's clock): the sink times its next first sound from there. */
  markTurn?(at: number): void;
}

export interface ToolCall {
  call_id: string;
  name: string;
  /** JSON string, exactly as the model produced it. */
  arguments: string;
}

export type AgentState =
  | "idle"
  | "connecting"
  | "listening"
  | "thinking"
  | "speaking"
  | "working"
  | "reconnecting"
  | "ended";

export type EndReason = "user" | "time_limit" | "idle" | "connection_lost" | "error";

export type ClientEvent =
  | { type: "state"; state: AgentState }
  | { type: "user_transcript"; itemId: string; text: string; final: boolean }
  /** `cut`: the reply was interrupted and `text` is the part of it that was heard (it may be empty). */
  | { type: "assistant_transcript"; itemId: string; text: string; final: boolean; cut?: boolean }
  | { type: "tool_started"; call: ToolCall }
  | { type: "tool_finished"; call: ToolCall; ok: boolean; ms: number }
  | { type: "interrupted" }
  /** The voice service has decided that the visitor finished speaking. */
  | { type: "turn_ended" }
  | { type: "voice_changed"; voice: string; via: "session_update" | "reconnect" }
  | { type: "error"; message: string; code: string | null; recoverable: boolean }
  | { type: "ended"; reason: EndReason; metrics: SessionMetrics };

export interface Timers {
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

export interface RealtimeClientOptions {
  /** Gets a fresh ephemeral token. `sessionId` is set on reconnects so the server reuses the session. */
  fetchGrant(sessionId: string | null): Promise<SessionGrant>;
  createSocket: SocketFactory;
  sink: AudioSink;
  /** Runs one tool and returns the JSON string to hand back to the model. */
  executeTool(call: ToolCall): Promise<string>;
  onEvent(event: ClientEvent): void;
  now?: () => number;
  timers?: Timers;
  random?: () => number;
  backoff?: { baseMs: number; maxMs: number; maxAttempts: number };
  /** Upper bound on waiting for playback before continuing after a tool call. */
  playbackWaitTimeoutMs?: number;
  /** How long to wait for session.updated to echo a new voice before reconnecting. */
  voiceConfirmTimeoutMs?: number;
}

interface ResponseState {
  id: string;
  seq: number;
  calls: ToolCall[];
  force: boolean;
}

const OPEN = 1;
const MAX_BUFFERED_CHUNKS = 100; // 10 s of 100 ms chunks
const STALLED_BUFFER_BYTES = 1_000_000;
const SILENT_SERVER_MS = 60_000;
const HEALTH_INTERVAL_MS = 5_000;
const WRAP_UP_LEAD_MS = 12_000;
const SKIPPED_RESPONSE_FALLBACK_MS = 2_500;
const FAREWELL_TIMEOUT_MS = 20_000;
/**
 * What the assistant is told when the visitor has said nothing for a while. The silence is
 * timed here, from the moment the reply has been HEARD to its end. The voice service's own
 * timer (turn_detection.idle_timeout_ms) starts when it has finished producing the reply,
 * which with a separate speech engine is many seconds before the visitor has heard it: it
 * then "re-engaged" while the answer was still being spoken.
 *
 * It goes into the conversation where the visitor's words would have been, as a stage cue
 * (the instructions say that a [call] note is never spoken or answered as speech). Given as
 * a system note, or as instructions for the next reply, the model answered the visitor's
 * last question a second and a third time (recorded calls of 15 Dec 2026, and
 * voice-bench/idle-cue.ts: 3 of 3 cues repeated the answer that way, 0 of 6 this way).
 */
export const IDLE_NOTE =
  "[call] The visitor has said nothing for a little while after your last reply. That reply already answered them: do NOT answer their question again, and do not repeat or rephrase anything you have already said. Do not ask whether they are still there. Say ONE short sentence, at most twelve words, in the language they have been speaking: a small question about their business that follows from what they told you, or an offer to show one specific thing next, named by its title as the visitor sees it, never by an id such as solution-2.";

const defaultTimers: Timers = {
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

export class RealtimeClient {
  private readonly now: () => number;
  private readonly timers: Timers;
  private readonly random: () => number;
  private readonly backoff: { baseMs: number; maxMs: number; maxAttempts: number };
  private readonly playbackWaitTimeoutMs: number;
  private readonly voiceConfirmTimeoutMs: number;

  private grant: SessionGrant | null = null;
  private ws: WebSocketLike | null = null;
  private state: AgentState = "idle";
  private conversationId: string | null = null;
  private configured = false;
  private greeted = false;
  private closed = false;
  private reconnectAttempts = 0;
  private connectStartedAt = 0;

  private micBuffer: Int16Array[] = [];
  private responses = new Map<string, ResponseState>();
  private responseSeq = 0;
  private activeResponseId: string | null = null;
  private ignoredResponses = new Set<string>();
  private expectedForce = 0;
  private closingReason: EndReason | null = null;
  private assistantText = new Map<string, string>();
  private currentAudioItem = "audio";

  private userSpeaking = false;
  private speechEpoch = 0;
  private lastSpeechStoppedAt: number | null = null;
  private idleCheckins = 0;
  private idleTimer: unknown = null;
  /** Replies whose captions were set here to what was heard: the server's own cut is not shown over them. */
  private heardLocally = new Set<string>();
  /** When the visitor's last turn ended, until the first words of the answer arrive. */
  private turnEndedAt: number | null = null;
  /** When the visitor last stopped speaking, until that speech has been transcribed. */
  private awaitingTranscriptSince: number | null = null;
  private deferredOutputs: { call_id: string; output: string }[] | null = null;
  private textTurn = 0;
  private idleEndEnabled = true;
  /** The language the caller last spoke, once known. */
  private currentLanguage: string | null = null;

  private voice = "";
  private speed = 1;
  private replace: Record<string, string> = {};
  private languageHint: string | undefined;
  private pendingVoice: { voice: string; timer: unknown } | null = null;
  private pendingVoiceReconnect = false;

  private lastServerEventAt = 0;
  private healthTimer: unknown = null;
  private wrapUpTimer: unknown = null;
  private hardStopTimer: unknown = null;
  private reconnectTimer: unknown = null;
  private skippedResponseTimer: unknown = null;
  private farewellTimer: unknown = null;

  private metrics: SessionMetrics;

  private readonly options: RealtimeClientOptions;

  constructor(options: RealtimeClientOptions) {
    this.options = options;
    this.now = options.now ?? Date.now;
    this.timers = options.timers ?? defaultTimers;
    this.random = options.random ?? Math.random;
    this.backoff = options.backoff ?? { baseMs: 500, maxMs: 8000, maxAttempts: 6 };
    this.playbackWaitTimeoutMs = options.playbackWaitTimeoutMs ?? 30_000;
    this.voiceConfirmTimeoutMs = options.voiceConfirmTimeoutMs ?? 2_000;
    this.metrics = this.freshMetrics();
  }

  /* ───────────────────────── public API ───────────────────────── */

  get sessionId(): string | null {
    return this.grant?.session_id ?? null;
  }

  get currentState(): AgentState {
    return this.state;
  }

  get currentVoice(): string {
    return this.voice;
  }

  get instructions(): string {
    return this.grant?.session.instructions ?? "";
  }

  /** Opens the session. Mic audio may be sent before this resolves; it is buffered. */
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
    if (!this.isOpen()) {
      this.micBuffer.push(pcm);
      if (this.micBuffer.length > MAX_BUFFERED_CHUNKS) this.micBuffer.shift();
      return;
    }
    this.sendAudioNow(pcm);
  }

  /** Typed input: the fallback when the microphone is unavailable, and what the chips use. */
  sendText(text: string): string | null {
    const trimmed = text.trim();
    if (!trimmed || this.closed || !this.isOpen()) return null;
    this.idleCheckins = 0;
    this.speechEpoch += 1;
    this.interruptPlayback(true);
    this.textTurn += 1;
    const itemId = `text_${this.textTurn}`;
    this.send({
      type: "conversation.item.create",
      item: { type: "message", role: "user", content: [{ type: "input_text", text: typedForAssistant(trimmed) }] },
    });
    this.send({ type: "response.create" });
    this.lastSpeechStoppedAt = this.now();
    this.endOfTurn();
    this.options.onEvent({ type: "user_transcript", itemId, text: trimmed, final: true });
    this.setState("thinking");
    return itemId;
  }

  /**
   * Asks for a reply with extra context for this one turn. The API REPLACES the session
   * prompt for that response, so the base prompt is sent again with the context appended.
   */
  respondWithContext(context: string): void {
    if (!this.isOpen() || !this.grant) return;
    this.send({
      type: "response.create",
      response: { instructions: `${this.grant.session.instructions}\n\n## Context for this reply\n${context}` },
    });
  }

  /**
   * Adds a silent note to the conversation, for example which page the visitor is looking at.
   * The agent reads it on its next turn; nothing is spoken because no reply is requested.
   */
  note(text: string): void {
    if (!text || this.closed || !this.isOpen()) return;
    this.send({
      type: "conversation.item.create",
      item: { type: "message", role: "system", content: [{ type: "input_text", text }] },
    });
  }

  /** Speaks a line word for word. Never followed by response.create. */
  say(text: string, interruptible: boolean): void {
    if (!text || !this.isOpen()) return;
    this.expectedForce += 1;
    this.send({
      type: "conversation.item.create",
      item: { type: "force_message", role: "assistant", interruptible, content: [{ type: "output_text", text }] },
    });
  }

  /** Switches voice, speed and pronunciation map to the profile for a language. */
  setLanguage(languageId: string): void {
    const profile = this.grant?.profiles[languageId];
    if (!profile || !this.grant) return;
    this.replace = profile.replace;
    this.speed = profile.speed;
    this.currentLanguage = languageId;
    if (!this.metrics.languages.includes(languageId)) this.metrics.languages.push(languageId);
    if (profile.voice.toLowerCase() === this.voice.toLowerCase()) {
      if (this.isOpen()) this.send({ type: "session.update", session: { replace: this.replace, audio: { output: { speed: this.speed } } } });
      return;
    }
    const target = profile.voice;
    if (this.grant.voice_switch === "reconnect" || !this.isOpen()) {
      this.voice = target;
      this.pendingVoiceReconnect = true;
      this.maybeReconnectForVoice();
      return;
    }
    this.clearPendingVoice();
    this.send({
      type: "session.update",
      session: { voice: target, replace: this.replace, audio: { output: { speed: this.speed } } },
    });
    const timer = this.timers.setTimeout(() => {
      // The server never echoed the new voice: fall back to a reconnect with resumption.
      this.pendingVoice = null;
      this.voice = target;
      this.pendingVoiceReconnect = true;
      this.maybeReconnectForVoice();
    }, this.voiceConfirmTimeoutMs);
    this.pendingVoice = { voice: target, timer };
  }

  /** The closing line in the language the caller last spoke, falling back to the session's language. */
  private closing(kind: "wrap_up" | "idle_goodbye"): string {
    const spoken = this.currentLanguage;
    return (spoken ? this.grant?.profiles[spoken]?.[kind] : undefined) ?? this.grant?.[kind] ?? "";
  }

  /** Sets or clears the transcription language hint. Unknown codes are ignored by the server. */
  setLanguageHint(hint: string | null): void {
    this.languageHint = hint ?? undefined;
    if (this.isOpen() && hint) {
      this.send({ type: "session.update", session: { audio: { input: { transcription: { language_hint: hint } } } } });
    }
  }

  /**
   * Typed conversations go quiet for long stretches, so they must not be ended for
   * silence. Pass false to keep the session open whatever the idle check-ins say.
   */
  setIdleEnd(enabled: boolean): void {
    this.idleEndEnabled = enabled;
  }

  noteLanguage(languageId: string): void {
    this.currentLanguage = languageId;
    if (!this.metrics.languages.includes(languageId)) this.metrics.languages.push(languageId);
  }

  /** Ends the session now. */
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
    };
  }

  private isOpen(): boolean {
    return this.ws !== null && this.ws.readyState === OPEN;
  }

  private async connect(): Promise<void> {
    const resuming = this.grant !== null;
    const grant = await this.options.fetchGrant(this.grant?.session_id ?? null);
    if (this.closed) return;
    if (!resuming) {
      this.voice = grant.session.voice;
      this.speed = grant.session.audio.output.speed;
      this.replace = grant.session.replace;
      this.languageHint = grant.session.audio.input.transcription.language_hint;
      this.metrics.languages = [grant.language];
    }
    this.grant = grant;
    this.options.sink.useSpeech?.(grant.speech ?? null);

    let url = grant.ws_url;
    if (this.conversationId) {
      url += `${url.includes("?") ? "&" : "?"}conversation_id=${encodeURIComponent(this.conversationId)}`;
    }
    const ws = this.options.createSocket(url, [`xai-client-secret.${grant.token}`]);
    ws.binaryType = "arraybuffer";
    this.ws = ws;
    this.configured = false;

    ws.onopen = () => {
      if (this.ws !== ws) return;
      this.lastServerEventAt = this.now();
      this.send({ type: "session.update", session: this.sessionPayload() });
      this.flushMicBuffer();
      this.startHealthMonitor();
    };
    ws.onmessage = (event) => {
      if (this.ws !== ws) return;
      this.lastServerEventAt = this.now();
      this.handleMessage(event.data);
    };
    ws.onerror = () => {
      /* the close handler decides what to do */
    };
    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.ws = null;
      if (!this.closed) this.scheduleReconnect();
    };
  }

  private sessionPayload(): Record<string, unknown> {
    const base = this.grant?.session;
    if (!base) return {};
    const transcription = { ...base.audio.input.transcription };
    if (this.languageHint) transcription.language_hint = this.languageHint;
    else delete transcription.language_hint;
    return {
      ...base,
      // The silence check-in is timed here, not by the voice service (see IDLE_NOTE).
      turn_detection: { type: base.turn_detection.type },
      voice: this.voice,
      replace: this.replace,
      audio: {
        input: { ...base.audio.input, transcription },
        output: { ...base.audio.output, speed: this.speed },
      },
    };
  }

  private scheduleReconnect(): void {
    if (this.closed || this.reconnectTimer !== null) return;
    this.stopHealthMonitor();
    this.clearPendingVoice();
    this.options.sink.stop();
    this.activeResponseId = null;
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

  private maybeReconnectForVoice(): void {
    if (!this.pendingVoiceReconnect || this.closed) return;
    // Never cut the agent off mid-sentence or mid-tool: wait for a quiet moment.
    if (this.state !== "listening" || this.options.sink.isPlaying() || this.userSpeaking) return;
    this.pendingVoiceReconnect = false;
    const ws = this.ws;
    this.ws = null;
    if (ws) {
      ws.onclose = null;
      ws.close(1000, "voice change");
    }
    this.stopHealthMonitor();
    this.setState("reconnecting");
    this.metrics.reconnects += 1;
    this.options.onEvent({ type: "voice_changed", voice: this.voice, via: "reconnect" });
    this.connect().catch(() => this.scheduleReconnect());
  }

  private startHealthMonitor(): void {
    this.stopHealthMonitor();
    const tick = (): void => {
      this.healthTimer = null;
      if (this.closed || !this.ws) return;
      const stalled = (this.ws.bufferedAmount ?? 0) > STALLED_BUFFER_BYTES;
      const silent = this.now() - this.lastServerEventAt > SILENT_SERVER_MS;
      if (this.isOpen() && (stalled || silent)) {
        const ws = this.ws;
        this.ws = null;
        ws.onclose = null;
        ws.close(4000, stalled ? "stalled" : "silent");
        this.scheduleReconnect();
        return;
      }
      this.healthTimer = this.timers.setTimeout(tick, HEALTH_INTERVAL_MS);
    };
    this.healthTimer = this.timers.setTimeout(tick, HEALTH_INTERVAL_MS);
  }

  private stopHealthMonitor(): void {
    if (this.healthTimer !== null) this.timers.clearTimeout(this.healthTimer);
    this.healthTimer = null;
  }

  private startSessionClock(): void {
    if (!this.grant || this.wrapUpTimer !== null) return;
    const totalMs = this.grant.max_session_seconds * 1000;
    const elapsed = this.now() - this.metrics.started_at;
    this.wrapUpTimer = this.timers.setTimeout(() => this.endGracefully("time_limit", this.closing("wrap_up")), Math.max(0, totalMs - WRAP_UP_LEAD_MS - elapsed));
    this.hardStopTimer = this.timers.setTimeout(() => this.finish("time_limit"), Math.max(0, totalMs + 5_000 - elapsed));
  }

  /** Speaks a farewell that cannot be interrupted, then closes once it has been heard. */
  private endGracefully(reason: EndReason, farewell: string): void {
    if (this.closed || this.closingReason) return;
    if (!this.isOpen() || !farewell) {
      this.finish(reason);
      return;
    }
    this.closingReason = reason;
    this.interruptPlayback(true);
    this.say(farewell, false);
    // If the farewell never completes, close anyway.
    this.farewellTimer = this.timers.setTimeout(() => this.finish(reason), FAREWELL_TIMEOUT_MS);
  }

  private finish(reason: EndReason): void {
    if (this.closed) return;
    this.closed = true;
    for (const timer of [this.healthTimer, this.wrapUpTimer, this.hardStopTimer, this.reconnectTimer, this.skippedResponseTimer, this.farewellTimer, this.idleTimer]) {
      if (timer !== null) this.timers.clearTimeout(timer);
    }
    this.clearPendingVoice();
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

  private send(event: Record<string, unknown>): void {
    if (this.isOpen()) this.ws?.send(JSON.stringify(event));
  }

  private sendAudioNow(pcm: Int16Array): void {
    if (this.grant?.session.audio.input.transport === "binary") {
      this.ws?.send(pcm16ToBytes(pcm));
    } else {
      this.send({ type: "input_audio_buffer.append", audio: pcm16ToBase64(pcm) });
    }
  }

  private flushMicBuffer(): void {
    const buffered = this.micBuffer;
    this.micBuffer = [];
    for (const chunk of buffered) this.sendAudioNow(chunk);
  }

  /* ───────────────────────── receiving ───────────────────────── */

  private handleMessage(data: unknown): void {
    if (typeof data !== "string") {
      const bytes = data instanceof ArrayBuffer ? new Uint8Array(data) : ArrayBuffer.isView(data) ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength) : null;
      if (bytes && this.activeResponseId && !this.ignoredResponses.has(this.activeResponseId)) {
        this.onAudio(bytesToPcm16(bytes), this.currentAudioItem, this.activeResponseId);
      }
      return;
    }
    let event: Record<string, unknown>;
    try {
      event = JSON.parse(data) as Record<string, unknown>;
    } catch {
      return;
    }
    try {
      this.handleEvent(event);
    } catch (error) {
      this.emitError(error instanceof Error ? error.message : String(error), "client_error", true);
    }
  }

  private handleEvent(event: Record<string, unknown>): void {
    const type = String(event.type ?? "");
    const responseId = typeof event.response_id === "string" ? event.response_id : "";
    const itemId = typeof event.item_id === "string" ? event.item_id : "";

    switch (type) {
      case "conversation.created": {
        const conversation = event.conversation as { id?: string } | undefined;
        if (conversation?.id && !this.conversationId) this.conversationId = conversation.id;
        break;
      }

      case "session.updated":
        this.onSessionUpdated(event.session as Record<string, unknown> | undefined);
        break;

      case "input_audio_buffer.speech_started":
        this.userSpeaking = true;
        this.speechEpoch += 1;
        this.idleCheckins = 0;
        this.interruptPlayback(false);
        if (itemId) this.options.onEvent({ type: "user_transcript", itemId, text: "", final: false });
        this.setState("listening");
        break;

      case "input_audio_buffer.speech_stopped":
        this.userSpeaking = false;
        this.lastSpeechStoppedAt = this.now();
        this.awaitingTranscriptSince = this.now();
        this.endOfTurn();
        this.options.onEvent({ type: "turn_ended" });
        this.setState("thinking");
        break;

      case "conversation.item.input_audio_transcription.updated":
      case "conversation.item.input_audio_transcription.completed":
        if (type.endsWith("completed") && this.awaitingTranscriptSince !== null) {
          this.metrics.recognition_ms.push(this.now() - this.awaitingTranscriptSince);
          this.awaitingTranscriptSince = null;
        }
        if (itemId && typeof event.transcript === "string") {
          this.options.onEvent({
            type: "user_transcript",
            itemId,
            text: event.transcript,
            final: type.endsWith("completed"),
          });
        }
        break;

      case "conversation.item.truncated":
        // The server cuts its transcript where its OWN audio was at the time given. When the
        // reply was spoken by the separate speech engine, the words that were heard are
        // already in the captions, counted from the sound that was really played.
        if (itemId && typeof event.transcript === "string" && !this.heardLocally.has(itemId)) {
          this.assistantText.set(itemId, event.transcript);
          this.options.onEvent({ type: "assistant_transcript", itemId, text: event.transcript, final: true, cut: true });
        }
        break;

      case "response.created": {
        const response = event.response as { id?: string } | undefined;
        if (!response?.id) break;
        this.responseSeq += 1;
        const force = this.expectedForce > 0;
        if (force) this.expectedForce -= 1;
        this.responses.set(response.id, { id: response.id, seq: this.responseSeq, calls: [], force });
        this.activeResponseId = response.id;
        if (this.skippedResponseTimer !== null) {
          this.timers.clearTimeout(this.skippedResponseTimer);
          this.skippedResponseTimer = null;
        }
        break;
      }

      case "response.output_item.added": {
        const item = event.item as { id?: string; type?: string } | undefined;
        if (item?.id && item.type === "message") this.currentAudioItem = item.id;
        break;
      }

      case "response.output_audio.delta":
      case "response.audio.delta":
        if (typeof event.delta === "string" && !this.ignoredResponses.has(responseId)) {
          this.onAudio(base64ToPcm16(event.delta), itemId || this.currentAudioItem, responseId);
        }
        break;

      case "response.output_audio_transcript.delta":
      case "response.audio_transcript.delta":
        if (typeof event.delta === "string" && itemId && !this.ignoredResponses.has(responseId)) {
          const text = (this.assistantText.get(itemId) ?? "") + event.delta;
          this.assistantText.set(itemId, text);
          if (this.turnEndedAt !== null && !this.responses.get(responseId)?.force) {
            this.metrics.first_text_ms.push(this.now() - this.turnEndedAt);
            this.turnEndedAt = null;
          }
          this.options.onEvent({ type: "assistant_transcript", itemId, text, final: false });
          this.options.sink.speakText?.(itemId, event.delta);
          if (!this.userSpeaking) this.setState("speaking");
        }
        break;

      case "response.output_audio_transcript.done":
      case "response.audio_transcript.done":
        if (itemId && this.assistantText.has(itemId) && !this.ignoredResponses.has(responseId)) {
          this.options.onEvent({ type: "assistant_transcript", itemId, text: this.assistantText.get(itemId) ?? "", final: true });
          this.options.sink.endText?.(itemId);
        }
        break;

      case "response.function_call_arguments.done": {
        const call: ToolCall = {
          call_id: String(event.call_id ?? ""),
          name: String(event.name ?? ""),
          arguments: typeof event.arguments === "string" ? event.arguments : "{}",
        };
        const response = this.responses.get(responseId) ?? this.responses.get(this.activeResponseId ?? "");
        if (response && call.call_id) response.calls.push(call);
        break;
      }

      case "response.done": {
        const response = event.response as { id?: string } | undefined;
        if (response?.id) this.onResponseDone(response.id);
        break;
      }

      case "error": {
        const error = (event.error ?? {}) as { message?: string; code?: string };
        this.emitError(error.message ?? "The voice service reported an error.", error.code ?? null, true);
        break;
      }

      default:
        break;
    }
  }

  private onSessionUpdated(session: Record<string, unknown> | undefined): void {
    const echoedVoice = typeof session?.voice === "string" ? session.voice.toLowerCase() : null;
    if (this.pendingVoice && echoedVoice === this.pendingVoice.voice.toLowerCase()) {
      this.voice = this.pendingVoice.voice;
      this.clearPendingVoice();
      this.options.onEvent({ type: "voice_changed", voice: this.voice, via: "session_update" });
    }
    if (this.configured) return;
    this.configured = true;
    this.reconnectAttempts = 0;

    if (this.metrics.connect_ms === null) this.metrics.connect_ms = this.now() - this.connectStartedAt;
    this.startSessionClock();

    if (!this.greeted && this.grant) {
      this.greeted = true;
      this.say(this.grant.greeting, true);
      if (this.grant.notice) this.say(this.grant.notice, false);
    }

    if (this.deferredOutputs) {
      // Tool results that finished while the connection was down.
      const outputs = this.deferredOutputs;
      this.deferredOutputs = null;
      for (const item of outputs) this.sendToolOutput(item.call_id, item.output);
      this.send({ type: "response.create" });
      this.setState("thinking");
      return;
    }
    this.setState("listening");
  }

  private onAudio(pcm: Int16Array, itemId: string, responseId: string): void {
    if (pcm.length === 0) return;
    this.options.sink.enqueue(pcm, itemId);
    const response = this.responses.get(responseId);
    if (this.metrics.first_audio_ms === null) this.metrics.first_audio_ms = this.now() - this.connectStartedAt;
    if (this.lastSpeechStoppedAt !== null && !response?.force) {
      this.metrics.time_to_first_audio_ms.push(this.now() - this.lastSpeechStoppedAt);
      this.lastSpeechStoppedAt = null;
    }
    if (!this.userSpeaking) this.setState("speaking");
  }

  /**
   * Barge-in. The server does not stop audio it has already sent, so the client stops
   * local playback at once, drops the rest of that response, and tells the server how
   * much was actually heard.
   */
  private interruptPlayback(cancelOnServer: boolean): void {
    const responseId = this.activeResponseId;
    const wasPlaying = this.options.sink.isPlaying();
    const stopped = this.options.sink.stop();
    if (!wasPlaying) return;
    if (responseId) this.ignoredResponses.add(responseId);
    if (cancelOnServer) this.send({ type: "response.cancel" });
    // Every reply that was cut short: more than one when the answer after a page was shown
    // was already queued behind the words before it. A reply heard to its end is not here,
    // so its text and the server's record of it stay whole.
    const cut = stopped.items ?? (stopped.itemId ? [{ itemId: stopped.itemId, playedMs: stopped.playedMs }] : []);
    for (const item of cut) {
      this.send({ type: "conversation.item.truncate", item_id: item.itemId, content_index: 0, audio_end_ms: item.playedMs });
      if (item.heardText === undefined) continue;
      const whole = this.assistantText.get(item.itemId) ?? "";
      const heard = item.heardText && item.heardText.length < whole.trim().length ? `${item.heardText} …` : item.heardText;
      this.heardLocally.add(item.itemId);
      this.assistantText.set(item.itemId, heard);
      this.options.onEvent({ type: "assistant_transcript", itemId: item.itemId, text: heard, final: true, cut: true });
    }
    this.metrics.interruptions += 1;
    this.options.onEvent({ type: "interrupted" });
  }

  /** The visitor's turn has just ended: the answer is timed from here. */
  private endOfTurn(): void {
    this.turnEndedAt = this.now();
    this.options.sink.markTurn?.(this.turnEndedAt);
  }

  /** Starts the silence timer; any change of state away from listening stops it. */
  private armIdle(): void {
    this.clearIdle();
    const ms = this.grant?.session.turn_detection.idle_timeout_ms;
    if (!ms || !this.idleEndEnabled || this.closed || this.closingReason) return;
    this.idleTimer = this.timers.setTimeout(() => {
      this.idleTimer = null;
      if (this.closed || !this.isOpen() || !this.grant || this.state !== "listening") return;
      // Somebody is still talking: the silence has not begun yet.
      if (this.userSpeaking || this.activeResponseId !== null || this.options.sink.isPlaying()) {
        this.armIdle();
        return;
      }
      if (this.idleCheckins >= this.grant.max_idle_checkins) {
        this.endGracefully("idle", this.closing("idle_goodbye"));
        return;
      }
      this.idleCheckins += 1;
      this.metrics.idle_checkins += 1;
      this.send({ type: "conversation.item.create", item: { type: "message", role: "user", content: [{ type: "input_text", text: IDLE_NOTE }] } });
      this.send({ type: "response.create" });
      this.setState("thinking");
    }, ms);
  }

  private clearIdle(): void {
    if (this.idleTimer !== null) this.timers.clearTimeout(this.idleTimer);
    this.idleTimer = null;
  }

  private onResponseDone(responseId: string): void {
    if (!this.ignoredResponses.has(responseId)) this.options.sink.endText?.();
    const response = this.responses.get(responseId);
    this.responses.delete(responseId);
    if (this.activeResponseId === responseId) this.activeResponseId = null;
    if (!response) return;

    if (response.calls.length > 0) {
      void this.runTools(response);
      return;
    }

    void this.waitForPlayback().then(() => {
      if (this.closed) return;
      if (response.force && this.closingReason) {
        this.finish(this.closingReason);
        return;
      }
      if (this.activeResponseId === null && this.state !== "working" && !this.userSpeaking) {
        this.setState("listening");
        this.maybeReconnectForVoice();
      }
    });
  }

  /**
   * Function calls. All calls of a response run (in parallel), every output is sent, and
   * then ONE response.create asks for the rest of the answer.
   *
   * With a separate speech engine that request goes out at once: the engine speaks replies
   * strictly in order, so the rest of the answer is fetched while the words before the tool
   * are still being heard and follows them without a silence. (Until 15 Dec 2026 it waited
   * for those words to finish first, which put two to three seconds of dead air after every
   * page that was shown.) With the voice service's own audio, the words before the tool are
   * allowed to finish first, as that path was proven.
   */
  private async runTools(response: ResponseState): Promise<void> {
    this.setState("working");
    const epoch = this.speechEpoch;
    const seq = this.responseSeq;

    const outputs = await Promise.all(
      response.calls.map(async (call) => {
        const started = this.now();
        this.options.onEvent({ type: "tool_started", call });
        let output: string;
        let ok = true;
        try {
          output = await this.options.executeTool(call);
          ok = !/"ok"\s*:\s*false/.test(output);
        } catch {
          ok = false;
          output = JSON.stringify({ ok: false, summary: "The tool could not be reached. Apologise briefly and offer a callback from an advisor." });
        }
        const ms = this.now() - started;
        this.metrics.tools.push({ name: call.name, ok, ms });
        this.options.onEvent({ type: "tool_finished", call, ok, ms });
        return { call_id: call.call_id, output };
      }),
    );
    if (this.closed) return;

    if (!this.isOpen()) {
      this.deferredOutputs = [...(this.deferredOutputs ?? []), ...outputs];
      return;
    }
    for (const item of outputs) this.sendToolOutput(item.call_id, item.output);

    if (!this.grant?.speech) await this.waitForPlayback();
    if (this.closed || !this.isOpen()) return;

    const userTookOver = this.speechEpoch !== epoch && (this.userSpeaking || this.responseSeq !== seq);
    if (userTookOver) {
      // The caller spoke while the tool ran, so the server will answer that turn itself
      // with the tool results in context. A fallback covers a false speech detection.
      this.skippedResponseTimer = this.timers.setTimeout(() => {
        this.skippedResponseTimer = null;
        if (!this.closed && this.isOpen() && this.activeResponseId === null && !this.userSpeaking && this.responseSeq === seq) {
          this.send({ type: "response.create" });
        }
      }, SKIPPED_RESPONSE_FALLBACK_MS);
      // The page has been shown: the widget must not go on saying "Showing you".
      if (this.state === "working") this.setState(this.userSpeaking ? "listening" : "thinking");
      return;
    }
    this.send({ type: "response.create" });
    // Still saying the words from before the tool: that is what the visitor hears.
    this.setState(this.options.sink.isPlaying() ? "speaking" : "thinking");
  }

  private sendToolOutput(callId: string, output: string): void {
    this.send({ type: "conversation.item.create", item: { type: "function_call_output", call_id: callId, output } });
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

  private clearPendingVoice(): void {
    if (this.pendingVoice) this.timers.clearTimeout(this.pendingVoice.timer);
    this.pendingVoice = null;
  }

  private setState(state: AgentState): void {
    if (this.closed || this.state === state) return;
    this.state = state;
    if (state === "listening") this.armIdle();
    else this.clearIdle();
    this.options.onEvent({ type: "state", state });
  }

  private emitError(message: string, code: string | null, recoverable: boolean): void {
    this.options.onEvent({ type: "error", message, code, recoverable });
  }
}
