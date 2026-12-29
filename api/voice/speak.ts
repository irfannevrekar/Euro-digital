import { elevenVoices, speechEngine } from "../../src/voice/config/speech-engine.js";
import { cuesToTags } from "../../src/voice/realtime/cues.js";
import { readSpeakPass } from "../../src/voice/server/speak-pass.js";

/**
 * Speaks one piece of the assistant's reply: text in, raw 24 kHz 16-bit audio out, streamed
 * as ElevenLabs generates it. The API key stays here, in ELEVENLABS_API_KEY.
 *
 * Protection, all best effort without a database:
 *   - same-site requests only, and only with the pass issued when the call started, which
 *     names the voice and expires shortly after the call;
 *   - a length limit per request, and character limits per visitor per hour and in total per day;
 *   - the text is never logged.
 */

const ELEVENLABS_URL = "https://api.elevenlabs.io/v1/text-to-speech";
/** Longest gap between two pieces of audio from ElevenLabs before the stream is given up. */
const STREAM_QUIET_MS = 6_000;

type Headers = Record<string, string | string[] | undefined>;

type RequestLike = {
  method?: string;
  headers?: Headers;
  body?: unknown;
  on?: (event: "error", listener: (error: Error) => void) => unknown;
};

type ResponseLike = {
  setHeader: (name: string, value: string) => void;
  status: (statusCode: number) => { json: (body: unknown) => void };
  writeHead: (statusCode: number, headers: Record<string, string>) => unknown;
  write: (chunk: Uint8Array) => unknown;
  end: () => unknown;
  on?: (event: "close", listener: () => void) => unknown;
};

const perIp = new Map<string, { at: number; chars: number }[]>();
let daily: { at: number; chars: number }[] = [];

