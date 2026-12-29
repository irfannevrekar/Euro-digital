import { stripCues } from "./cues";
import type { CutItem, StopResult } from "./playback";

/**
 * Speaks the assistant's reply with a separate speech engine (ElevenLabs) instead of the
 * audio the xAI voice service produces.
 *
 * xAI always sends its own audio (it has no text-only mode, tested 11 Dec 2026), so that
 * audio is kept aside, not played. The reply's text, which arrives well ahead of it, is cut
 * into speakable pieces; each piece is fetched as speech and the pieces are played in order.
 * If the speech engine fails before anything of a reply was heard, the xAI audio that was
 * kept aside is played instead for that reply, so a call never goes silent; after three such
 * replies in a row the rest of the call stays on the xAI voice. That other voice is a
 * different person with a different accent, so it is the last resort: a reply that is only
 * slow is waited for (see firstPieceWaitMs), and the request itself is sent a second way
 * when the first is slow to answer (see audio-out.ts).
 *
 * No browser APIs: fetching and playing are passed in, which lets this be tested with fakes.
 */

export interface SpeechPlayer {
  enqueue(pcm: Int16Array, itemId: string): void;
  stop(): StopResult;
  waitForPlaybackComplete(): Promise<void>;
  isPlaying(): boolean;
  /** How much of a reply's sound has been heard so far, in milliseconds. */
  playedMs?(itemId: string): number;
}

/** Gets the speech for one piece of text as raw 16-bit PCM, in pieces as it is generated. */
export type SpeechFetcher = (text: string, previousText: string, signal: AbortSignal) => Promise<AsyncIterable<Uint8Array>>;

export interface TextSpeechOptions {
  player: SpeechPlayer;
  fetchSpeech: SpeechFetcher;
  sampleRate?: number;
  now?: () => number;
  /**
   * Longest wait for the speech of a reply's first piece to begin arriving. After it the
   * reply is played from the xAI audio that was kept aside, in the xAI voice. Normal is about
   * 0.3 s, and up to 0.8 s on a slow connection. The limit was 2 s until 15 Dec 2026: in the
   * owner's test call four of thirteen replies passed it and were heard in the other voice
   * ("the voices are changing mid conversation"). It is 4 s now, and the request is sent a
   * second way after 0.9 s, so the other voice is heard only when the speech engine cannot
   * be reached at all.
   */
  firstPieceWaitMs?: number;
  /**
   * Longest wait for a reply's first sentence to end (default SENTENCE_WAIT_MS). 0 brings
   * back the earlier way: speech starts from the first three words and joins the rest on.
   */
  sentenceWaitMs?: number;
}

/**
 * Longest wait for a reply's first sentence to end before its first words are spoken anyway.
 * On 117 recorded replies the first sentence was complete within 0.9 s of the first text in
 * three out of four, and the typical wait is 0.7 s longer than cutting at the first words.
 */
export const SENTENCE_WAIT_MS = 900;

export interface SpeechStats {
  /** Replies spoken by the speech engine. */
  replies: number;
  /** Per reply: milliseconds from its first text to its first sound. */
  firstSoundMs: number[];
  /** Per turn: milliseconds from the end of the visitor's turn to the first sound of the answer. */
  turnToSoundMs: number[];
  failures: number;
  /** Why the last failure happened and where: a short code such as "first stalled" or "later 429". */
  lastFailure: string | null;
  /** True once the call has fallen back to the xAI voice. */
  fallback: boolean;
}

/** One piece of a reply's text, in the order it is spoken. */
interface Part {
  chars: number;
  /** Sound queued for it so far. */
  ms: number;
  /** All its sound has been queued (or it has none: a mood cue alone). */
  done: boolean;
  /** Its speech could not be fetched. */
  lost: boolean;
}

interface Item {
  /** Text received and not yet sent to be spoken. */
  buffer: string;
  /** All the text of the reply received so far. */
  text: string;
  /** The pieces the text was cut into, in order. Together they are the text minus `buffer`. */
  parts: Part[];
  /** Pieces sent to be spoken. */
  pieces: number;
  /** Requests for this reply's speech that have not finished. */
  open: number;
  ended: boolean;
  /** The xAI audio for this reply, kept in case the speech engine fails. */
  serverPcm: Int16Array[];
  serverMs: number;
  /** Requests for this reply's speech that are still open. */
  aborts: Set<AbortController>;
  /** True when this reply is being played from the xAI audio. */
  fromServer: boolean;
  firstTextAt: number;
  heard: boolean;
  /** Runs out when the first sentence is slow to end. */
  sentenceTimer?: ReturnType<typeof setTimeout>;
  /** True once that wait has run out: the first piece is then cut from the words so far. */
  cutEarly: boolean;
}

