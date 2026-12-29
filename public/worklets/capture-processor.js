/**
 * Microphone capture. Runs on the audio thread, gathers the 128-frame render blocks
 * into ~20 ms batches and posts them to the page, which resamples to 24 kHz PCM16.
 */
class CaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.batchSize = Math.max(128, Math.round(sampleRate / 50));
    this.buffer = new Float32Array(this.batchSize);
    this.filled = 0;
  }

  process(inputs) {
    const channel = inputs[0] && inputs[0][0];
    if (!channel) return true;
    let offset = 0;
    while (offset < channel.length) {
      const count = Math.min(channel.length - offset, this.batchSize - this.filled);
      this.buffer.set(channel.subarray(offset, offset + count), this.filled);
      this.filled += count;
      offset += count;
      if (this.filled === this.batchSize) {
        const out = this.buffer;
        this.port.postMessage(out, [out.buffer]);
        this.buffer = new Float32Array(this.batchSize);
        this.filled = 0;
      }
    }
    return true;
  }
}

registerProcessor("capture-processor", CaptureProcessor);
