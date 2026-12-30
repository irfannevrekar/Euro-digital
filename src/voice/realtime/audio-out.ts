import { closedMouth, mouthFrom, type MouthShape } from "../character/mouth";
import type { AudioSink } from "./client";
import { hedgedFetch, hedgesSent, suspectRoute } from "./hedged-fetch";
import { type AudioBackend, type PlaybackGaps, PlaybackQueue, type StopResult } from "./playback";
import { type SpeechStats, TextSpeech } from "./text-speech";
import type { SpeechGrant } from "./types";

/** Browser speaker output for the agent's voice, with a level meter for the orb. */

class WebAudioBackend implements AudioBackend {
  private readonly context: AudioContext;
  private readonly destination: AudioNode;

  constructor(context: AudioContext, destination: AudioNode) {
    this.context = context;
    this.destination = destination;
  }

  now(): number {
    return this.context.currentTime;
  }

  play(samples: Float32Array, sampleRate: number, when: number, onEnded: () => void): { stop(): void } {
    const buffer = this.context.createBuffer(1, samples.length, sampleRate);
    buffer.getChannelData(0).set(samples);
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.connect(this.destination);
    source.onended = onEnded;
    source.start(when);
    return {
      stop: () => {
        source.onended = null;
        try {
          source.stop();
        } catch {
          /* not started yet */
        }
        source.disconnect();
      },
    };
  }
}

/**
 * The speech arrives as many small pieces at 24 kHz. In a context running at the device's
 * rate (44.1 or 48 kHz) every piece would be converted on its own, which leaves a faint
 * roughness where pieces meet (measured: up to -32 dB of the speech at 44.1 kHz). A context
 * at the speech's own rate plays the pieces untouched and lets the browser convert the
 * finished stream once. Pitch and speed are the same either way.
 */
function createContext(sampleRate: number): AudioContext {
  try {
    return new AudioContext({ sampleRate });
  } catch {
    return new AudioContext();
  }
}

/** With no answer from the speech endpoint after this long, the connection is checked. Normal is 0.3 to 0.6 s. */
const HEDGE_AFTER_MS = 700;

/** How long the check may take. A live connection answers it in about 0.05 s. */
const ALIVE_WITHIN_MS = 700;

/**
 * Is the connection itself still answering? A request for nothing, on the same connection.
 * The speech engine is sometimes slow by itself, and asking it twice costs twice: before
 * this check, one recorded call sent 12 of its speech requests a second time.
 */
export async function connectionAlive(credentials: RequestCredentials): Promise<boolean> {
  try {
    await fetch("/robots.txt", { method: "HEAD", cache: "no-store", credentials, signal: AbortSignal.timeout(ALIVE_WITHIN_MS) });
    return true;
  } catch {
    return false;
  }
}

/** Longest wait for the speech endpoint to begin answering, on either connection. */
const SPEECH_ANSWER_MS = 5_000;

/** How loud the assistant's voice stays while the visitor seems to be starting to speak (1 is full). */
const LOWERED_GAIN = 0.22;

/** How often the connection to the site is used while a call is on, so it never sits idle. */
const WARM_EVERY_MS = 4_000;

/** A keep-alive request with no answer after this long marks the connection as slow, so speech tries the other one first. */
const WARM_SLOW_MS = 1_200;

/**
 * Asks the site's own endpoint for the speech of one piece of text. A connection that has
 * stopped answering is not waited for (see hedged-fetch.ts); a refusal for being too busy
 * (429) or a server error is tried once more.
 */
export async function fetchSpeech(grant: SpeechGrant, text: string, previousText: string, signal: AbortSignal): Promise<AsyncIterable<Uint8Array>> {
  const response = await hedgedFetch(
    grant.url,
    { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: grant.token, text, previous_text: previousText }) },
    {
      hedgeAfterMs: HEDGE_AFTER_MS,
      alive: connectionAlive,
      timeoutMs: SPEECH_ANSWER_MS,
      signal,
      retryAfterMs: 250,
      judge: (answer) => (answer.ok && answer.body ? "take" : answer.status === 429 || answer.status >= 500 ? "retry" : "refuse"),
    },
  ).catch((error: unknown) => {
    if (signal.aborted) throw error;
    const reason = error instanceof Error ? error.message : "";
    throw new Error(/^HTTP \d+$/.test(reason) ? `speech ${reason.slice(5)}` : "speech unreachable");
  });
  return read(response.body!);
}

/** Longest wait for the next piece of audio. A stream that stalls must not hold up the rest of the reply. */
const SPEECH_QUIET_MS = 5_000;