const STRONG = "।.!?…";
const WEAK = ",;:—–";

/** Words that can be spoken: a mood cue or a lone "…" is not one. */
function words(text: string): number {
  return stripCues(text).split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
}

/**
 * Takes the next speakable piece off the front of `buffer`, or returns null to wait for more.
 *
 * The first piece of a reply decides how long the visitor waits, so it is taken from the
 * first words that arrive: up to the last pause in them (two words are enough), or, with no
 * pause yet, up to the last whole word once there are three. Measured on real calls on
 * 11 Dec 2026, waiting for a full sentence there added 0.7 to 1.1 s to every reply.
 *
 * Later pieces end where a sentence ends, which keeps the intonation whole; they are fetched
 * while the first one plays. A long run without a full stop is cut at a comma.
 */
export function takePiece(buffer: string, first: boolean): { piece: string; rest: string } | null {
  if (first) return takeFirst(buffer);
  for (let index = 0; index < buffer.length; index += 1) {
    const char = buffer[index]!;
    const strong = STRONG.includes(char);
    if (!strong && !WEAK.includes(char)) continue;
    const next = buffer[index + 1];
    // The boundary must be followed by a space: "1,499" and "v2.5" are not sentence ends,
    // and the end of the buffer may still be the middle of "…" or of a number.
    if (next === undefined || !/\s/.test(next)) continue;
    const piece = buffer.slice(0, index + 1);
    if (words(piece) >= (strong ? 4 : 12)) return { piece, rest: buffer.slice(index + 1) };
  }
  return null;
}

/**
 * Whole sentences: everything up to the last sentence end in `buffer`, or null when no
 * sentence has ended yet. Finished sentences go to the speech engine together, because a
 * line spoken in one go sounds more like a person than the same line joined from pieces
 * (the owner's blind listening test of 15 Dec 2026: 4.5 against 3.8 out of 5).
 * `limit` keeps a piece under what one request may carry.
 */
export function takeSentences(buffer: string, minWords = 2, limit = 500): { piece: string; rest: string } | null {
  const end = buffer.trimEnd().length;
  for (let index = Math.min(end, limit) - 1; index > 0; index -= 1) {
    if (!STRONG.includes(buffer[index]!)) continue;
    const next = buffer[index + 1];
    // As in takeFirst: a space must follow, or it is the last thing to have arrived and
    // does not follow a digit ("1." may be the start of "1.5").
    const atEnd = index === end - 1 && !/\d/.test(buffer[index - 1]!);
    if (!atEnd && (next === undefined || !/\s/.test(next))) continue;
    const piece = buffer.slice(0, index + 1);
    if (words(piece) >= minWords) return { piece, rest: buffer.slice(index + 1) };
  }
  return null;
}

function takeFirst(buffer: string): { piece: string; rest: string } | null {
  const end = buffer.trimEnd().length;
  for (let index = end - 1; index > 0; index -= 1) {
    const char = buffer[index]!;
    if (!STRONG.includes(char) && !WEAK.includes(char)) continue;
    const next = buffer[index + 1];
    // A pause counts when a space follows it, or when it is the last thing to have arrived
    // and does not follow a digit ("1," may be the start of "1,499").
    const atEnd = index === end - 1 && !/\d/.test(buffer[index - 1]!);
    if (!atEnd && (next === undefined || !/\s/.test(next))) continue;
    const piece = buffer.slice(0, index + 1);
    if (words(piece) >= 2) return { piece, rest: buffer.slice(index + 1) };
  }
  // No pause yet: everything up to the last space, because the last word may be unfinished.
  const space = buffer.slice(0, end).search(/\s+\S*$/);
  if (space > 0 && words(buffer.slice(0, space)) >= 3) return { piece: buffer.slice(0, space), rest: buffer.slice(space) };
  return null;
}

