import { Pcm16Chunker, StreamResampler, floatToPcm16, rms } from "./pcm";

/** Browser microphone capture: AudioWorklet → 24 kHz mono PCM16 in 100 ms chunks. */

export const TARGET_RATE = 24000;
export const CHUNK_SAMPLES = TARGET_RATE / 10;

export type MicError = "denied" | "unavailable" | "unsupported";

export interface MicCaptureOptions {
  onChunk(pcm: Int16Array): void;
  /** Input level 0 to 1, about fifty times a second. */
  onLevel?(level: number): void;
  /** Length of the pieces handed to onChunk, in milliseconds; 100 unless set. */
  pieceMs?: number;
  /** Called once, when the first real sound arrives. A blocked or muted device only ever sends zeros. */
  onSignal?(): void;
}

export class MicCapture {
  private context: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private node: AudioWorkletNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;

  private readonly options: MicCaptureOptions;

  constructor(options: MicCaptureOptions) {
    this.options = options;
  }

  /** True once any sound at all has come from the microphone. */
  heardSignal = false;
  /** The loudest block so far (raw level, 0 to 1) and how many blocks have arrived. For diagnostics. */
  peak = 0;
  blocks = 0;
  /** The browser's own words when the microphone could not be opened. For diagnostics. */
  failure: { name: string; message: string } | null = null;

  /** Technical facts about the capture, without the device's name (it can contain a person's name). */
  diagnostics(): Record<string, string | number | boolean | null> {
    const track = this.stream?.getAudioTracks()[0];
    const settings = track?.getSettings();
    const label = (track?.label ?? "").toLowerCase();
    const kind = !track ? "none" : /airpods|bluetooth|buds|headset|hands-free/.test(label) ? "bluetooth" : /built-in|macbook|internal|default/.test(label) ? "built-in" : /usb|webcam|camera/.test(label) ? "usb" : /virtual|blackhole|loopback|aggregate|zoom|teams|krisp|soundflower/.test(label) ? "virtual" : "other";
    return {
      device_kind: kind,
      track_muted: track?.muted ?? null,
      track_state: track?.readyState ?? null,
      track_rate: settings?.sampleRate ?? null,
      echo_cancellation: settings?.echoCancellation ?? null,
      context_state: this.context?.state ?? null,
      context_rate: this.context?.sampleRate ?? null,
      heard_signal: this.heardSignal,
      peak: Number(this.peak.toFixed(5)),
      blocks: this.blocks,
      error_name: this.failure?.name ?? null,
      error_message: this.failure?.message ?? null,
    };
  }

  /** The name of the microphone in use, as the browser reports it. */
  get label(): string {
    return this.stream?.getAudioTracks()[0]?.label ?? "";
  }

  /** Asks for the microphone and starts capturing. Throws a MicError string on failure. Call it from the click itself. */
  async start(): Promise<void> {
    if (this.context) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof AudioWorkletNode === "undefined" || typeof AudioContext === "undefined") {
      throw "unsupported" satisfies MicError;
    }
    // Created and started before the permission question, while the click still counts as a user action.
    // Safari and iPhone browsers keep an audio engine that is created later switched off, with no error.
    const context = new AudioContext();
    void context.resume().catch(() => undefined);

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
    } catch (error) {
      void context.close();
      this.failure = { name: error instanceof Error ? error.name : "unknown", message: error instanceof Error ? error.message : String(error) };
      const name = error instanceof DOMException ? error.name : "";
      throw (name === "NotAllowedError" || name === "SecurityError" ? "denied" : "unavailable") satisfies MicError;
    }

    try {
      await context.audioWorklet.addModule("/worklets/capture-processor.js");
    } catch (error) {
      for (const track of stream.getTracks()) track.stop();
      void context.close();
      this.failure = { name: "WorkletLoadError", message: error instanceof Error ? error.message : String(error) };
      throw "unsupported" satisfies MicError;
    }
    const source = context.createMediaStreamSource(stream);
    const node = new AudioWorkletNode(context, "capture-processor", { numberOfInputs: 1, numberOfOutputs: 0 });

    const resampler = new StreamResampler(context.sampleRate, TARGET_RATE);
    const chunker = new Pcm16Chunker(this.options.pieceMs ? Math.round((TARGET_RATE * this.options.pieceMs) / 1000) : CHUNK_SAMPLES);
    node.port.onmessage = (event: MessageEvent<Float32Array>) => {
      const block = event.data;
      const loudness = rms(block);
      this.blocks += 1;
      if (loudness > this.peak) this.peak = loudness;
      if (!this.heardSignal && loudness > 1e-5) {
        this.heardSignal = true;
        this.options.onSignal?.();
      }
      this.options.onLevel?.(Math.min(1, rms(block) * 4));
      for (const chunk of chunker.push(floatToPcm16(resampler.process(block)))) this.options.onChunk(chunk);
    };
    source.connect(node);
    // Not awaited: a browser that refuses to start the engine must not hang the call.
    if (context.state === "suspended") void context.resume().catch(() => undefined);

    this.context = context;
    this.stream = stream;
    this.source = source;
    this.node = node;
  }

  /** Resumes capture after the tab comes back to the foreground. */
  async resume(): Promise<void> {
    if (this.context?.state === "suspended") await this.context.resume();
  }

  stop(): void {
    this.node?.port.close();
    this.node?.disconnect();
    this.source?.disconnect();
    for (const track of this.stream?.getTracks() ?? []) track.stop();
    void this.context?.close();
    this.context = null;
    this.stream = null;
    this.node = null;
    this.source = null;
    this.options.onLevel?.(0);
  }
}