async function* read(body: ReadableStream<Uint8Array>): AsyncIterable<Uint8Array> {
  const reader = body.getReader();
  try {
    for (;;) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const quiet = new Promise<"quiet">((resolve) => {
        timer = setTimeout(() => resolve("quiet"), SPEECH_QUIET_MS);
      });
      const next = await Promise.race([reader.read(), quiet]);
      clearTimeout(timer);
      if (next === "quiet") throw new Error("speech stalled");
      if (next.done) return;
      if (next.value && next.value.length > 0) yield next.value;
    }
  } finally {
    void reader.cancel().catch(() => undefined);
  }
}

export class SpeakerOutput implements AudioSink {
  /** Set before a call to change how long a reply's first sentence is waited for (0: speak from the first words). */
  sentenceWaitMs: number | undefined;
  private warmTimer: ReturnType<typeof setInterval> | null = null;
  private pings: number[] = [];
  private pingsLost = 0;
  private readonly hedgesAtStart: number;
  private readonly context: AudioContext;
  private readonly gain: GainNode;
  private readonly analyser: AnalyserNode;
  private readonly queue: PlaybackQueue;
  private readonly levels: Uint8Array<ArrayBuffer>;
  private readonly mouthMeter: AnalyserNode;
  private readonly mouthWave: Uint8Array<ArrayBuffer>;
  private readonly mouthTones: Uint8Array<ArrayBuffer>;
  /** The latest mouth shapes, each with the time it was measured. */
  private mouths: { at: number; shape: MouthShape }[] = [];
  private speech: TextSpeech | null = null;
  private grant: SpeechGrant | null = null;

  constructor(sampleRate = 24000) {
    this.context = createContext(sampleRate);
    this.analyser = this.context.createAnalyser();
    this.analyser.fftSize = 256;
    this.levels = new Uint8Array(new ArrayBuffer(this.analyser.fftSize));
    const gain = this.context.createGain();
    this.gain = gain;
    gain.connect(this.analyser);
    // A second meter for the character's mouth: it looks at 21 ms of sound and keeps no memory of the sound before.
    this.mouthMeter = this.context.createAnalyser();
    this.mouthMeter.fftSize = 512;
    this.mouthMeter.smoothingTimeConstant = 0;
    this.mouthWave = new Uint8Array(new ArrayBuffer(this.mouthMeter.fftSize));
    this.mouthTones = new Uint8Array(new ArrayBuffer(this.mouthMeter.frequencyBinCount));
    this.analyser.connect(this.mouthMeter);
    this.mouthMeter.connect(this.context.destination);
    this.queue = new PlaybackQueue(new WebAudioBackend(this.context, gain), { sampleRate });
    this.hedgesAtStart = hedgesSent();
    // For the tests that compare the captions with the sound: a page that defines
    // window.__voiceTap is handed every piece of sound as it is scheduled, and every cut.
    const tap = typeof window !== "undefined" ? (window as unknown as { __voiceTap?: (event: Record<string, unknown>) => void }).__voiceTap : undefined;
    if (typeof tap === "function") {
      this.queue.onScheduled = (pcm, itemId, startsAt) => tap({ type: "audio", itemId, startsAt, sampleRate, pcm });
      this.queue.onCut = (at) => tap({ type: "cut", at });
    }
  }

  /** The audio clock, in seconds: the time base of what the tap reports. */
  clock(): number {
    return this.context.currentTime;
  }

  /** Browsers start audio contexts suspended until a user gesture. Call from the click handler. */
  async unlock(): Promise<void> {
    if (this.context.state === "suspended") await this.context.resume();
  }

  /** Called when a session starts: with a grant, replies are spoken from their text by the speech engine. */
  useSpeech(grant: SpeechGrant | null): void {
    if (!grant) {
      this.speech = null;
      return;
    }
    // A reconnect brings a fresh pass; a call already on the fallback voice stays there.
    this.grant = grant;
    this.keepConnectionWarm();
    this.speech ??= new TextSpeech({
      player: this.queue,
      sampleRate: grant.sample_rate,
      fetchSpeech: (text, previousText, signal) => fetchSpeech(this.grant ?? grant, text, previousText, signal),
      sentenceWaitMs: this.sentenceWaitMs,
    });
  }

  /**
   * A tiny request to the site every few seconds while a call is on. Two reasons. Speech is
   * fetched over the browser's connection to the site, and the first request after that
   * connection had sat idle was seen to hang for ten seconds (11 and 14 Dec 2026); keeping it
   * in use is a precaution against that, not a proven cure. And its timings go into the
   * end-of-call report, so a slow reply can be told apart from a slow connection.
   */
  private keepConnectionWarm(): void {
    if (this.warmTimer !== null || typeof fetch !== "function") return;
    this.warmTimer = setInterval(() => {
      const started = performance.now();
      const abort = new AbortController();
      const giveUp = setTimeout(() => abort.abort(), 4000);
      // No answer yet: the connection may have gone dead, so the next speech request tries the other one first.
      const slow = setTimeout(() => suspectRoute("main"), WARM_SLOW_MS);
      fetch("/robots.txt", { method: "HEAD", cache: "no-store", signal: abort.signal })
        .then(() => {
          this.pings.push(Math.round(performance.now() - started));
          if (this.pings.length > 200) this.pings.shift();
        })
        .catch(() => {
          this.pingsLost += 1;
        })
        .finally(() => {
          clearTimeout(giveUp);
          clearTimeout(slow);
        });
    }, WARM_EVERY_MS);
  }