/** How many characters of a reply were heard, given how many milliseconds of its sound were. */
function heardChars(parts: Part[], playedMs: number): number {
  let left = playedMs;
  let chars = 0;
  for (const part of parts) {
    if (part.ms <= 0) {
      // No sound yet: nothing after it has been heard either. No sound at all: skip it.
      if (!part.done) break;
      if (!part.lost) chars += part.chars;
      continue;
    }
    if (part.done && left >= part.ms - 5) {
      chars += part.chars;
      left -= part.ms;
      continue;
    }
    // Inside this piece. While its sound is still arriving its full length is not known.
    chars += part.chars * Math.min(part.done ? 1 : 0.95, left / part.ms);
    break;
  }
  return chars;
}

/** The first `chars` characters of a reply, back to the last whole word. */
function heardWords(text: string, chars: number): string {
  if (chars >= text.length) return text.trim();
  const cut = text.slice(0, chars);
  if (/\s/.test(text[chars] ?? " ")) return cut.trim();
  const space = cut.search(/\s+\S*$/);
  return space > 0 ? cut.slice(0, space).trim() : "";
}

export class TextSpeech {
  private readonly player: SpeechPlayer;
  private readonly fetchSpeech: SpeechFetcher;
  private readonly sampleRate: number;
  private readonly now: () => number;
  private readonly firstPieceWaitMs: number;
  private readonly sentenceWaitMs: number;

  private items = new Map<string, Item>();
  private aborts = new Set<AbortController>();
  private tail: Promise<void> = Promise.resolve();
  private pending = 0;
  private generation = 0;
  private spokenBefore = "";
  private turnStartedAt: number | null = null;
  private waiters: (() => void)[] = [];
  /**
   * Replies in a row that the speech engine failed to speak. Three means it is really down
   * and the rest of the call stays on the xAI voice. It used to be two failures of any kind,
   * and one ten-second network stall put a whole call on the other voice.
   */
  private failuresInARow = 0;
  private stats: SpeechStats = { replies: 0, firstSoundMs: [], turnToSoundMs: [], failures: 0, lastFailure: null, fallback: false };

  constructor(options: TextSpeechOptions) {
    this.player = options.player;
    this.fetchSpeech = options.fetchSpeech;
    this.sampleRate = options.sampleRate ?? 24000;
    this.now = options.now ?? Date.now;
    this.firstPieceWaitMs = options.firstPieceWaitMs ?? 4000;
    this.sentenceWaitMs = options.sentenceWaitMs ?? SENTENCE_WAIT_MS;
  }

  get statistics(): SpeechStats {
    return { ...this.stats, firstSoundMs: [...this.stats.firstSoundMs], turnToSoundMs: [...this.stats.turnToSoundMs] };
  }

  /** The visitor's turn ended at `at`: the next first sound is timed from there. */
  markTurn(at: number): void {
    this.turnStartedAt = at;
  }

  /** Audio from the xAI voice service for a reply: kept aside, or played when on the fallback. */
  serverAudio(pcm: Int16Array, itemId: string): void {
    const item = this.item(itemId);
    if (this.stats.fallback || item.fromServer) {
      item.fromServer = true;
      this.player.enqueue(pcm, itemId);
      return;
    }
    item.serverPcm.push(pcm);
    item.serverMs += (pcm.length / this.sampleRate) * 1000;
  }

  /** More text of a reply. */
  add(itemId: string, delta: string): void {
    if (this.stats.fallback || !delta) return;
    const item = this.item(itemId);
    if (item.fromServer) return;
    item.buffer += delta;
    item.text += delta;
    this.cut(itemId, item);
    if (this.sentenceWaitMs > 0 && item.pieces === 0 && !item.cutEarly && item.sentenceTimer === undefined) {
      item.sentenceTimer = setTimeout(() => {
        item.sentenceTimer = undefined;
        // The reply may have been interrupted or finished while this waited.
        if (this.items.get(itemId) !== item || item.ended || item.pieces > 0) return;
        item.cutEarly = true;
        this.cut(itemId, item);
      }, this.sentenceWaitMs);
    }
  }

  /** Sends to be spoken whatever of the reply's text is ready. */
  private cut(itemId: string, item: Item): void {
    for (;;) {
      const first = item.pieces === 0;
      let piece: { piece: string; rest: string } | null;
      if (this.sentenceWaitMs <= 0) piece = takePiece(item.buffer, first);
      else if (first) piece = takeSentences(item.buffer) ?? (item.cutEarly ? takePiece(item.buffer, true) : null);
      else piece = takeSentences(item.buffer, 4) ?? takePiece(item.buffer, false);
      if (!piece) return;
      item.buffer = piece.rest;
      this.speak(itemId, item, piece.piece);
    }
  }

