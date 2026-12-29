/** PCM helpers. The API speaks 16-bit little-endian mono; the browser speaks Float32. */

export function floatToPcm16(input: Float32Array): Int16Array {
  const out = new Int16Array(input.length);
  for (let i = 0; i < input.length; i += 1) {
    const s = Math.max(-1, Math.min(1, input[i] ?? 0));
    out[i] = s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff);
  }
  return out;
}

export function pcm16ToFloat(input: Int16Array): Float32Array {
  const out = new Float32Array(input.length);
  for (let i = 0; i < input.length; i += 1) out[i] = (input[i] ?? 0) / 0x8000;
  return out;
}

/** Little-endian bytes of the samples, whatever the host byte order. */
export function pcm16ToBytes(pcm: Int16Array): Uint8Array {
  const bytes = new Uint8Array(pcm.length * 2);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < pcm.length; i += 1) view.setInt16(i * 2, pcm[i] ?? 0, true);
  return bytes;
}

export function bytesToPcm16(bytes: Uint8Array): Int16Array {
  const samples = Math.floor(bytes.byteLength / 2);
  const view = new DataView(bytes.buffer, bytes.byteOffset, samples * 2);
  const out = new Int16Array(samples);
  for (let i = 0; i < samples; i += 1) out[i] = view.getInt16(i * 2, true);
  return out;
}

const BASE64_CHUNK = 0x8000;

export function pcm16ToBase64(pcm: Int16Array): string {
  const bytes = pcm16ToBytes(pcm);
  let binary = "";
  for (let i = 0; i < bytes.length; i += BASE64_CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + BASE64_CHUNK));
  }
  return btoa(binary);
}

export function base64ToPcm16(base64: string): Int16Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytesToPcm16(bytes);
}

/** Root-mean-square level, 0 to 1. */
export function rms(samples: Float32Array | Int16Array): number {
  if (samples.length === 0) return 0;
  const scale = samples instanceof Int16Array ? 1 / 0x8000 : 1;
  let sum = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const s = (samples[i] ?? 0) * scale;
    sum += s * s;
  }
  return Math.sqrt(sum / samples.length);
}

/**
 * Streaming sample-rate converter. Downsampling averages over each output sample's
 * span of input (which also low-pass filters it); upsampling interpolates linearly.
 * Feed it consecutive blocks; it carries the fractional position between calls.
 */
export class StreamResampler {
  private readonly ratio: number;
  private tail: Float32Array = new Float32Array(0);
  private position = 0;

  readonly inputRate: number;
  readonly outputRate: number;

  constructor(inputRate: number, outputRate: number) {
    this.inputRate = inputRate;
    this.outputRate = outputRate;
    if (inputRate <= 0 || outputRate <= 0) throw new Error("Sample rates must be positive");
    this.ratio = inputRate / outputRate;
  }

  process(input: Float32Array): Float32Array {
    if (this.ratio === 1) return input;
    const buffer = new Float32Array(this.tail.length + input.length);
    buffer.set(this.tail, 0);
    buffer.set(input, this.tail.length);

    const out: number[] = [];
    if (this.ratio > 1) {
      while (this.position + this.ratio <= buffer.length) {
        const start = this.position;
        const end = start + this.ratio;
        let sum = 0;
        for (let j = Math.floor(start); j < Math.ceil(end); j += 1) {
          const overlap = Math.min(end, j + 1) - Math.max(start, j);
          sum += (buffer[j] ?? 0) * overlap;
        }
        out.push(sum / this.ratio);
        this.position = end;
      }
    } else {
      while (this.position + 1 < buffer.length) {
        const i = Math.floor(this.position);
        const frac = this.position - i;
        out.push((buffer[i] ?? 0) * (1 - frac) + (buffer[i + 1] ?? 0) * frac);
        this.position += this.ratio;
      }
    }

    const consumed = Math.min(Math.floor(this.position), buffer.length);
    this.tail = buffer.slice(consumed);
    this.position -= consumed;
    return Float32Array.from(out);
  }

  reset(): void {
    this.tail = new Float32Array(0);
    this.position = 0;
  }
}

/** Collects samples and hands them out in fixed-size chunks (100 ms at 24 kHz = 2400 samples). */
export class Pcm16Chunker {
  private buffer: Int16Array;
  private length = 0;

  readonly chunkSamples: number;

  constructor(chunkSamples: number) {
    this.chunkSamples = chunkSamples;
    this.buffer = new Int16Array(chunkSamples * 4);
  }

  push(samples: Int16Array): Int16Array[] {
    if (this.length + samples.length > this.buffer.length) {
      const grown = new Int16Array(Math.max(this.buffer.length * 2, this.length + samples.length));
      grown.set(this.buffer.subarray(0, this.length));
      this.buffer = grown;
    }
    this.buffer.set(samples, this.length);
    this.length += samples.length;

    const chunks: Int16Array[] = [];
    let offset = 0;
    while (this.length - offset >= this.chunkSamples) {
      chunks.push(this.buffer.slice(offset, offset + this.chunkSamples));
      offset += this.chunkSamples;
    }
    if (offset > 0) {
      this.buffer.copyWithin(0, offset, this.length);
      this.length -= offset;
    }
    return chunks;
  }

  /** Returns whatever is left, shorter than one chunk. */
  flush(): Int16Array | null {
    if (this.length === 0) return null;
    const rest = this.buffer.slice(0, this.length);
    this.length = 0;
    return rest;
  }
}
