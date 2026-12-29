/**
 * Receives a short technical report from the voice widget about the microphone (permission,
 * kind of device, whether any sound arrived) and writes it to the server log, so a "mic is not
 * working" report can be diagnosed. No audio, no words spoken, no device names, no addresses.
 */

type Headers = Record<string, string | string[] | undefined>;
type RequestLike = { method?: string; headers?: Headers; body?: unknown };
type ResponseLike = { setHeader: (name: string, value: string) => void; status: (statusCode: number) => { json: (body: unknown) => void } };

const ALLOWED_KEYS = new Set([
  "engine", "turn_tokens", "stage", "error", "error_name", "error_message", "permission", "device_kind", "inputs", "track_muted", "track_state", "track_rate",
  "echo_cancellation", "context_state", "context_rate", "heard_signal", "peak", "blocks", "phase", "user_turns", "chunks_sent", "ringing", "muted", "ua", "ms",
  "variant", "cut", "speech_replies", "speech_first_ms", "speech_failures", "speech_failure", "speech_fallback",
  "net_ms", "net_max_ms", "net_lost", "net_resent",
  // Timings of the call, in milliseconds (medians unless named otherwise), and counts.
  "answer_ms", "answer_max_ms", "first_text_ms", "recognition_ms", "endpoint_ms", "endpoint_max_ms", "tool_ms", "tool_max_ms", "tools",
  "gaps", "gap_max_ms", "interruptions", "interrupt_ms", "lowered", "lower_ms", "idle_checkins", "reconnects", "demo",
  // The Gemini engine: its settings, languages, connections and sound.
  "tokens_total", "model", "voice_name", "locale", "languages_asked", "languages_answered", "transitions", "transitions_failed", "transition_ms",
  "resumed", "retold", "buffered_ms", "buffered_max_ms", "playback_errors", "carried_on",
]);

let recent: number[] = [];

function header(headers: Headers | undefined, name: string): string {
  const value = headers?.[name];
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

export default function handler(request: RequestLike, response: ResponseLike): void {
  response.setHeader("Cache-Control", "no-store");
  if (request.method !== "POST") return response.status(405).json({ ok: false });
  const origin = header(request.headers, "origin");
  const host = header(request.headers, "x-forwarded-host") || header(request.headers, "host");
  let sameSite = false;
  try {
    sameSite = Boolean(origin) && new URL(origin).host === host;
  } catch {
    sameSite = false;
  }
  if (!sameSite) return response.status(403).json({ ok: false });

  const now = Date.now();
  recent = recent.filter((t) => now - t < 60_000);
  if (recent.length >= 120) return response.status(429).json({ ok: false });
  recent.push(now);

  let body: unknown = request.body;
  try {
    if (typeof body === "string") body = JSON.parse(body);
  } catch {
    return response.status(400).json({ ok: false });
  }
  if (!body || typeof body !== "object") return response.status(400).json({ ok: false });

  const report: Record<string, string | number | boolean | null> = {};
  for (const [key, value] of Object.entries(body as Record<string, unknown>)) {
    if (!ALLOWED_KEYS.has(key)) continue;
    if (typeof value === "string") report[key] = value.slice(0, 200);
    else if (typeof value === "number") report[key] = value;
    else if (typeof value === "boolean") report[key] = value;
    else if (value === null) report[key] = null;
  }
  console.log(`voice-diag ${JSON.stringify(report)}`);
  response.status(200).json({ ok: true });
}