  /** The reply's text is complete: speak whatever is left. Without an id, ends every open reply. */
  end(itemId?: string): void {
    for (const [id, item] of this.items) {
      if (itemId !== undefined && id !== itemId) continue;
      if (item.ended) continue;
      item.ended = true;
      clearTimeout(item.sentenceTimer);
      const rest = item.buffer;
      item.buffer = "";
      if (rest.trim() && !item.fromServer && !this.stats.fallback) this.speak(id, item, rest);
    }
    this.settle();
  }

  /**
   * How far the voice is into a reply: the share of its text that has been heard, 0 to 1.
   * Null when this engine is not the one speaking it (the reply is unknown here, or is
   * being played from the xAI audio). The text of a reply arrives seconds before its sound,
   * so a caption that follows the voice needs this.
   */
  progress(itemId: string): number | null {
    const item = this.items.get(itemId);
    if (!item || item.fromServer || item.text.length === 0 || !this.player.playedMs) return null;
    return Math.min(1, heardChars(item.parts, this.player.playedMs(itemId)) / item.text.length);
  }

  /** True while there is text waiting to be spoken, speech on its way, or sound playing. */
  busy(): boolean {
    if (this.pending > 0 || this.player.isPlaying()) return true;
    for (const item of this.items.values()) if (!item.ended && item.buffer.trim() && !item.fromServer) return true;
    return false;
  }

  waitForPlaybackComplete(): Promise<void> {
    if (!this.busy()) return Promise.resolve();
    return new Promise((resolve) => {
      this.waiters.push(resolve);
      // Nothing may be left to fetch, only sound still playing: then no later step would
      // release this waiter, and whoever waits (the client, after a page was shown) sat out
      // its whole thirty-second limit. Found 15 Dec 2026: "stuck on Showing you".
      this.settle();
    });
  }

  /**
   * Barge-in: drops everything and reports, for every reply that was cut short, how much of
   * it was heard: as a position in the xAI audio of that reply, because that is what the
   * server is told, and as the words themselves, for the captions. A reply that had already
   * been heard to its end is not in the list: its text stays as it is.
   */
  stop(): StopResult {
    this.generation += 1;
    for (const abort of this.aborts) abort.abort();
    this.aborts.clear();
    this.pending = 0;
    this.tail = Promise.resolve();
    const stopped = this.player.stop();
    const inPlayer = new Map((stopped.items ?? (stopped.itemId ? [{ itemId: stopped.itemId, playedMs: stopped.playedMs }] : [])).map((entry) => [entry.itemId, entry]));
    const cut: CutItem[] = [];
    for (const [itemId, item] of this.items) {
      clearTimeout(item.sentenceTimer);
      const playing = inPlayer.get(itemId);
      if (item.fromServer) {
        // Played from the xAI audio itself: the player's own count is the position.
        if (playing) cut.push({ itemId, playedMs: playing.playedMs });
        continue;
      }
      // Everything this reply was ever going to play has been played: it was not cut.
      if (!playing && item.ended && item.open === 0 && !item.buffer.trim()) continue;
      if (item.text.length === 0) continue;
      const queuedMs = item.parts.reduce((sum, part) => sum + part.ms, 0);
      const heard = Math.min(item.text.length, heardChars(item.parts, playing ? playing.playedMs : queuedMs));
      cut.push({ itemId, playedMs: Math.round((heard / item.text.length) * item.serverMs), heardText: heardWords(item.text, Math.round(heard)) });
    }
    this.items.clear();
    this.release();
    return { itemId: cut[0]?.itemId ?? null, playedMs: cut[0]?.playedMs ?? 0, items: cut };
  }

  private item(itemId: string): Item {
    let item = this.items.get(itemId);
    if (!item) {
      item = { buffer: "", text: "", parts: [], pieces: 0, open: 0, ended: false, serverPcm: [], serverMs: 0, aborts: new Set(), fromServer: false, firstTextAt: this.now(), heard: false, cutEarly: false };
      this.items.set(itemId, item);
      // Only the newest replies are kept: an old one has been heard in full.
      if (this.items.size > 6) this.items.delete(this.items.keys().next().value as string);
    }
    return item;
  }

