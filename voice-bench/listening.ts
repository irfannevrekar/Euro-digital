/**
 * Makes the clips for a blind listening test: the same four lines spoken by every voice
 * option that can be produced today, loudness matched, under shuffled anonymous names.
 *
 *   node --import tsx voice-bench/listening.ts        (uses ElevenLabs characters and a little xAI voice time)
 *
 * Output: voice-bench/out/listening-<date>/ with clips/*.wav, key.json (which clip is which)
 * and data.js for the page. Nothing here is deployed.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildSession } from "../src/voice/config/session.ts";
import { elevenVoices } from "../src/voice/config/speech-engine.ts";
import { TextSpeech, type SpeechPlayer } from "../src/voice/realtime/text-speech.ts";
import { run, wav } from "./lib.ts";

const RATE = 24000;
const OUT = join(process.cwd(), "voice-bench", "out", `listening-${process.env.LISTEN_TAG ?? "2026-12-15"}`);
const PAGE = "/services/industry-specific/real-estate";

const lines = [
  { id: "hinglish-question", label: "Hinglish, a question", text: "अच्छा, मुंबई की brokerage… महीने में कितने leads आते हैं आपके पास?" },
  { id: "hinglish-sympathy", label: "Hinglish, sympathy", text: "ओह… दो सौ leads, और किसी को call ही नहीं हो पाया। ये रोज़ का हाल है क्या?" },
  { id: "hinglish-explaining", label: "Hinglish, explaining", text: "देखिए, नया lead आते ही साठ सेकंड के अंदर call हो जाती है, और site visit सीधा आपकी team के calendar पर book हो जाती है।" },
  { id: "english", label: "Indian English", text: "Yes, it connects to your CRM through APIs or webhooks. Which CRM is your team on right now?" },
];

function elevenKey(): string {
  const line = readFileSync(join(process.cwd(), ".env.local"), "utf8").split("\n").find((entry) => entry.startsWith("ELEVENLABS_API_KEY="));
  const key = line?.slice(line.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "");
  if (!key) throw new Error("ELEVENLABS_API_KEY is not set in .env.local");
  return key;
}

let characters = 0;
async function eleven(text: string, voice: string, model: string, previous = ""): Promise<Int16Array> {
  characters += text.length;
  const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}/stream?output_format=pcm_${RATE}`, {
    method: "POST",
    headers: { "xi-api-key": elevenKey(), "Content-Type": "application/json" },
    body: JSON.stringify({ text, model_id: model, ...(previous ? { previous_text: previous } : {}) }),
  });
  if (!response.ok) throw new Error(`ElevenLabs ${model} HTTP ${response.status}: ${(await response.text()).slice(0, 160)}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  return new Int16Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.byteLength / 2));
}

/** The line as the live site speaks it today: text arriving a few words at a time, cut into pieces, each fetched on its own. */
async function elevenAsLive(text: string, voice: string, model: string): Promise<{ pcm: Int16Array; pieces: string[] }> {
  const parts: Int16Array[] = [];
  const pieces: string[] = [];
  const player: SpeechPlayer = {
    enqueue: (pcm) => void parts.push(pcm),
    stop: () => ({ itemId: null, playedMs: 0 }) as unknown as ReturnType<SpeechPlayer["stop"]>,
    waitForPlaybackComplete: () => Promise.resolve(),
    isPlaying: () => false,
  };
  const speech = new TextSpeech({
    player,
    sampleRate: RATE,
    firstPieceWaitMs: 20_000,
    fetchSpeech: async (piece, previous) => {
      pieces.push(piece);
      const pcm = await eleven(piece, voice, model, previous);
      return (async function* () {
        yield new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength);
      })();
    },
  });
  // xAI sends the reply text in bursts of a few words.
  const words = text.split(" ");
  for (let index = 0; index < words.length; index += 3) {
    speech.add("line", `${index ? " " : ""}${words.slice(index, index + 3).join(" ")}`);
    await new Promise((resolve) => setTimeout(resolve, 60));
  }
  speech.end("line");
  for (let waited = 0; waited < 30_000 && speech.statistics.replies + speech.statistics.failures < 1; waited += 100) await new Promise((resolve) => setTimeout(resolve, 100));
  await new Promise((resolve) => setTimeout(resolve, 1500));
  const pcm = new Int16Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    pcm.set(part, at);
    at += part.length;
  }
  if (speech.statistics.failures) throw new Error(`live-style speech failed: ${speech.statistics.lastFailure}`);
  return { pcm, pieces };
}

