/**
 * The ringing sound a caller hears while a call connects, so the two or three seconds
 * before the assistant speaks feel like a phone call being placed and not like a wait.
 * Uses the Indian ringback tone: 400 Hz with a 25 Hz warble, two short bursts, then a pause.
 */
export class Ringback {
  private context: AudioContext | null = null;
  private timer: number | null = null;

  /** True while the ring is sounding. */
  get ringing(): boolean {
    return this.context !== null;
  }

  /** Must be called from a click or tap, like any audio. Safe to call when already ringing. */
  start(): void {
    if (this.context || typeof window === "undefined") return;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    try {
      const context = new Ctor();
      this.context = context;
      void context.resume();
      const ring = (): void => {
        if (this.context !== context) return;
        const at = context.currentTime + 0.02;
        this.burst(context, at, 0.4);
        this.burst(context, at + 0.6, 0.4);
      };
      ring();
      this.timer = window.setInterval(ring, 3000);
    } catch {
      this.stop();
    }
  }

  /** Stops at once, with a very short fade so there is no click. */
  stop(): void {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    const context = this.context;
    this.context = null;
    if (context) window.setTimeout(() => void context.close().catch(() => undefined), 60);
  }

  private burst(context: AudioContext, at: number, seconds: number): void {
    const tone = context.createOscillator();
    const warble = context.createOscillator();
    const warbleDepth = context.createGain();
    const level = context.createGain();
    tone.frequency.value = 400;
    warble.frequency.value = 25;
    warbleDepth.gain.value = 0.02;
    // Quiet on purpose: it sits under the assistant's first words if they overlap.
    level.gain.setValueAtTime(0, at);
    level.gain.linearRampToValueAtTime(0.04, at + 0.03);
    level.gain.setValueAtTime(0.04, at + seconds - 0.03);
    level.gain.linearRampToValueAtTime(0, at + seconds);
    warble.connect(warbleDepth).connect(level.gain);
    tone.connect(level).connect(context.destination);
    tone.start(at);
    warble.start(at);
    tone.stop(at + seconds);
    warble.stop(at + seconds);
  }
}
