/**
 * How soon does speech start? Gemini 3.8 Flash text-to-speech in its streaming mode, next to
 * the ElevenLabs voice the site uses, for the same sentences, from this computer.
 *
 *   node --import tsx voice-bench/gemini-tts-latency.ts
 *
 * Google's documentation (read 15 Dec 2026): POST /v1beta/interactions with "stream": true
 * answers with events of event_type "step.delta" whose delta has type "audio" and base64 data;
 * the streaming format is headerless 16-bit PCM at 24 kHz ("audio/l16").
 * The numbers are from this computer, not from the site's server in Mumbai.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { elevenVoices } from "../src/voice/config/speech-engine.ts";

const RATE = 24000;
const VOICE = process.env.GEMINI_VOICE ?? "Sulafat";
const MODELS = (process.env.GEMINI_TTS_MODELS ?? "gemini-3.8-flash-tts,gemini-3.8-flash-lite-tts").split(",");
const ROUNDS = Number(process.env.ROUNDS ?? 3);

const STYLE =
  "A woman from Mumbai in her late twenties, a consultant talking to a business owner on a phone call. Indian accent throughout, never American or British. Warm, relaxed, conversational, unhurried. Talking, not reading aloud.";

const sentences = [
  { id: "short", text: "जी, बिल्कुल।" },
  { id: "question", text: "अच्छा, मुंबई की brokerage… महीने में कितने leads आते हैं आपके पास?" },
  { id: "long", text: "देखिए, नया lead आते ही साठ सेकंड के अंदर call हो जाती है, और site visit सीधा आपकी team के calendar पर book हो जाती है।" },
  { id: "english", text: "Yes, it connects to your CRM through APIs or webhooks. Which CRM is your team on right now?" },
];

function envKey(name: string): string {
  const line = readFileSync(join(process.cwd(), ".env.local"), "utf8").split("\n").find((entry) => entry.startsWith(`${name}=`));
  const key = line?.slice(line.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "");
  if (!key) throw new Error(`${name} is not set in .env.local`);
  return key;
}
const hide = (text: string): string => text.replace(/(sk_|xai-|AQ\.|AIza)[A-Za-z0-9_-]{16,}/g, "[key hidden]");

interface Timing {
  firstMs: number;
  totalMs: number;
  seconds: number;
}

async function gemini(model: string, text: string): Promise<Timing> {
  const started = Date.now();
  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
    method: "POST",
    headers: { "x-goog-api-key": envKey("GEMINI_API_KEY"), "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      stream: true,
      input: [{ type: "user_input", content: [{ type: "text", text, annotations: [{ type: "speech_metadata", style: STYLE }] }] }],
      response_format: { type: "audio", mime_type: "audio/l16" },
      generation_config: { speech_config: [{ voice: VOICE }] },
    }),
  });
  if (!response.ok || !response.body) throw new Error(`HTTP ${response.status}: ${hide(await response.text()).slice(0, 240)}`);
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let firstMs = 0;
  let bytes = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    for (;;) {
      const end = buffer.indexOf("\n");
      if (end < 0) break;
      const line = buffer.slice(0, end).trim();
      buffer = buffer.slice(end + 1);
      if (!line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === "[DONE]") continue;
      let event: { event_type?: string; delta?: { type?: string; data?: string } };
      try {
        event = JSON.parse(payload) as typeof event;
      } catch {
        continue;
      }
      if (event.delta?.type === "audio" && event.delta.data) {
        if (!firstMs) firstMs = Date.now() - started;
        bytes += Buffer.from(event.delta.data, "base64").byteLength;
      }
    }
  }
  if (!bytes) throw new Error("no audio in the stream");
  return { firstMs, totalMs: Date.now() - started, seconds: bytes / 2 / RATE };
}

async function eleven(text: string): Promise<Timing> {
  const started = Date.now();
  const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${elevenVoices.zara!}/stream?output_format=pcm_${RATE}`, {
    method: "POST",
    headers: { "xi-api-key": envKey("ELEVENLABS_API_KEY"), "Content-Type": "application/json" },
    body: JSON.stringify({ text, model_id: "eleven_v4_turbo" }),
  });
  if (!response.ok || !response.body) throw new Error(`HTTP ${response.status}`);
  const reader = response.body.getReader();
  let firstMs = 0;
  let bytes = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!firstMs && value.byteLength) firstMs = Date.now() - started;
    bytes += value.byteLength;
  }
  return { firstMs, totalMs: Date.now() - started, seconds: bytes / 2 / RATE };
}

const median = (values: number[]): number => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;

const engines: { name: string; speak: (text: string) => Promise<Timing> }[] = [
  { name: "ElevenLabs Zara v4 Turbo", speak: eleven },
  ...MODELS.map((model) => ({ name: `${model} (streamed)`, speak: (text: string) => gemini(model, text) })),
];

for (const engine of engines) {
  console.log(`\n${engine.name}`);
  for (const sentence of sentences) {
    const runs: Timing[] = [];
    const failures: string[] = [];
    for (let round = 0; round < ROUNDS; round += 1) {
      try {
        runs.push(await engine.speak(sentence.text));
      } catch (error) {
        failures.push(hide(String(error)).slice(0, 200));
      }
    }
    if (runs.length === 0) {
      console.log(`  ${sentence.id}: FAILED ${failures[0]}`);
      continue;
    }
    console.log(
      `  ${sentence.id}: first sound ${median(runs.map((run) => run.firstMs))} ms (each: ${runs.map((run) => run.firstMs).join(", ")}), all of it after ${median(runs.map((run) => run.totalMs))} ms, clip ${median(runs.map((run) => run.seconds)).toFixed(1)} s${failures.length ? `, ${failures.length} failed: ${failures[0]}` : ""}`,
    );
  }
}
process.exit(0);
