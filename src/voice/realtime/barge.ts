/**
 * The first moment of an interruption, noticed here in the browser.
 *
 * The voice service decides that the visitor has started to speak, and only then is the
 * assistant's voice cut. Measured 15 Dec 2026: that takes about a second from the visitor's
 * first sound, and for that second the assistant talks over them. The microphone level is
 * known here at once, so after a short stretch of steady sound the assistant's voice is
 * lowered straight away. When the voice service confirms, the voice is cut as before; when
 * it does not (a cough, a door), the voice comes back up and nothing of the reply is lost.
 *
 * Only the loudness is touched. Whether the visitor's turn has begun or ended is still the
 * voice service's decision: it offers no setting for that, and none is invented here.
 */

export interface BargeOptions {
  /** Microphone level (0 to 1) that counts as the visitor's voice. */
  level?: number;
  /** How long the level must hold before the assistant's voice is lowered. */
  afterMs?: number;
  /** A dip shorter than this does not end the stretch of sound. */
  dipMs?: number;
  /** With no confirmation after this long, the voice comes back up. */
  holdMs?: number;
  /** After a lowering that was not confirmed, how long before the voice may be lowered again (steady noise must not make it pump). */
  restMs?: number;
}

export class BargeDetector {
  private readonly level: number;
  private readonly afterMs: number;
  private readonly dipMs: number;
  private readonly holdMs: number;
  private readonly restMs: number;
  private restUntil = 0;
  private runStart: number | null = null;
  private lastLoud = 0;
  private duckedAt: number | null = null;

  constructor(options: BargeOptions = {}) {
    this.level = options.level ?? 0.2;
    this.afterMs = options.afterMs ?? 180;
    this.dipMs = options.dipMs ?? 100;
    this.holdMs = options.holdMs ?? 1500;
    this.restMs = options.restMs ?? 6000;
  }

  /**
   * One reading of the microphone level. Answers "lower" when the assistant's voice should
   * drop now, "restore" when it should come back, otherwise null.
   */
  feed(level: number, now: number, assistantSpeaking: boolean): "lower" | "restore" | null {
    if (this.duckedAt !== null && (now - this.duckedAt >= this.holdMs || !assistantSpeaking)) {
      if (assistantSpeaking) this.restUntil = now + this.restMs;
      this.duckedAt = null;
      this.runStart = null;
      return "restore";
    }
    if (level >= this.level) {
      this.runStart ??= now;
      this.lastLoud = now;
      if (this.duckedAt === null && assistantSpeaking && now >= this.restUntil && now - this.runStart >= this.afterMs) {
        this.duckedAt = now;
        return "lower";
      }
    } else if (this.runStart !== null && now - this.lastLoud > this.dipMs) {
      this.runStart = null;
    }
    return null;
  }

  /** When the current stretch of sound began, or null. */
  onset(): number | null {
    return this.runStart;
  }

  /** The voice was cut, or the call ended: start afresh. True when the voice was lowered and must be brought back. */
  reset(): boolean {
    const lowered = this.duckedAt !== null;
    this.duckedAt = null;
    this.runStart = null;
    return lowered;
  }
}
