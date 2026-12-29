/**
 * Finds out how Gemini 4 Live really behaves before the site's client is written against it:
 * the browser token, the first message, captions, tools, silent notes, spoken input and
 * interruption. Prints the shape of every kind of server message once, and a timeline.
 *
 *   node --import tsx voice-bench/gemini-probe.ts [scenario]
 *
 * Scenarios: token (default), tools, note, speech, voices. Needs GEMINI_API_KEY in .env.local.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { buildSession } from "../src/voice/config/session.ts";
import { save, visitorSpeech, wav } from "./lib.ts";

const MODEL = process.env.GEMINI_MODEL ?? "gemini-4-live";
const HOST = "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService";
const scenario = process.argv[2] ?? "token";
const PAGE = "/services/industry-specific/healthcare";

function envKey(name: string): string {
  const line = readFileSync(join(process.cwd(), ".env.local"), "utf8").split("\n").find((entry) => entry.startsWith(`${name}=`));
  const key = line?.slice(line.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "");
  if (!key) throw new Error(`${name} is not set in .env.local`);
  return key;
}
const KEY = envKey("GEMINI_API_KEY");
const hide = (text: string): string => text.split(KEY).join("[key hidden]").replace(/auth_tokens\/[A-Za-z0-9_-]{12,}/g, "auth_tokens/[token hidden]");

const built = buildSession({ voiceId: "zara", pagePath: PAGE, greetingPick: 1, expressive: false, whatsapp: true });

function setup(voice = "Sulafat", extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    model: `models/${MODEL}`,
    generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } }, languageCode: process.env.GEMINI_LANG ?? "hi" } },
    systemInstruction: { parts: [{ text: built.session.instructions }] },
    tools: [{ functionDeclarations: built.session.tools.map((tool) => ({ name: tool.name, description: tool.description, parametersJsonSchema: tool.parameters })) }],
    inputAudioTranscription: {},
    outputAudioTranscription: {},
    ...extra,
  };
}

async function mintToken(body: Record<string, unknown>): Promise<string> {
  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/auth_tokens", {
    method: "POST",
    headers: { "x-goog-api-key": KEY, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`token HTTP ${response.status}: ${hide(text).slice(0, 400)}`);
  const data = JSON.parse(text) as { name?: string } & Record<string, unknown>;
  console.log(`token minted; response keys: ${Object.keys(data).join(", ")}; name starts "${String(data.name).slice(0, 12)}…" (${String(data.name).length} chars)`);
  return String(data.name);
}

/** The shape of a value: keys and types, never the content. */
function shape(value: unknown, depth = 0): string {
  if (Array.isArray(value)) return value.length ? `[${shape(value[0], depth + 1)}]` : "[]";
  if (value && typeof value === "object") {
    if (depth > 4) return "{…}";
    return `{${Object.entries(value as Record<string, unknown>).map(([key, inner]) => `${key}:${shape(inner, depth + 1)}`).join(", ")}}`;
  }
  return typeof value === "string" ? (value.length > 60 ? "string(long)" : "string") : typeof value;
}

interface Session {
  send(message: Record<string, unknown>): void;
  close(): void;
  /** Resolves when a server message makes `until` true, or after `ms`. */
  wait(until: (message: Record<string, unknown>) => boolean, ms: number, label: string): Promise<boolean>;
  log: string[];
  audioMs(): number;
  pcm(): Int16Array;
  caption(): string;
  heardUser(): string;
  resetTurn(): void;
}

