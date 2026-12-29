import { pcm16ToFloat } from "./pcm";

/**
 * Plays streamed PCM chunks back to back.
 *
 * The scheduling is separated from the Web Audio calls (AudioBackend) so it can be
 * tested with a fake clock. Chunks are scheduled gaplessly; a short lead before the
 * first chunk absorbs network jitter.
 */

export interface AudioBackend {
  /** Current time of the audio clock, in seconds. */
  now(): number;
  /** Schedules samples to start at `when` (audio-clock seconds). Calls `onEnded` when they finish or are stopped. */
  play(samples: Float32Array, sampleRate: number, when: number, onEnded: () => void): { stop(): void };
}

export interface PlaybackOptions {
  sampleRate?: number;
  /** Seconds of headroom before the first chunk of a burst. */
  leadSeconds?: number;
}

/** One reply that still had sound waiting when playback was stopped. */
export interface CutItem {
  itemId: string;
  /** How much of it had actually been heard, in milliseconds. */
  playedMs: number;
  /** How much of it had been queued to play, in milliseconds. */
  queuedMs?: number;
  /**
   * The words of it that were heard, when the one who played it knows them (the separate
   * speech engine does: it knows which text each stretch of sound belongs to).
   */
  heardText?: string;
}

export interface StopResult {
  /** The item that was playing when stop() was called, if any. */
  itemId: string | null;
  /** How much of that item had actually been heard, in milliseconds. */
  playedMs: number;
  /** Every reply that was cut short, in the order they were to be heard. Absent: only `itemId`. */
  items?: CutItem[];
}

interface Stretch {
  startsAt: number;
  durationSeconds: number;
}

/** A pause inside one reply: the next sound was not there when the last one ended. */
export interface PlaybackGaps {
  count: number;
  maxMs: number;
}

/** A pause shorter than this is not heard as one. */
const GAP_MIN_SECONDS = 0.12;
/** Sound after a longer silence than this is a new stretch of speech, not a gap. */
const GAP_MAX_SECONDS = 6;

export class PlaybackQueue {
  private readonly sampleRate: number;
  private readonly leadSeconds: number;
  private readonly active = new Set<{ stop(): void }>();
  /**
   * When each reply's sound is scheduled, as stretches of unbroken sound. Kept after the
   * queue runs dry: a reply is often fetched in pieces with a short silence between them,
   * and what was heard of it must still add up afterwards.
   */
  private readonly items = new Map<string, Stretch[]>();
  private waiters: (() => void)[] = [];
  private nextStart = 0;
  private lastItem: string | null = null;
  private gapCount = 0;
  private gapMaxSeconds = 0;

  /** Called when playback starts and when it goes quiet. */
  onPlayingChange: ((playing: boolean) => void) | null = null;
  /** Called with every chunk as it is scheduled: for recording what is played, in tests. */
  onScheduled: ((pcm: Int16Array, itemId: string, startsAt: number) => void) | null = null;
  /** Called when playback is cut, with the audio-clock time of the cut. */
  onCut: ((at: number) => void) | null = null;

  private readonly backend: AudioBackend;

  constructor(backend: AudioBackend, options: PlaybackOptions = {}) {
    this.backend = backend;
    this.sampleRate = options.sampleRate ?? 24000;
    this.leadSeconds = options.leadSeconds ?? 0.08;
  }

  enqueue(pcm: Int16Array, itemId: string): void {
    if (pcm.length === 0) return;
    const now = this.backend.now();
    const wasIdle = this.active.size === 0;
    if (wasIdle || this.nextStart < now) {
      const startsAt = now + this.leadSeconds;
      // The same reply going on after the sound ran out: the visitor heard a pause.
      const silence = startsAt - this.nextStart;
      if (this.lastItem === itemId && this.nextStart > 0 && silence >= GAP_MIN_SECONDS && silence <= GAP_MAX_SECONDS) {
        this.gapCount += 1;
        this.gapMaxSeconds = Math.max(this.gapMaxSeconds, silence);
      }
      this.nextStart = startsAt;
    }

    const duration = pcm.length / this.sampleRate;
    const startsAt = this.nextStart;
    this.nextStart += duration;

    let stretches = this.items.get(itemId);
    if (!stretches) {
      stretches = [];
      this.items.set(itemId, stretches);
      // Only the newest replies are kept: an older one was heard long ago.
      if (this.items.size > 8) this.items.delete(this.items.keys().next().value as string);
    }
    const last = stretches[stretches.length - 1];
    if (last && Math.abs(last.startsAt + last.durationSeconds - startsAt) < 0.001) last.durationSeconds += duration;
    else stretches.push({ startsAt, durationSeconds: duration });
    this.lastItem = itemId;
    this.onScheduled?.(pcm, itemId, startsAt);

    const handle: { stop(): void } = this.backend.play(pcm16ToFloat(pcm), this.sampleRate, startsAt, () => {
      if (!this.active.delete(handle)) return;
      if (this.active.size === 0) this.becomeIdle();
    });
    this.active.add(handle);
    if (wasIdle) this.onPlayingChange?.(true);
  }

  /**
   * Stops everything immediately (barge-in) and reports how far each reply got that still
   * had sound waiting. `itemId` and `playedMs` are those of the first of them: the one that
   * was being heard.
   */
  stop(): StopResult {
    const now = this.backend.now();
    const handles = [...this.active];
    const cut: CutItem[] = [];
    if (handles.length > 0) {
      for (const [itemId, stretches] of this.items) {
        const queued = stretches.reduce((sum, stretch) => sum + stretch.durationSeconds, 0);
        const played = this.playedSeconds(stretches, now);
        if (queued - played > 0.005) cut.push({ itemId, playedMs: Math.round(played * 1000), queuedMs: Math.round(queued * 1000) });
      }
      this.onCut?.(now);
    }
    this.active.clear();
    for (const handle of handles) handle.stop();
    if (handles.length > 0 || this.waiters.length > 0) this.becomeIdle();
    this.items.clear();
    this.lastItem = null;
    this.nextStart = 0;
    const first = cut[0];
    return { itemId: first?.itemId ?? null, playedMs: first?.playedMs ?? 0, items: cut };
  }

  /** Resolves once every queued chunk has been heard. Resolves at once when nothing is playing. */
  waitForPlaybackComplete(): Promise<void> {
    if (this.active.size === 0) return Promise.resolve();
    return new Promise((resolve) => this.waiters.push(resolve));
  }

  isPlaying(): boolean {
    return this.active.size > 0;
  }

  /** How much of a reply has been heard so far, in milliseconds. */
  playedMs(itemId: string): number {
    const stretches = this.items.get(itemId);
    return stretches ? Math.round(this.playedSeconds(stretches, this.backend.now()) * 1000) : 0;
  }

  /** Sound waiting to be played, in milliseconds. */
  bufferedMs(): number {
    return this.active.size === 0 ? 0 : Math.max(0, Math.round((this.nextStart - this.backend.now()) * 1000));
  }

  /** Pauses heard inside replies since the queue was made. */
  gaps(): PlaybackGaps {
    return { count: this.gapCount, maxMs: Math.round(this.gapMaxSeconds * 1000) };
  }

  private playedSeconds(stretches: Stretch[], now: number): number {
    let played = 0;
    for (const stretch of stretches) played += Math.max(0, Math.min(now - stretch.startsAt, stretch.durationSeconds));
    return played;
  }

  private becomeIdle(): void {
    const waiters = this.waiters;
    this.waiters = [];
    for (const resolve of waiters) resolve();
    this.onPlayingChange?.(false);
  }
}
