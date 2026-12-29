/**
 * Development-only helpers for the voice benchmark: a direct connection to the xAI realtime
 * voice API (no browser, no website code in the audio path), so what is recorded is exactly
 * the audio Grok produced. Never imported by the website.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { typedForAssistant } from "../src/voice/realtime/typed-note.ts";

export const BENCH_DIR = dirname(fileURLToPath(import.meta.url));
export const OUT_DIR = join(BENCH_DIR, "out");
export const RATE = 24000;
const WS_URL = "wss://api.x.ai/v1/realtime?model=grok-voice-3.0";

export function apiKey(): string {
  if (process.env.XAI_API_KEY) return process.env.XAI_API_KEY;
  const file = readFileSync(join(BENCH_DIR, "..", ".env.local"), "utf8");
  const match = /^XAI_API_KEY=(.+)$/m.exec(file);
  if (!match) throw new Error("XAI_API_KEY is missing from .env.local");
  return match[1]!.trim().replace(/^["']|["']$/g, "");
}

/** Removes anything that looks like a key from text before it is printed. */
export const hide = (text: string): string => text.replace(/xai-[A-Za-z0-9]{20,}/g, "[key hidden]");

export function wav(pcm: Int16Array, rate = RATE): Buffer {
  const header = Buffer.alloc(44);
  const bytes = pcm.length * 2;
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + bytes, 4);
  header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(rate, 24);
  header.writeUInt32LE(rate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(bytes, 40);
  return Buffer.concat([header, Buffer.from(pcm.buffer, pcm.byteOffset, bytes)]);
}

export function save(path: string, data: Buffer | string): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, data);
}

/** A visitor's line spoken by one of this Mac's Indian voices (Lekha: Hindi, Rishi: Indian English), as 24 kHz PCM. */
export function visitorSpeech(text: string, voice: "Lekha" | "Rishi" | "Tara" | "Aman"): Int16Array {
  const base = join(OUT_DIR, "_visitor", `${voice}-${Buffer.from(text).toString("base64url").slice(0, 24)}`);
  mkdirSync(dirname(base), { recursive: true });
  execFileSync("say", ["-v", voice, "-o", `${base}.aiff`, text]);
  execFileSync("afconvert", ["-f", "WAVE", "-d", `LEI16@${RATE}`, "-c", "1", `${base}.aiff`, `${base}.wav`]);
  const file = readFileSync(`${base}.wav`);
  const start = file.indexOf("data") + 8;
  return new Int16Array(file.buffer.slice(file.byteOffset + start, file.byteOffset + start + ((file.length - start) & ~1)));
}

export type Step =
  | { kind: "say"; id: string; text: string }
  | { kind: "visitor"; id: string; text: string; voice?: "Lekha" | "Rishi" | "Tara" | "Aman" }
  | { kind: "visitor_text"; id: string; text: string }
  /** A silent stage cue, then a reply: how the website asks for a greeting in the assistant's own words. */
  | { kind: "cue"; id: string; text: string }
  /** The visitor says nothing for this long: shows what the assistant does with silence. */
  | { kind: "silence"; id: string; seconds: number };

export interface TurnResult {
  id: string;
  kind: Step["kind"];
  visitor?: string;
  heardAs?: string;
  transcript: string;
  tools: string[];
  seconds: number;
  /** Milliseconds from the end of the visitor's audio (or from the request, for typed and forced lines) to the first audio. */
  firstAudioMs: number | null;
  /** [milliseconds from the same starting point, characters of reply text received by then]. */
  textMs: [number, number][];
  /** Typical size of the audio pieces the server sent, in milliseconds. */
  chunkMs: number | null;
  file: string;
}

export interface RunConfig {
  id: string;
  voice: string;
  instructions: string;
  tools?: unknown[];
  replace?: Record<string, string>;
  speed?: number;
  steps: Step[];
  /** Answers a tool call the way the website would. */
  toolOutput?: (name: string, args: Record<string, unknown>) => unknown;
}

export interface RunResult {
  id: string;
  voice: string;
  instructionChars: number;
  echoedVoice: string | null;
  echoedInstructionChars: number | null;
  turns: TurnResult[];
}