function open(url: string, first: Record<string, unknown>): Promise<Session> {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(url);
    socket.binaryType = "arraybuffer";
    const started = Date.now();
    const seen = new Set<string>();
    const log: string[] = [];
    let chunks: Buffer[] = [];
    let caption = "";
    let heard = "";
    const waiters: { until: (message: Record<string, unknown>) => boolean; done: (hit: boolean) => void }[] = [];
    const stamp = (): string => `${((Date.now() - started) / 1000).toFixed(2)}s`;
    const session: Session = {
      send: (message) => socket.send(JSON.stringify(message)),
      close: () => socket.close(1000),
      wait: (until, ms, label) =>
        new Promise((done) => {
          const entry = { until, done: (hit: boolean) => done(hit) };
          waiters.push(entry);
          setTimeout(() => {
            const at = waiters.indexOf(entry);
            if (at >= 0) {
              waiters.splice(at, 1);
              log.push(`${stamp()} (waited ${ms} ms for ${label}: did not come)`);
              done(false);
            }
          }, ms);
        }),
      log,
      audioMs: () => Math.round((chunks.reduce((sum, chunk) => sum + chunk.byteLength, 0) / 2 / 24000) * 1000),
      pcm: () => {
        const all = Buffer.concat(chunks);
        const copy = new Uint8Array(all.byteLength - (all.byteLength % 2));
        copy.set(all.subarray(0, copy.byteLength));
        return new Int16Array(copy.buffer);
      },
      caption: () => caption,
      heardUser: () => heard,
      resetTurn: () => {
        chunks = [];
        caption = "";
        heard = "";
      },
    };
    socket.addEventListener("open", () => socket.send(JSON.stringify(first)));
    socket.addEventListener("message", (event) => {
      const raw = typeof event.data === "string" ? event.data : Buffer.from(event.data as ArrayBuffer).toString("utf8");
      const message = JSON.parse(raw) as Record<string, unknown>;
      const content = message.serverContent as Record<string, unknown> | undefined;
      const turn = content?.modelTurn as { parts?: { inlineData?: { data?: string; mimeType?: string }; text?: string; thought?: boolean }[] } | undefined;
      let quiet = false;
      for (const part of turn?.parts ?? []) {
        if (part.inlineData?.data) {
          if (chunks.length === 0) log.push(`${stamp()} first audio (mime ${part.inlineData.mimeType ?? "none"})`);
          chunks.push(Buffer.from(part.inlineData.data, "base64"));
          quiet = true;
        }
        if (part.text) log.push(`${stamp()} modelTurn text part${part.thought ? " (thought)" : ""}: ${part.text.slice(0, 120)}`);
      }
      const out = content?.outputTranscription as { text?: string } | undefined;
      if (out?.text) {
        caption += out.text;
        quiet = true;
      }
      const input = content?.inputTranscription as { text?: string } | undefined;
      if (input?.text) {
        heard += input.text;
        quiet = true;
      }
      const usage = message.usageMetadata as { promptTokenCount?: number; responseTokenCount?: number; totalTokenCount?: number; thoughtsTokenCount?: number } | undefined;
      if (usage) log.push(`${stamp()} tokens: prompt ${usage.promptTokenCount ?? "?"}, response ${usage.responseTokenCount ?? "?"}, thoughts ${usage.thoughtsTokenCount ?? 0}, total ${usage.totalTokenCount ?? "?"}`);
      const kind = shape(message);
      if (!seen.has(kind)) {
        seen.add(kind);
        log.push(`${stamp()} NEW SHAPE ${kind}`);
      }
      if (!quiet || content?.turnComplete || content?.interrupted || content?.generationComplete || message.toolCall || message.setupComplete) {
        const flags = [content?.generationComplete && "generationComplete", content?.turnComplete && "turnComplete", content?.interrupted && "interrupted", content?.waitingForInput && "waitingForInput", content?.interactionStatus && `status=${String(content.interactionStatus)}`]
          .filter(Boolean)
          .join(" ");
        const call = message.toolCall ? ` toolCall ${JSON.stringify(message.toolCall).slice(0, 300)}` : "";
        if (flags || call || message.setupComplete || message.toolCallCancellation || message.goAway) log.push(`${stamp()} ${Object.keys(message).join("+")} ${flags}${call}`);
      }
      for (const waiter of [...waiters]) {
        if (waiter.until(message)) {
          waiters.splice(waiters.indexOf(waiter), 1);
          waiter.done(true);
        }
      }
      if (message.setupComplete) resolve(session);
    });
    socket.addEventListener("close", (event) => {
      log.push(`${stamp()} closed ${event.code} ${hide(event.reason).slice(0, 300)}`);
      for (const waiter of waiters.splice(0)) waiter.done(false);
      reject(new Error(`closed before setup: ${event.code} ${hide(event.reason).slice(0, 300)}`));
    });
    socket.addEventListener("error", () => log.push(`${stamp()} socket error`));
  });
}

