/**
 * Makes the clips for a blind listening test of Google's Gemini voices against the voice the
 * site uses today: the same four lines as voice-bench/listening.ts, loudness matched, under
 * shuffled anonymous names.
 *
 *   node --import tsx voice-bench/gemini-listening.ts
 *
 * Needs GEMINI_API_KEY and ELEVENLABS_API_KEY in .env.local. Uses a little of each.
 * Output: voice-bench/out/listening-gemini-<date>/ (clips, key.json, data.js, index.html).
 * Nothing here is deployed.
 *
 * Why these options: the Agni dashboard (app.ravan.ai) lists Google's
 * `gemini-3.1-flash-live-preview` as the engine of "Agni Premium" and `gemini-4-live` as
 * "Agni Beta", with Google's stock voices under other names ("Iris" is Sulafat). What Agni's
 * server tells the model about accent could not be seen, so the accent instruction below is
 * ours, not theirs.
 *
 * From Google's documentation (read 15 Dec 2026):
 * - wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=…
 * - first message {setup:{model, generationConfig:{responseModalities:["AUDIO"]}, systemInstruction, outputAudioTranscription}}
 * - text goes in as {realtimeInput:{text}}; audio comes back as serverContent.modelTurn.parts[].inlineData.data,
 *   16-bit PCM at 24 kHz, until serverContent.turnComplete
 * - "If you omit language_code, prebuilt voices default to en-US conditioning, which can override
 *   accent instructions in your prompt." language_code is documented for gemini-4-live and
 *   gemini-3.8-live, not for gemini-3.1-flash-live-preview. The live language table has `hi` and `en-IN`.
 * - where speechConfig sits in the raw JSON is not shown on those pages; generationConfig.speechConfig
 *   is tried here and the server's answer decides.
 * - speech only (no live model): POST /v1beta/interactions with model gemini-3.8-flash-tts, the text
 *   spoken word for word and the manner given in a `style` annotation.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { elevenVoices } from "../src/voice/config/speech-engine.ts";
import { wav } from "./lib.ts";

const RATE = 24000;
const OUT = join(process.cwd(), "voice-bench", "out", `listening-gemini-${process.env.LISTEN_TAG ?? "2026-12-15"}`);
const VOICE = process.env.GEMINI_VOICE ?? "Sulafat";

const lines = [
  { id: "hinglish-question", label: "Hinglish, a question", language: "hi", text: "अच्छा, मुंबई की brokerage… महीने में कितने leads आते हैं आपके पास?" },
  { id: "hinglish-sympathy", label: "Hinglish, sympathy", language: "hi", text: "ओह… दो सौ leads, और किसी को call ही नहीं हो पाया। ये रोज़ का हाल है क्या?" },
  { id: "hinglish-explaining", label: "Hinglish, explaining", language: "hi", text: "देखिए, नया lead आते ही साठ सेकंड के अंदर call हो जाती है, और site visit सीधा आपकी team के calendar पर book हो जाती है।" },
  { id: "english", label: "Indian English", language: "en-IN", text: "Yes, it connects to your CRM through APIs or webhooks. Which CRM is your team on right now?" },
];

/** Our own accent instruction. Agni's is not known. */
const MANNER =
  "You are Riya, a woman from Mumbai in her late twenties who works as a consultant and is talking to a business owner on a phone call. " +
  "You speak the way educated urban Indians really speak: Hindi mixed with English words, and Indian English. " +
  "Your accent is Indian throughout, never American and never British: Indian vowels, Indian rhythm and stress, retroflex t and d, " +
  "and English words inside a Hindi sentence said the way Indians say them. " +
  "Warm, relaxed, conversational, at an unhurried phone pace. You are talking, not reading aloud.";

const READ_RULE =
  "In this session you are given one line at a time. Say exactly that line, word for word, in the manner above. " +
  "Do not answer it, do not translate it, do not add anything before or after it.";