  private speak(itemId: string, item: Item, piece: string): void {
    const text = piece.trim();
    const part: Part = { chars: piece.length, ms: 0, done: false, lost: false };
    item.parts.push(part);
    // A mood cue with no words (left over at the end of a reply) cannot be spoken: the
    // speech engine refuses text that is empty once its tags are removed.
    if (words(text) === 0) {
      part.done = true;
      return;
    }
    const generation = this.generation;
    const abort = new AbortController();
    this.aborts.add(abort);
    const first = item.pieces === 0;
    item.pieces += 1;
    item.open += 1;
    this.pending += 1;
    const previous = this.spokenBefore;
    this.spokenBefore = `${previous} ${text}`.slice(-300);
    // Fetched at once, played in order: the next piece is usually ready before this one ends.
    item.aborts.add(abort);
    const speech = this.fetchSpeech(text, previous, abort.signal);
    speech.catch(() => undefined);
    // The first piece decides how long the visitor waits, so its wait is limited.
    let slow: ReturnType<typeof setTimeout> | undefined;
    const ready = !first
      ? speech
      : Promise.race([
          speech,
          new Promise<never>((_resolve, reject) => {
            slow = setTimeout(() => reject(new Error("slow")), this.firstPieceWaitMs);
          }),
        ]).finally(() => clearTimeout(slow));
    ready.catch(() => undefined);
    this.tail = this.tail
      .then(async () => {
        if (generation !== this.generation) return;
        // This reply is already being played from the xAI audio: nothing more to fetch for it.
        if (item.fromServer) return;
        let odd: number | null = null;
        let any = false;
        try {
          for await (const bytes of await ready) {
            if (generation !== this.generation) return;
            if (item.fromServer) return;
            // A sample is two bytes and the stream may be cut between them.
            let data = bytes;
            if (odd !== null) {
              data = new Uint8Array(bytes.length + 1);
              data[0] = odd;
              data.set(bytes, 1);
              odd = null;
            }
            if (data.length % 2 === 1) {
              odd = data[data.length - 1]!;
              data = data.subarray(0, data.length - 1);
            }
            if (data.length === 0) continue;
            const pcm = new Int16Array(data.length / 2);
            const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
            for (let index = 0; index < pcm.length; index += 1) pcm[index] = view.getInt16(index * 2, true);
            if (!item.heard) {
              item.heard = true;
              this.failuresInARow = 0;
              this.stats.replies += 1;
              this.stats.firstSoundMs.push(this.now() - item.firstTextAt);
              if (this.turnStartedAt !== null) {
                this.stats.turnToSoundMs.push(this.now() - this.turnStartedAt);
                this.turnStartedAt = null;
              }
            }
            any = true;
            part.ms += (pcm.length / this.sampleRate) * 1000;
            this.player.enqueue(pcm, itemId);
          }
          if (!any) throw new Error("no audio");
          part.done = true;
        } catch (error) {
          if (generation !== this.generation) return;
          part.done = true;
          part.lost = true;
          if (item.fromServer) return;
          this.stats.failures += 1;
          const reason = error instanceof Error ? error.message.replace(/^speech /, "") : "error";
          this.stats.lastFailure = `${first ? "first" : "later"} ${any ? "midway " : ""}${reason}`.replace(/[^a-z0-9 ]/gi, "").slice(0, 40);
          // If nothing of this reply has been heard yet, play the audio that was kept aside,
          // so the visitor still gets the whole answer. After three such replies in a row the
          // rest of the call stays on the xAI voice.
          this.failuresInARow += 1;
          if (this.failuresInARow >= 3) this.stats.fallback = true;
          if (first && !any) {
            item.fromServer = true;
            // The other pieces of this reply are not needed any more, and must not be waited for.
            for (const other of item.aborts) other.abort();
            for (const pcm of item.serverPcm) this.player.enqueue(pcm, itemId);
            item.serverPcm = [];
          }
        }
      })
      .finally(() => {
        this.aborts.delete(abort);
        item.aborts.delete(abort);
        item.open = Math.max(0, item.open - 1);
        if (generation !== this.generation) return;
        this.pending = Math.max(0, this.pending - 1);
        this.settle();
      });
  }

  /** Resolves the waiters once everything queued has been heard. */
  private settle(): void {
    if (this.waiters.length === 0 || this.pending > 0) return;
    const generation = this.generation;
    void this.player.waitForPlaybackComplete().then(() => {
      if (generation !== this.generation) return;
      if (this.busy()) return;
      this.release();
    });
  }

  private release(): void {
    const waiters = this.waiters;
    this.waiters = [];
    for (const resolve of waiters) resolve();
  }
}