const turnDone = (message: Record<string, unknown>): boolean => Boolean((message.serverContent as { turnComplete?: boolean } | undefined)?.turnComplete);

function report(session: Session, title: string): void {
  console.log(`\n── ${title}`);
  for (const line of session.log.splice(0)) console.log(`   ${hide(line)}`);
  console.log(`   audio ${session.audioMs()} ms | caption: ${session.caption().trim() || "(none)"}${session.heardUser() ? ` | heard the caller as: ${session.heardUser().trim()}` : ""}`);
}

function sendSpeech(session: Session, pcm24: Int16Array): Promise<void> {
  // 100 ms pieces at real-time pace, as the microphone would.
  return new Promise((resolve) => {
    let at = 0;
    const timer = setInterval(() => {
      const piece = pcm24.subarray(at, at + 2400);
      at += 2400;
      session.send({ realtimeInput: { audio: { data: Buffer.from(piece.buffer, piece.byteOffset, piece.byteLength).toString("base64"), mimeType: "audio/pcm;rate=24000" } } });
      if (at >= pcm24.length) {
        clearInterval(timer);
        resolve();
      }
    }, 100);
  });
}
const silence = (seconds: number): Int16Array => new Int16Array(Math.round(seconds * 24000));

async function main(): Promise<void> {
  const soon = (seconds: number): string => new Date(Date.now() + seconds * 1000).toISOString();

  if (scenario === "token") {
    // The token carries the whole setup; the browser's own setup message names only the model.
    const token = await mintToken({ uses: 1, expireTime: soon(900), newSessionExpireTime: soon(120), bidiGenerateContentSetup: setup() });
    const session = await open(`${HOST}.BidiGenerateContentConstrained?access_token=${encodeURIComponent(token)}`, { setup: { model: `models/${MODEL}` } });
    session.send({ realtimeInput: { text: `[call] The call has just connected. Say exactly this greeting and nothing else: ${built.greeting}` } });
    await session.wait(turnDone, 30_000, "the greeting to end");
    report(session, "greeting through a locked token");
    save(join(process.cwd(), "voice-bench", "out", "gemini-probe", "greeting.wav"), wav(session.pcm()));
    session.resetTurn();
    session.send({ realtimeInput: { text: "Mera dental clinic hai. Aapka agent appointment kaise book karta hai?" } });
    await session.wait(turnDone, 40_000, "the answer to end");
    report(session, "typed Hinglish question");
    session.close();
    return;
  }

  const session = await open(`${HOST}.BidiGenerateContent?key=${encodeURIComponent(KEY)}`, { setup: setup(process.env.GEMINI_VOICE ?? "Sulafat") });
  report(session, "setup");

  if (scenario === "tools") {
    // Every tool call is answered after TOOL_MS, as the page would.
    const delay = Number(process.env.TOOL_MS ?? 5);
    const answer = (message: Record<string, unknown>): boolean => {
      const calls = (message.toolCall as { functionCalls?: { id: string; name: string; args: unknown }[] } | undefined)?.functionCalls;
      if (calls) {
        setTimeout(() => {
          session.send({ toolResponse: { functionResponses: calls.map((call) => ({ id: call.id, name: call.name, response: { ok: true, now_showing: "Pricing: three plans. Starter $150 a month, Growth $350 a month, Scale $750 a month.", reply_rule: "Carry straight on and answer from what is now showing." } })) } });
          session.log.push(`(answered ${calls.map((call) => call.name).join(", ")} after ${delay} ms)`);
        }, delay);
      }
      return false;
    };
    void session.wait(answer, 120_000, "tool calls");
    const audioAfter = (message: Record<string, unknown>): boolean => Boolean((message.serverContent as { modelTurn?: unknown } | undefined)?.modelTurn);
    for (const line of (process.env.PROBE_LINES ?? "Show me the pricing please.|Mera dental clinic hai. No-show kaise kam hote hain?").split("|")) {
      session.resetTurn();
      session.send({ realtimeInput: { text: line } });
      const spoke = await session.wait(audioAfter, 20_000, "speech");
      if (spoke) {
        // The turn that carries speech; a turn that only calls a tool ends at once and speech follows in a new one.
        await session.wait(turnDone, 45_000, "the spoken turn to end");
        await new Promise((resolve) => setTimeout(resolve, 2500));
      }
      report(session, `typed: ${line}`);
    }
  }

  if (scenario === "note") {
    const kinds: Record<string, Record<string, unknown>> = {
      "clientContent turnComplete:false": { clientContent: { turns: [{ role: "user", parts: [{ text: "[page] The visitor has just opened the page 'Workforce X-Ray' by themselves. This is a note, not speech: say nothing." }] }], turnComplete: false } },
      "clientContent turnComplete:true": { clientContent: { turns: [{ role: "user", parts: [{ text: "[page] The visitor has just opened the page 'Workforce X-Ray' by themselves. This is a note, not speech: say nothing." }] }], turnComplete: true } },
      "realtimeInput text": { realtimeInput: { text: "[page] The visitor has just opened the page 'Workforce X-Ray' by themselves. This is a note, not speech: say nothing." } },
    };
    const kind = process.env.NOTE_KIND ?? "clientContent turnComplete:false";
    session.send(kinds[kind]!);
    const spoke = await session.wait((message) => Boolean((message.serverContent as { modelTurn?: unknown } | undefined)?.modelTurn), 6000, "any reply to a silent note");
    if (spoke) await session.wait(turnDone, 20_000, "that reply to end");
    report(session, `silent note as ${kind} → the model ${spoke ? "REPLIED" : "stayed silent"}`);
    session.resetTurn();
    session.send({ realtimeInput: { text: "Which page did I just open? Name it." } });
    await session.wait((message) => Boolean((message.serverContent as { modelTurn?: unknown } | undefined)?.modelTurn), 15_000, "speech");
    await session.wait(turnDone, 30_000, "the answer");
    report(session, "does it know the note?");
  }

  if (scenario === "speech") {
    const question = visitorSpeech("मेरा दाँतों का क्लिनिक है। आपका एजेंट अपॉइंटमेंट कैसे बुक करता है?", "Lekha");
    const sentAt = Date.now();
    await sendSpeech(session, question);
    const lastSoundAt = Date.now();
    void sendSpeech(session, silence(12));
    const first = await session.wait((message) => Boolean((message.serverContent as { modelTurn?: { parts?: { inlineData?: unknown }[] } } | undefined)?.modelTurn?.parts?.some((part) => part.inlineData)), 15_000, "first audio");
    console.log(`\nspoken question: ${(lastSoundAt - sentAt) / 1000}s long; first audio ${first ? Date.now() - lastSoundAt : "never"} ms after the last sound`);
    // Talk over the answer after 2.5 s.
    await new Promise((resolve) => setTimeout(resolve, 2500));
    const bargeAt = Date.now();
    void sendSpeech(session, visitorSpeech("एक मिनट, एक बात और।", "Lekha")).then(() => sendSpeech(session, silence(10)));
    const cut = await session.wait((message) => Boolean((message.serverContent as { interrupted?: boolean } | undefined)?.interrupted), 8000, "interrupted");
    console.log(`talked over it: interrupted ${cut ? `after ${Date.now() - bargeAt} ms` : "never came"}`);
    await session.wait(turnDone, 20_000, "the next turn to end");
    await new Promise((resolve) => setTimeout(resolve, 6000));
    report(session, "spoken input and interruption");
  }

  if (scenario === "voices") {
    session.close();
    for (const voice of (process.env.VOICES ?? "Kore,Aoede,Leda,Charon,Orus,Puck").split(",")) {
      try {
        const one = await open(`${HOST}.BidiGenerateContent?key=${encodeURIComponent(KEY)}`, { setup: setup(voice) });
        console.log(`${voice}: accepted`);
        one.close();
      } catch (error) {
        console.log(`${voice}: ${hide(String(error)).slice(0, 200)}`);
      }
    }
    return;
  }
  session.close();
}

main()
  .catch((error: unknown) => console.log(`FAILED ${hide(String(error)).slice(0, 600)}`))
  .finally(() => setTimeout(() => process.exit(0), 300));