function envKey(name: string): string {
  const line = readFileSync(join(process.cwd(), ".env.local"), "utf8").split("\n").find((entry) => entry.startsWith(`${name}=`));
  const key = line?.slice(line.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "");
  if (!key) throw new Error(`${name} is not set in .env.local`);
  return key;
}

const secrets: string[] = [];
function hide(text: string): string {
  let out = text;
  for (const secret of secrets) out = out.split(secret).join("[key hidden]");
  return out.replace(/(sk_|xai-|AQ\.|AIza)[A-Za-z0-9_-]{16,}/g, "[key hidden]");
}

function pcmFrom(chunks: Buffer[]): Int16Array {
  const all = Buffer.concat(chunks);
  const copy = new Uint8Array(all.byteLength - (all.byteLength % 2));
  copy.set(all.subarray(0, copy.byteLength));
  return new Int16Array(copy.buffer);
}

let elevenCharacters = 0;
async function eleven(text: string): Promise<Int16Array> {
  const key = envKey("ELEVENLABS_API_KEY");
  secrets.push(key);
  elevenCharacters += text.length;
  const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${elevenVoices.zara!}/stream?output_format=pcm_${RATE}`, {
    method: "POST",
    headers: { "xi-api-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({ text, model_id: "eleven_v4_turbo" }),
  });
  if (!response.ok) throw new Error(`ElevenLabs HTTP ${response.status}: ${(await response.text()).slice(0, 160)}`);
  return pcmFrom([Buffer.from(await response.arrayBuffer())]);
}

interface LiveResult {
  pcm: Int16Array;
  said: string;
  firstAudioMs: number | null;
}

/** One line through a Gemini live model: a fresh session, the line sent as text, the audio collected until the turn ends. */
function live(model: string, text: string, language: string | null): Promise<LiveResult> {
  const key = envKey("GEMINI_API_KEY");
  secrets.push(key);
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${encodeURIComponent(key)}`);
    socket.binaryType = "arraybuffer";
    const chunks: Buffer[] = [];
    let said = "";
    let sentAt = 0;
    let firstAudioMs: number | null = null;
    let settled = false;
    const finish = (error?: Error): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        socket.close();
      } catch {
        // already closed
      }
      if (error) reject(error);
      else resolve({ pcm: pcmFrom(chunks), said: said.trim(), firstAudioMs });
    };
    const timer = setTimeout(() => finish(chunks.length ? undefined : new Error("no audio within 45 s")), 45_000);
    socket.addEventListener("open", () => {
      socket.send(
        JSON.stringify({
          setup: {
            model: `models/${model}`,
            generationConfig: {
              responseModalities: ["AUDIO"],
              speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE } }, ...(language ? { languageCode: language } : {}) },
            },
            systemInstruction: { parts: [{ text: `${MANNER}\n\n${READ_RULE}` }] },
            outputAudioTranscription: {},
          },
        }),
      );
    });
    socket.addEventListener("message", (event) => {
      const raw = typeof event.data === "string" ? event.data : Buffer.from(event.data as ArrayBuffer).toString("utf8");
      let message: Record<string, unknown>;
      try {
        message = JSON.parse(raw) as Record<string, unknown>;
      } catch {
        return;
      }
      if (message.setupComplete) {
        sentAt = Date.now();
        socket.send(JSON.stringify({ realtimeInput: { text: `Say this line exactly as written: ${text}` } }));
        return;
      }
      const content = message.serverContent as { modelTurn?: { parts?: { inlineData?: { data?: string } }[] }; outputTranscription?: { text?: string }; turnComplete?: boolean } | undefined;
      if (!content) return;
      for (const part of content.modelTurn?.parts ?? []) {
        if (!part.inlineData?.data) continue;
        if (firstAudioMs === null) firstAudioMs = Date.now() - sentAt;
        chunks.push(Buffer.from(part.inlineData.data, "base64"));
      }
      if (content.outputTranscription?.text) said += content.outputTranscription.text;
      if (content.turnComplete) finish();
    });
    socket.addEventListener("close", (event) => finish(chunks.length ? undefined : new Error(`closed ${event.code}: ${hide(event.reason).slice(0, 240)}`)));
    socket.addEventListener("error", () => finish(chunks.length ? undefined : new Error("socket error")));
  });
}