async function mintToken(): Promise<string> {
  const response = await fetch("https://api.x.ai/v1/realtime/client_secrets", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ expires_after: { seconds: 300 } }),
  });
  if (!response.ok) throw new Error(`token HTTP ${response.status}`);
  return ((await response.json()) as { value: string }).value;
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export async function run(config: RunConfig): Promise<RunResult> {
  const token = await mintToken();
  const ws = new WebSocket(WS_URL, [`xai-client-secret.${token}`]);
  const send = (payload: unknown): void => ws.send(JSON.stringify(payload));

  type Waiter = { match: (event: Record<string, unknown>) => boolean; resolve: (event: Record<string, unknown>) => void };
  let waiters: Waiter[] = [];
  let failure: Error | null = null;
  const until = (match: Waiter["match"], ms = 60_000): Promise<Record<string, unknown>> =>
    new Promise((resolve, reject) => {
      if (failure) return reject(failure);
      const timer = setTimeout(() => reject(new Error(`timed out in ${config.id}`)), ms);
      waiters.push({ match, resolve: (event) => (clearTimeout(timer), resolve(event)) });
    });

  // The response being collected.
  let audio: Int16Array[] = [];
  let transcript = "";
  let calls: { call_id: string; name: string; arguments: string }[] = [];
  let firstAudioAt: number | null = null;
  let heardAs = "";
  /** When each piece of the reply's text arrived, and how long the text was by then. */
  let textAt: { at: number; length: number }[] = [];

  ws.addEventListener("message", (message) => {
    const event = JSON.parse(String(message.data)) as Record<string, unknown>;
    const type = String(event.type);
    if (process.env.BENCH_DEBUG && !type.endsWith(".delta")) console.error(`  < ${type}${type === "error" ? " " + hide(JSON.stringify(event.error)) : ""}`);
    if (type === "response.output_audio.delta" || type === "response.audio.delta") {
      if (firstAudioAt === null) firstAudioAt = performance.now();
      const bytes = Buffer.from(String(event.delta), "base64");
      audio.push(new Int16Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + (bytes.length & ~1))));
    } else if (type === "response.output_audio_transcript.delta" || type === "response.audio_transcript.delta") {
      transcript += String(event.delta ?? "");
      textAt.push({ at: performance.now(), length: transcript.length });
    } else if (type === "response.function_call_arguments.done") {
      calls.push({ call_id: String(event.call_id), name: String(event.name), arguments: String(event.arguments ?? "{}") });
    } else if (type === "conversation.item.input_audio_transcription.completed") {
      heardAs = String(event.transcript ?? "");
    } else if (type === "error") {
      const error = (event.error ?? {}) as { message?: string };
      console.error(`  [${config.id}] server error: ${hide(error.message ?? "unknown")}`);
    }
    const still: Waiter[] = [];
    for (const waiter of waiters) {
      if (waiter.match(event)) waiter.resolve(event);
      else still.push(waiter);
    }
    waiters = still;
  });
  ws.addEventListener("close", () => {
    failure = new Error(`connection closed in ${config.id}`);
  });

  await new Promise<void>((resolve, reject) => {
    ws.addEventListener("open", () => resolve());
    ws.addEventListener("error", () => reject(new Error("could not connect")));
  });

  // Same order as the website: the whole configuration first, and nothing is spoken until
  // the server has confirmed it.
  const updated = until((event) => event.type === "session.updated");
  send({
    type: "session.update",
    session: {
      instructions: config.instructions,
      voice: config.voice,
      reasoning: { effort: process.env.BENCH_REASONING ?? "high" },
      turn_detection: { type: "server_vad", idle_timeout_ms: Number(process.env.BENCH_IDLE_MS ?? 60_000) },
      audio: {
        input: { format: { type: "audio/pcm", rate: RATE }, transport: "json", transcription: { model: "grok-transcribe" } },
        output: { format: { type: "audio/pcm", rate: RATE }, transport: "json", speed: config.speed ?? 1.0 },
      },
      replace: config.replace ?? {},
      tools: config.tools ?? [],
    },
  });
  const echoed = ((await updated).session ?? {}) as { voice?: string; instructions?: string };

  const result: RunResult = {
    id: config.id,
    voice: config.voice,
    instructionChars: config.instructions.length,
    echoedVoice: typeof echoed.voice === "string" ? echoed.voice : null,
    echoedInstructionChars: typeof echoed.instructions === "string" ? echoed.instructions.length : null,
    turns: [],
  };

  const collect = async (): Promise<void> => {
    // One reply may take several responses when tools are called.
    for (let round = 0; round < 4; round += 1) {
      await until((event) => event.type === "response.done", 90_000);
      if (calls.length === 0) return;
      const pending = calls;
      calls = [];
      for (const call of pending) {
        let args: Record<string, unknown> = {};
        try {
          args = JSON.parse(call.arguments) as Record<string, unknown>;
        } catch {
          /* empty arguments */
        }
        toolsUsed.push(`${call.name}(${Object.values(args).join(",")})`);
        const output = config.toolOutput ? config.toolOutput(call.name, args) : { ok: true };
        send({ type: "conversation.item.create", item: { type: "function_call_output", call_id: call.call_id, output: JSON.stringify(output) } });
      }
      send({ type: "response.create" });
    }
  };
  let toolsUsed: string[] = [];

  for (const step of config.steps) {
    audio = [];
    transcript = "";
    calls = [];
    toolsUsed = [];
    firstAudioAt = null;
    heardAs = "";
    textAt = [];
    let startedAt = performance.now();

    if (step.kind === "say") {
      send({ type: "conversation.item.create", item: { type: "force_message", role: "assistant", interruptible: false, content: [{ type: "output_text", text: step.text }] } });
      await collect();
    } else if (step.kind === "cue") {
      send({ type: "conversation.item.create", item: { type: "message", role: "system", content: [{ type: "input_text", text: step.text }] } });
      send({ type: "response.create" });
      await collect();
    } else if (step.kind === "silence") {
      const quiet = new Int16Array(RATE / 10);
      let finished = false;
      void collect().then(() => (finished = true)).catch(() => (finished = true));
      const until = performance.now() + step.seconds * 1000;
      while (!finished && performance.now() < until) {
        send({ type: "input_audio_buffer.append", audio: Buffer.from(quiet.buffer, quiet.byteOffset, quiet.byteLength).toString("base64") });
        await sleep(100);
      }
    } else if (step.kind === "visitor_text") {
      // As the website's client does (src/voice/realtime/client.ts, sendText).
      send({ type: "conversation.item.create", item: { type: "message", role: "user", content: [{ type: "input_text", text: typedForAssistant(step.text) }] } });
      send({ type: "response.create" });
      await collect();
    } else {
      // Spoken visitor line, streamed in real time like a microphone, then silence so the
      // server's own pause detection ends the turn.
      const pcm = visitorSpeech(step.text, step.voice ?? "Lekha");
      const chunk = RATE / 10;
      const silence = new Int16Array(chunk);
      const done = collect();
      const sendChunk = (samples: Int16Array): void =>
        send({ type: "input_audio_buffer.append", audio: Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength).toString("base64") });
      for (let offset = 0; offset < pcm.length; offset += chunk) {
        sendChunk(pcm.subarray(offset, offset + chunk));
        await sleep(100);
      }
      startedAt = performance.now();
      let finished = false;
      void done.then(() => (finished = true)).catch(() => (finished = true));
      while (!finished) {
        sendChunk(silence);
        await sleep(100);
      }
      await done;
    }

    const samples = new Int16Array(audio.reduce((n, part) => n + part.length, 0));
    let at = 0;
    for (const part of audio) {
      samples.set(part, at);
      at += part.length;
    }
    const file = join(config.id, `${step.id}.wav`);
    save(join(OUT_DIR, file), wav(samples));
    result.turns.push({
      id: step.id,
      kind: step.kind,
      visitor: step.kind === "say" || step.kind === "cue" || step.kind === "silence" ? undefined : step.text,
      heardAs: heardAs || undefined,
      transcript: transcript.trim() || (step.kind === "say" ? step.text : step.kind === "silence" ? "(stayed silent)" : ""),
      tools: toolsUsed,
      seconds: Number((samples.length / RATE).toFixed(2)),
      firstAudioMs: firstAudioAt === null ? null : Math.round(firstAudioAt - startedAt),
      textMs: textAt.map((entry) => [Math.round(entry.at - startedAt), entry.length] as [number, number]),
      chunkMs: audio.length === 0 ? null : Math.round(([...audio].map((part) => part.length).sort((a, b) => a - b)[Math.floor(audio.length / 2)]! / RATE) * 1000),
      file,
    });
    // A real listener hears the line in real time; the server drops or mistimes the next
    // turn if the visitor "speaks" before the line would have finished playing.
    const playedFor = firstAudioAt === null ? 0 : performance.now() - firstAudioAt;
    await sleep(Math.max(0, (samples.length / RATE) * 1000 - playedFor) + 500);
  }

  ws.close();
  save(join(OUT_DIR, config.id, "result.json"), JSON.stringify(result, null, 1));
  return result;
}