  /**
   * How the connection to the site did during the call: median and worst round trip, requests
   * that got no answer in 4 s, and how many requests were sent a second time because the
   * first had no answer.
   */
  connectionStats(): { medianMs: number | null; maxMs: number | null; lost: number; hedges: number } {
    const sorted = [...this.pings].sort((a, b) => a - b);
    return { medianMs: sorted[Math.floor(sorted.length / 2)] ?? null, maxMs: sorted.at(-1) ?? null, lost: this.pingsLost, hedges: hedgesSent() - this.hedgesAtStart };
  }

  /** Sound waiting to be played, in milliseconds. */
  bufferedMs(): number {
    return this.queue.bufferedMs();
  }

  /** Pauses heard inside replies during the call. */
  gaps(): PlaybackGaps {
    return this.queue.gaps();
  }

  markTurn(at: number): void {
    this.speech?.markTurn(at);
  }

  enqueue(pcm: Int16Array, itemId: string): void {
    if (this.speech) this.speech.serverAudio(pcm, itemId);
    else this.queue.enqueue(pcm, itemId);
  }

  speakText(itemId: string, delta: string): void {
    this.speech?.add(itemId, delta);
  }

  endText(itemId?: string): void {
    this.speech?.end(itemId);
  }

  stop(): StopResult {
    const stopped = this.speech ? this.speech.stop() : this.queue.stop();
    this.lower(false, true);
    return stopped;
  }

  /**
   * Lowers the assistant's voice at once, or brings it back (see barge.ts). A quick fade,
   * not a switch, so nothing clicks. `now`: back to full loudness immediately, for the next reply.
   */
  lower(on: boolean, now = false): void {
    const at = this.context.currentTime;
    const level = this.gain.gain;
    level.cancelScheduledValues(at);
    if (now) level.setValueAtTime(on ? LOWERED_GAIN : 1, at);
    else level.setTargetAtTime(on ? LOWERED_GAIN : 1, at, on ? 0.025 : 0.08);
  }

  waitForPlaybackComplete(): Promise<void> {
    return this.speech ? this.speech.waitForPlaybackComplete() : this.queue.waitForPlaybackComplete();
  }

  isPlaying(): boolean {
    return this.speech ? this.speech.busy() : this.queue.isPlaying();
  }

  /** How far the voice is into a reply, 0 to 1, or null when that is not known (see TextSpeech.progress). */
  spokenShare(itemId: string): number | null {
    return this.speech?.progress(itemId) ?? null;
  }

  /** How the separate speech engine did in this call, or null when it was not used. */
  speechStats(): SpeechStats | null {
    return this.speech?.statistics ?? null;
  }

  /** Output level 0 to 1, for the orb. */
  level(): number {
    if (!this.queue.isPlaying()) return 0;
    this.analyser.getByteTimeDomainData(this.levels);
    let sum = 0;
    for (const value of this.levels) {
      const centered = (value - 128) / 128;
      sum += centered * centered;
    }
    return Math.min(1, Math.sqrt(sum / this.levels.length) * 3.5);
  }

  /**
   * The shape of a mouth saying what leaves the speakers at this moment. The sound is measured
   * before it reaches them: a few hundredths of a second early on built-in speakers, much more
   * on wireless headphones. The browser says how much, and the shape is held back by that.
   */
  mouth(): MouthShape {
    const now = this.context.currentTime;
    let shape = closedMouth;
    if (this.queue.isPlaying()) {
      this.mouthMeter.getByteTimeDomainData(this.mouthWave);
      let sum = 0;
      for (const value of this.mouthWave) sum += ((value - 128) / 128) ** 2;
      this.mouthMeter.getByteFrequencyData(this.mouthTones);
      shape = mouthFrom(Math.sqrt(sum / this.mouthWave.length), this.mouthTones, this.context.sampleRate / this.mouthMeter.fftSize);
    }
    this.mouths.push({ at: now, shape });
    const heard = now - Math.min(0.5, this.context.outputLatency || 0);
    while (this.mouths.length > 1 && this.mouths[1]!.at <= heard) this.mouths.shift();
    return this.mouths[0]!.at <= heard ? this.mouths[0]!.shape : closedMouth;
  }

  close(): void {
    if (this.warmTimer !== null) clearInterval(this.warmTimer);
    this.warmTimer = null;
    this.speech?.stop();
    this.queue.stop();
    void this.context.close();
  }
}