/** Speech only: Gemini's text-to-speech model says the text word for word, in the manner given as a style. */
async function tts(model: string, text: string): Promise<{ pcm: Int16Array; ms: number }> {
  const key = envKey("GEMINI_API_KEY");
  secrets.push(key);
  const started = Date.now();
  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
    method: "POST",
    headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      input: [{ type: "user_input", content: [{ type: "text", text, annotations: [{ type: "speech_metadata", style: MANNER }] }] }],
      response_format: { type: "audio", mime_type: "audio/l16" },
      generation_config: { speech_config: [{ voice: VOICE }] },
    }),
  });
  const body = await response.text();
  if (!response.ok) throw new Error(`Gemini TTS HTTP ${response.status}: ${hide(body).slice(0, 300)}`);
  const parsed = JSON.parse(body) as { steps?: { content?: { type?: string; data?: string; mime_type?: string }[] }[] };
  const chunks: Buffer[] = [];
  for (const step of parsed.steps ?? []) for (const part of step.content ?? []) if (part.data) chunks.push(Buffer.from(part.data, "base64"));
  if (chunks.length === 0) throw new Error(`Gemini TTS returned no audio: ${hide(body).slice(0, 300)}`);
  let all = Buffer.concat(chunks);
  if (all.subarray(0, 4).toString("latin1") === "RIFF") all = all.subarray(44);
  return { pcm: pcmFrom([all]), ms: Date.now() - started };
}

/** Writes a clip down with xAI's speech recogniser, to check that the line itself was said and nothing else. */
async function heard(pcm: Int16Array, language: string): Promise<string> {
  const key = envKey("XAI_API_KEY");
  secrets.push(key);
  const form = new FormData();
  form.append("model", "grok-voice-transcribe-2.0");
  form.append("language", language.startsWith("en") ? "en" : "hi");
  form.append("file", new Blob([new Uint8Array(wav(pcm, RATE))], { type: "audio/wav" }), "clip.wav");
  const response = await fetch("https://api.x.ai/v1/stt", { method: "POST", headers: { Authorization: `Bearer ${key}` }, body: form, signal: AbortSignal.timeout(90_000) });
  if (!response.ok) return `(recognition failed: HTTP ${response.status})`;
  return ((await response.json()) as { text?: string }).text ?? "";
}

/** Same loudness for every clip (RMS of the voiced part), so a louder voice does not win for being louder. */
function levelled(pcm: Int16Array): Int16Array {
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
  make(line: (typeof lines)[number]): Promise<{ pcm: Int16Array; note: string }>;
}

const liveVariant = (id: string, model: string, name: string, withLanguage: boolean): Variant => ({
  id,
  name,
  make: async (line) => {
    const result = await live(model, line.text, withLanguage ? line.language : null);
    return { pcm: result.pcm, note: `first sound ${result.firstAudioMs ?? "?"} ms after the text; said: ${result.said}` };
  },
});

const variants: Variant[] = [
  { id: "eleven", name: "What the site uses today: ElevenLabs Zara, v4 Turbo, whole line", make: async (line) => ({ pcm: await eleven(line.text), note: "" }) },
  liveVariant("live31", "gemini-3.1-flash-live-preview", `Gemini 3.1 Flash Live (the engine Agni lists for "Agni Premium"), voice ${VOICE}, our accent instruction`, false),
  liveVariant("live38", "gemini-3.8-live", `Gemini 3.8 Live (Google's current live model), voice ${VOICE}, language set to Hindi / Indian English`, true),
  liveVariant("live4", "gemini-4-live", `Gemini 4 Live (the engine Agni lists for "Agni Beta"), voice ${VOICE}, language set to Hindi / Indian English`, true),
  {
    id: "tts38",
    name: `Gemini 3.8 Flash text-to-speech, voice ${VOICE} (would replace only the speaking part; Grok keeps thinking)`,
    make: async (line) => {
      const result = await tts("gemini-3.8-flash-tts", line.text);
      return { pcm: result.pcm, note: `whole clip returned in ${result.ms} ms` };
    },
  },
];

