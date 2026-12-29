import { gemini, labAllowedOn, geminiSettings, geminiVoices, sayCue } from "../../src/voice/config/gemini.js";
import { labScripts } from "../../src/voice/config/lab-scripts.js";
import { labPage } from "../../src/voice/server/lab-page.js";

/**
 * Internal page for comparing Gemini's voices: every voice reads the same Hindi, Hinglish,
 * regional and English lines through the same live model as a call. GET is the page, POST
 * {voice, script} one recording. The API key stays here, in GEMINI_API_KEY.
 *
 * Not for the public: it answers 404 on the public address, is not linked and not indexed,
 * takes only the ids of known voices and scripts (nobody can have their own text spoken), and
 * limits recordings per visitor and in total, per server instance.
 */

type Headers = Record<string, string | string[] | undefined>;
type RequestLike = { method?: string; headers?: Headers; body?: unknown };
type ResponseLike = {
  setHeader: (name: string, value: string) => void;
  status: (statusCode: number) => { json: (body: unknown) => void };
  writeHead: (statusCode: number, headers: Record<string, string>) => unknown;
  end: (body?: string) => unknown;
};

const PER_MINUTE = 40;
const PER_HOUR = 600;
const TAKE_MS = 25_000;

const perIp = new Map<string, number[]>();
let hourly: number[] = [];

function header(headers: Headers | undefined, name: string): string {
  const value = headers?.[name];
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

function allowed(ip: string, now: number): boolean {
  hourly = hourly.filter((t) => now - t < 3_600_000);
  const mine = (perIp.get(ip) ?? []).filter((t) => now - t < 60_000);
  if (mine.length >= PER_MINUTE || hourly.length >= PER_HOUR) return false;
  mine.push(now);
  hourly.push(now);
  perIp.set(ip, mine);
  if (perIp.size > 1000) for (const [key, times] of perIp) if (times.every((t) => now - t >= 60_000)) perIp.delete(key);
  return true;
}

interface Take {
  pcm: Buffer;
  said: string;
  firstSoundMs: number;
}

/** One line, spoken by one voice in a session of its own. */
function record(key: string, model: string, voice: (typeof geminiVoices)[number], script: (typeof labScripts)[number]): Promise<Take> {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(`${gemini.serverWsUrl}?key=${encodeURIComponent(key)}`);
    socket.binaryType = "arraybuffer";
    const pieces: Buffer[] = [];
    let said = "";
    let askedAt = 0;
    let firstSoundMs = 0;
    let settled = false;
    const settle = (error: string | null): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        socket.close(1000);
      } catch {
        /* already closed */
      }
      // Google's reason can name the request, so only its kind is passed on; the key is never in it.
      if (error) reject(new Error(error));
      else resolve({ pcm: Buffer.concat(pieces), said: said.trim(), firstSoundMs });
    };
    const timer = setTimeout(() => settle("took too long"), TAKE_MS);
    const who = voice.gender === "female" ? "a young Indian woman, a professional on a phone call" : "a young Indian man, a professional on a phone call";
    socket.onopen = () =>
      socket.send(
        JSON.stringify({
          setup: {
            model: `models/${model}`,
            generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice.id } }, languageCode: script.locale } },
            systemInstruction: { parts: [{ text: `You are ${who}. You are talking, not reading aloud. Manner: ${script.manner}. A [call] message holds a line of yours. Say it aloud word for word, in its own language. It is what YOU say to the customer: never answer it, never add to it, never change it.` }] },
            outputAudioTranscription: {},
          },
        }),
      );
    socket.onmessage = (event) => {
      let message: {
        setupComplete?: unknown;
        serverContent?: { modelTurn?: { parts?: { inlineData?: { data?: string } }[] }; outputTranscription?: { text?: string }; turnComplete?: boolean };
      };
      try {
        message = JSON.parse(typeof event.data === "string" ? event.data : Buffer.from(event.data as ArrayBuffer).toString("utf8")) as typeof message;
      } catch {
        return;
      }
      if (message.setupComplete) {
        askedAt = Date.now();
        socket.send(JSON.stringify({ realtimeInput: { text: sayCue(script.text) } }));
      }
      for (const part of message.serverContent?.modelTurn?.parts ?? []) {
        if (!part.inlineData?.data) continue;
        if (pieces.length === 0) firstSoundMs = Date.now() - askedAt;
        pieces.push(Buffer.from(part.inlineData.data, "base64"));
      }
      said += message.serverContent?.outputTranscription?.text ?? "";
      if (message.serverContent?.turnComplete && pieces.length > 0) settle(null);
    };
    socket.onerror = () => settle("could not be reached");
    socket.onclose = (event) => settle(/quota|billing|rate limit/i.test(event.reason) ? "usage limit reached" : `refused (${event.code})`);
  });
}

export default async function handler(request: RequestLike, response: ResponseLike): Promise<void> {
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("X-Robots-Tag", "noindex, nofollow");
  const host = header(request.headers, "x-forwarded-host") || header(request.headers, "host");
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!labAllowedOn(host) || !key || process.env.VOICE_AGENT_ENABLED === "false") return response.status(404).json({ error: "Not found." });

  const settings = geminiSettings(process.env);
  if (request.method === "GET") {
    response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    response.end(labPage({ model: settings.model, defaultVoice: settings.voice.id, voices: geminiVoices, scripts: labScripts }));
    return;
  }
  response.setHeader("Allow", "GET, POST");
  if (request.method !== "POST") return response.status(405).json({ error: "Method not allowed." });

  let origin = "";
  try {
    origin = new URL(header(request.headers, "origin")).host;
  } catch {
    /* no origin: refused below */
  }
  if (origin !== host) return response.status(403).json({ error: "This request is not allowed." });

  let body: { voice?: unknown; script?: unknown };
  try {
    body = ((typeof request.body === "string" ? JSON.parse(request.body) : request.body) ?? {}) as typeof body;
  } catch {
    return response.status(400).json({ error: "Invalid request." });
  }
  const voice = geminiVoices.find((entry) => entry.id === body.voice);
  const script = labScripts.find((entry) => entry.id === body.script);
  if (!voice || !script) return response.status(400).json({ error: "Unknown voice or script." });

  const ip = header(request.headers, "x-forwarded-for").split(",")[0]?.trim() || "unknown";
  if (!allowed(ip, Date.now())) return response.status(429).json({ error: "Too many recordings. Wait a minute and try again." });

  try {
    const take = await record(key, settings.model, voice, script);
    response.status(200).json({ pcm: take.pcm.toString("base64"), rate: gemini.outputRate, said: take.said, first_sound_ms: take.firstSoundMs, seconds: Math.round(take.pcm.length / 2 / gemini.outputRate / 0.1) / 10 });
  } catch (error) {
    const reason = error instanceof Error ? error.message : "failed";
    console.error("voice lab:", voice.id, script.id, reason);
    response.status(502).json({ error: `The voice service ${reason}.` });
  }
}