function header(headers: Headers | undefined, name: string): string {
  const value = headers?.[name];
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

function sameSite(headers: Headers | undefined): boolean {
  const origin = header(headers, "origin");
  if (!origin) return false;
  const host = header(headers, "x-forwarded-host") || header(headers, "host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

const sum = (entries: { chars: number }[]): number => entries.reduce((total, entry) => total + entry.chars, 0);

function withinLimits(ip: string, chars: number, now: number): boolean {
  daily = daily.filter((entry) => now - entry.at < 86_400_000);
  const mine = (perIp.get(ip) ?? []).filter((entry) => now - entry.at < 3_600_000);
  if (sum(mine) + chars > speechEngine.charsPerHourPerIp || sum(daily) + chars > speechEngine.charsPerDay) {
    perIp.set(ip, mine);
    return false;
  }
  mine.push({ at: now, chars });
  daily.push({ at: now, chars });
  perIp.set(ip, mine);
  if (perIp.size > 5000) for (const [key, entries] of perIp) if (entries.every((entry) => now - entry.at >= 3_600_000)) perIp.delete(key);
  return true;
}

function fail(response: ResponseLike, status: number, code: string, message: string): void {
  response.status(status).json({ error: { code, message } });
}

/** Text as it may be sent to the speech engine: cues turned into tags, no control characters. */
function speakable(value: unknown, limit: number): string {
  if (typeof value !== "string") return "";
  // eslint-disable-next-line no-control-regex
  return cuesToTags(value.replace(/[\u0000-\u001f\u007f]+/g, " ")).trim().slice(0, limit);
}

export default async function handler(request: RequestLike, response: ResponseLike): Promise<void> {
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("Allow", "POST");
  if (request.method !== "POST") return fail(response, 405, "method_not_allowed", "Method not allowed.");
  if (!sameSite(request.headers)) return fail(response, 403, "forbidden", "This request is not allowed.");

  const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
  if (!apiKey || process.env.VOICE_AGENT_ENABLED === "false") {
    return fail(response, 503, "speech_not_configured", "Speech is not available right now.");
  }

  let body: { token?: unknown; text?: unknown; previous_text?: unknown };
  try {
    body = (typeof request.body === "string" ? JSON.parse(request.body) : request.body) ?? {};
  } catch {
    return fail(response, 400, "bad_request", "Invalid request body.");
  }

  const pass = readSpeakPass(apiKey, body.token);
  const voiceId = pass ? elevenVoices[pass.voice] : undefined;
  if (!pass || !voiceId) return fail(response, 401, "pass_invalid", "This call's speech pass is missing or has expired.");

  const text = speakable(body.text, speechEngine.maxCharsPerRequest);
  // A mood tag alone is not speech: ElevenLabs refuses text that is empty without its tags.
  if (!/[\p{L}\p{N}]/u.test(text.replace(/\[[^\]]*\]/g, " "))) return fail(response, 400, "bad_request", "There is nothing to say.");
  const previous = speakable(body.previous_text, 300);

  const ip = header(request.headers, "x-forwarded-for").split(",")[0]?.trim() || "unknown";
  if (!withinLimits(ip, text.length, Date.now())) {
    response.setHeader("Retry-After", "600");
    return fail(response, 429, "rate_limited", "The speech limit has been reached. Please try again later.");
  }

  // The browser gives a request up when the visitor interrupts or the reply is no longer
  // wanted. The speech engine must then stop too: it allows only a few requests at a time,
  // and one left running made the next reply wait (seen 15 Dec 2026: a greeting waited over
  // 4 s behind the previous call's last sentence, and was heard in the other voice).
  const gone = new AbortController();
  let finished = false;
  response.on?.("close", () => {
    if (!finished) gone.abort();
  });
  // On Vercel a request that was given up arrives as an "aborted" error on the request
  // (with supportsCancellation for this function in vercel.json).
  request.on?.("error", () => {
    if (!finished) gone.abort();
  });

  const startedAt = Date.now();
  let upstream: Response;
  try {
    upstream = await fetch(`${ELEVENLABS_URL}/${voiceId}/stream?output_format=pcm_${speechEngine.sampleRate}`, {
      method: "POST",
      headers: { "xi-api-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({ text, model_id: speechEngine.model, ...(previous ? { previous_text: previous } : {}) }),
      signal: AbortSignal.any([AbortSignal.timeout(20_000), gone.signal]),
    });
  } catch (error) {
    finished = true;
    if (gone.signal.aborted) return void response.end();
    console.error("voice speak: ElevenLabs unreachable", error instanceof Error ? error.name : "error");
    return fail(response, 502, "speech_unavailable", "The speech service could not be reached.");
  }
  if (!upstream.ok || !upstream.body) {
    finished = true;
    console.error("voice speak: ElevenLabs refused", upstream.status);
    return fail(response, upstream.status === 429 ? 429 : 502, "speech_unavailable", "The speech service is not available right now.");
  }

  const waitedMs = Date.now() - startedAt;
  if (waitedMs > 1500) console.warn("voice speak: ElevenLabs slow to answer", waitedMs);
  response.writeHead(200, { "Content-Type": "application/octet-stream", "Cache-Control": "no-store", "X-Accel-Buffering": "no", "Server-Timing": `eleven;dur=${waitedMs}` });
  // A stream that goes quiet is ended here, so the browser is never left waiting on it.
  const reader = upstream.body.getReader();
  try {
    for (;;) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const quiet = new Promise<"quiet">((resolve) => {
        timer = setTimeout(() => resolve("quiet"), STREAM_QUIET_MS);
      });
      const next = await Promise.race([reader.read(), quiet]);
      clearTimeout(timer);
      if (gone.signal.aborted) break;
      if (next === "quiet") {
        console.error("voice speak: stream went quiet");
        break;
      }
      if (next.done) break;
      if (next.value) response.write(next.value);
    }
  } catch (error) {
    if (!gone.signal.aborted) console.error("voice speak: stream broke", error instanceof Error ? error.name : "error");
  }
  finished = true;
  void reader.cancel().catch(() => undefined);
  response.end();
}