const only = (process.env.ONLY ?? "").split(",").filter(Boolean);
mkdirSync(join(OUT, "clips"), { recursive: true });
const made: { line: string; variant: string; pcm: Int16Array }[] = [];
const notes: string[] = [];

for (const variant of variants) {
  if (only.length && !only.includes(variant.id)) continue;
  for (const line of lines) {
    if (process.env.ONE_LINE && line.id !== process.env.ONE_LINE) continue;
    try {
      // A live model now and then says only the first word of the line: such a clip is made again.
      const wanted = line.text.split(/\s+/).length;
      let result = await variant.make(line);
      let check = "";
      for (let attempt = 1; ; attempt += 1) {
        check = await heard(result.pcm, line.language).catch((error: unknown) => `(recognition failed: ${hide(String(error)).slice(0, 80)})`);
        const words = check.split(/\s+/).filter(Boolean).length;
        if (check.startsWith("(recognition failed") || (words >= wanted * 0.6 && words <= wanted * 1.6) || attempt === 3) break;
        notes.push(`${variant.id} / ${line.id}: attempt ${attempt} was heard as "${check}", made again`);
        console.log(notes.at(-1));
        result = await variant.make(line);
      }
      made.push({ line: line.id, variant: variant.id, pcm: result.pcm });
      const text = `${variant.id} / ${line.id}: ${(result.pcm.length / RATE).toFixed(1)} s${result.note ? ` | ${result.note}` : ""}\n      heard as: ${check}`;
      notes.push(text);
      console.log(text);
    } catch (error) {
      const text = `${variant.id} / ${line.id}: FAILED ${hide(String(error)).slice(0, 400)}`;
      notes.push(text);
      console.log(text);
    }
  }
}

const names: Record<string, string> = Object.fromEntries(variants.map((variant) => [variant.id, variant.name]));

// Shuffled, anonymous file names: the page must not give away which clip is which.
const order = made.map((_, index) => index).sort(() => Math.random() - 0.5);
const key: Record<string, { line: string; variant: string }> = {};
const page: { id: string; label: string; text: string; clips: string[] }[] = lines.map((line) => ({ id: line.id, label: line.label, text: line.text, clips: [] }));
order.forEach((madeIndex, position) => {
  const clip = made[madeIndex]!;
  const name = `clip-${String(position + 1).padStart(2, "0")}`;
  writeFileSync(join(OUT, "clips", `${name}.wav`), wav(levelled(clip.pcm), RATE));
  key[name] = { line: clip.line, variant: clip.variant };
  page.find((line) => line.id === clip.line)!.clips.push(name);
});
if (!process.env.DRY) {
  writeFileSync(join(OUT, "key.json"), JSON.stringify({ names, key }, null, 2));
  writeFileSync(join(OUT, "notes.txt"), `${notes.join("\n")}\n`);
  // The answer key travels with the page but scrambled, so it is not readable at a glance in the source.
  const sealed = Buffer.from(JSON.stringify({ names, key })).toString("base64").split("").reverse().join("");
  writeFileSync(join(OUT, "data.js"), `window.LISTENING = ${JSON.stringify({ lines: page.filter((line) => line.clips.length > 0), sealed })};\n`);
  const template = readFileSync(join(process.cwd(), "voice-bench", "out", "listening-2026-12-15", "index.html"), "utf8");
  writeFileSync(join(OUT, "index.html"), template.replace("each spoken seven ways", `each spoken ${variants.length} ways`));
}
console.log(`\n${made.length} clips in ${OUT}\nElevenLabs characters used: ${elevenCharacters}`);
process.exit(0);
