/* eslint-disable @typescript-eslint/no-explicit-any -- the service's messages are looked at as they come */
/**
 * Does the accent follow the instruction, the session's locale, or both? Speaks the same line
 * under different locales and asks a separate Gemini model, which is not told what was asked
 * for, to name the accent. A machine's opinion: a hint, not a verdict on how it sounds.
 *
 *   node --env-file=.env.local --import tsx voice-bench/gemini-accent.ts
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { wav } from "./lib.ts";

const KEY = (process.env.GEMINI_API_KEY ?? "").trim();
const API = "https://generativelanguage.googleapis.com/v1beta";
const JUDGE = process.env.JUDGE ?? "gemini-3.8-flash";
const VOICE = process.env.VOICE ?? "Sulafat";
const OUT = join(process.cwd(), "voice-bench", "out", "gemini-accent");
mkdirSync(OUT, { recursive: true });
const hide = (text: string): string => text.split(KEY).join("[key hidden]");

function say(languageCode: string, instruction: string, text: string): Promise<Int16Array> {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${encodeURIComponent(KEY)}`);
    socket.binaryType = "arraybuffer";
    const chunks: Buffer[] = [];
    const timer = setTimeout(() => { socket.close(); reject(new Error("timeout")); }, 30_000);
    socket.onopen = () => socket.send(JSON.stringify({ setup: { model: "models/gemini-4-live", generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE } }, languageCode } }, systemInstruction: { parts: [{ text: `You are Riya, a young Indian professional. ${instruction} Say exactly the line you are given, word for word, and nothing else.` }] } } }));
    socket.onmessage = (event) => {
      const message = JSON.parse(typeof event.data === "string" ? event.data : Buffer.from(event.data as ArrayBuffer).toString("utf8")) as any;
      if (message.setupComplete) socket.send(JSON.stringify({ realtimeInput: { text } }));
      for (const part of message.serverContent?.modelTurn?.parts ?? []) if (part.inlineData?.data) chunks.push(Buffer.from(part.inlineData.data, "base64"));
      if (message.serverContent?.turnComplete && chunks.length) {
        clearTimeout(timer); socket.close();
        const all = Buffer.concat(chunks); const copy = new Uint8Array(all.length - (all.length % 2)); copy.set(all.subarray(0, copy.length));
        resolve(new Int16Array(copy.buffer));
      }
    };
    socket.onclose = (event) => { if (!chunks.length) { clearTimeout(timer); reject(new Error(hide(`${event.code} ${event.reason}`))); } };
  });
}

async function judge(file: Buffer): Promise<string> {
  const response = await fetch(`${API}/models/${JUDGE}:generateContent`, {
    method: "POST", headers: { "x-goog-api-key": KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ contents: [{ role: "user", parts: [{ inlineData: { mimeType: "audio/wav", data: file.toString("base64") } }, { text: "Listen to the speaker's pronunciation only, not the words. Which accent or language is this? Answer as JSON: {\"language\":\"…\",\"accent\":\"…\",\"strength\":1-5}. Nothing else." }] }], generationConfig: { temperature: 0 } }),
  });
  const data = (await response.json()) as any;
  return response.ok ? String(data.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? "").join("")).replace(/\s+/g, " ").replace(/```json|```/g, "").trim() : `judge HTTP ${response.status} ${hide(JSON.stringify(data.error?.message ?? "")).slice(0, 160)}`;
}

const EN = "Of course. Would you like me to arrange a quick demonstration for you on Thursday afternoon?";
const HI = "जी, तो अभी आपकी website पर enquiry आती है तो call कौन करता है?";
const british = "Speak in a contemporary standard British English accent.";
const american = "Speak in a General American English accent.";
const indian = "Speak in natural educated Indian English.";
const hindi = "Speak natural urban Indian Hindi.";
const cases: [string, string, string, string][] = [
  ["british-hi-IN", "hi-IN", british, EN], ["british-en-GB", "en-GB", british, EN],
  ["american-hi-IN", "hi-IN", american, EN], ["american-en-US", "en-US", american, EN],
  ["indian-hi-IN", "hi-IN", indian, EN], ["indian-en-IN", "en-IN", indian, EN],
  ["hindi-hi-IN", "hi-IN", hindi, HI], ["hindi-en-GB", "en-GB", hindi, HI], ["hindi-en-US", "en-US", hindi, HI],
];
const only = process.env.ONLY?.split(",");
for (const [name, locale, instruction, text] of cases.filter((c) => !only || only.includes(c[0]))) for (let take = 1; take <= Number(process.env.TAKES ?? 2); take += 1) {
  try {
    const file = wav(await say(locale, instruction, text));
    writeFileSync(join(OUT, `${VOICE}-${name}-${take}.wav`), file);
    console.log(`${name} #${take}: ${await judge(file)}`);
  } catch (error) { console.log(`${name} #${take}: FAILED ${hide(String(error)).slice(0, 200)}`); }
}
process.exit(0);