/** Same loudness for every clip (RMS of the voiced part), so a louder voice does not win for being louder. */
function levelled(pcm: Int16Array): Int16Array {
  // Trim silence at both ends, keep a short lead-in.
  const loud = (value: number): boolean => Math.abs(value) > 300;
  let start = 0;
  let end = pcm.length;
  while (start < end && !loud(pcm[start]!)) start += 1;
  while (end > start && !loud(pcm[end - 1]!)) end -= 1;
  const body = pcm.subarray(Math.max(0, start - RATE / 20), Math.min(pcm.length, end + RATE / 10));
  let sum = 0;
  let count = 0;
  for (const value of body) {
    if (!loud(value)) continue;
    sum += value * value;
    count += 1;
  }
  const rms = Math.sqrt(sum / Math.max(1, count));
  let gain = 3200 / Math.max(1, rms);
  let peak = 1;
  for (const value of body) peak = Math.max(peak, Math.abs(value));
  gain = Math.min(gain, 30000 / peak);
  return Int16Array.from(body, (value) => Math.round(value * gain));
}

interface Variant {
  id: string;
  name: string;
  make(text: string): Promise<Int16Array>;
}

const variants: Variant[] = [
  { id: "live", name: "ElevenLabs Zara, v4 Turbo, cut into pieces (what the site does today)", make: async (text) => (await elevenAsLive(text, elevenVoices.zara!, "eleven_v4_turbo")).pcm },
  { id: "whole", name: "ElevenLabs Zara, v4 Turbo, whole line in one go", make: (text) => eleven(text, elevenVoices.zara!, "eleven_v4_turbo") },
  { id: "v4", name: "ElevenLabs Zara, v4 (the slower, fuller model)", make: (text) => eleven(text, elevenVoices.zara!, "eleven_v4") },
  { id: "v3c", name: "ElevenLabs Zara, v3 Conversational", make: (text) => eleven(text, elevenVoices.zara!, "eleven_v3_conversational") },
  { id: "sia", name: "ElevenLabs Sia, v4 Turbo, whole line", make: (text) => eleven(text, elevenVoices.sia!, "eleven_v4_turbo") },
  { id: "simran", name: "ElevenLabs Simran, v4 Turbo, whole line", make: (text) => eleven(text, elevenVoices.simran!, "eleven_v4_turbo") },
];

mkdirSync(join(OUT, "clips"), { recursive: true });
const made: { line: string; variant: string; pcm: Int16Array }[] = [];

for (const variant of variants) {
  for (const line of lines) {
    try {
      made.push({ line: line.id, variant: variant.id, pcm: await variant.make(line.text) });
      console.log(`${variant.id} / ${line.id}: ${(made.at(-1)!.pcm.length / RATE).toFixed(1)} s`);
    } catch (error) {
      console.log(`${variant.id} / ${line.id}: FAILED ${String(error).replace(/sk_[A-Za-z0-9]+/g, "[key hidden]").slice(0, 200)}`);
    }
  }
}

// Grok's own stock voice, saying exactly the same lines.
try {
  const built = buildSession({ voiceId: "zara", pagePath: PAGE });
  const result = await run({ id: "listening/grok", voice: built.session.voice, instructions: built.session.instructions, steps: lines.map((line) => ({ kind: "say" as const, id: line.id, text: line.text })) });
  for (const turn of result.turns) {
    const file = readFileSync(join(process.cwd(), "voice-bench", "out", turn.file));
    const pcm = new Int16Array(file.buffer, file.byteOffset + 44, Math.floor((file.byteLength - 44) / 2)).slice();
    made.push({ line: turn.id, variant: "grok", pcm });
    console.log(`grok / ${turn.id}: ${(pcm.length / RATE).toFixed(1)} s`);
  }
} catch (error) {
  console.log(`grok: FAILED ${String(error).replace(/xai-[A-Za-z0-9]+/g, "[key hidden]").slice(0, 200)}`);
}
const names: Record<string, string> = Object.fromEntries(variants.map((variant) => [variant.id, variant.name]));
names.grok = "Grok's own stock voice (xAI Ara), no ElevenLabs";

// Shuffled, anonymous file names: the page must not give away which clip is which.
const order = made.map((_, index) => index).sort(() => Math.random() - 0.5);
const key: Record<string, { line: string; variant: string }> = {};
const page: { id: string; label: string; text: string; clips: string[] }[] = lines.map((line) => ({ ...line, clips: [] }));
order.forEach((madeIndex, position) => {
  const clip = made[madeIndex]!;
  const name = `clip-${String(position + 1).padStart(2, "0")}`;
  writeFileSync(join(OUT, "clips", `${name}.wav`), wav(levelled(clip.pcm), RATE));
  key[name] = { line: clip.line, variant: clip.variant };
  page.find((line) => line.id === clip.line)!.clips.push(name);
});
writeFileSync(join(OUT, "key.json"), JSON.stringify({ names, key }, null, 2));
// The answer key travels with the page but scrambled, so it is not readable at a glance in the source.
const sealed = Buffer.from(JSON.stringify({ names, key })).toString("base64").split("").reverse().join("");
writeFileSync(join(OUT, "data.js"), `window.LISTENING = ${JSON.stringify({ lines: page, sealed })};\n`);
console.log(`\n${made.length} clips in ${OUT}\nElevenLabs characters used: ${characters}`);
process.exit(0);
