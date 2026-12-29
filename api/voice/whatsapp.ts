import { hookFor, idempotencyKey, normalisePhone, passSecret, readSendPass } from "../../src/voice/server/whatsapp.js";

/**
 * "Send me the details on WhatsApp": hands the visitor's number to the CRM (a GoHighLevel
 * inbound webhook, GHL_WHATSAPP_WEBHOOK_URL), whose workflow sends the message. Called by the
 * page when the assistant uses its send_whatsapp_details tool.
 *
 * - One hook per industry where there is one: a call that started on the healthcare page goes
 *   to GHL_WHATSAPP_WEBHOOK_URL_HEALTHCARE when that is set (GHL_WHATSAPP_WEBHOOK_URL_<SLUG>,
 *   the page's slug in capitals with underscores); every other call goes to the general hook.
 *   Which industry a call belongs to is in the signed pass, not in what the page sends.
 * - The hook's address stays on the server.
 * - A signed pass from /api/voice/token is required, so this is not an open door to the CRM.
 * - Only with the number confirmed by the visitor (the assistant reads it back first).
 * - One send per number per call: a retry or a second tool call is answered "already sent"
 *   without calling the CRM. The memory of that is this server instance's, so the CRM also
 *   gets an idempotency_key it can use to drop a repeat that reached another instance.
 * - No retry after a timeout: the CRM may have acted on the first try.
 * - Nothing personal in the logs: no number, no name, not the hook's address.
 */

type Headers = Record<string, string | string[] | undefined>;
type RequestLike = { method?: string; headers?: Headers; body?: unknown };
type ResponseLike = { setHeader: (name: string, value: string) => void; status: (statusCode: number) => { json: (body: unknown) => void } };

const NUMBERS_PER_CALL = 2;
const SENDS_PER_HOUR_PER_IP = 6;
const CRM_TIMEOUT_MS = 6_000;

/** Call id → the numbers already sent to in that call. */
const sentByCall = new Map<string, Set<string>>();
const perIp = new Map<string, number[]>();

export function resetForTests(): void {
  sentByCall.clear();
  perIp.clear();
}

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

function text(value: unknown, max: number): string {
  // Control characters out, so nothing the visitor said can break the CRM's field.
  return typeof value === "string" ? value.replace(/\p{Cc}/gu, " ").trim().slice(0, max) : "";
}

/**
 * The assistant sometimes puts a description ("Broker from Mumbai") where the name goes. A
 * message that greets someone by that would be worse than one with no name, so only what
 * looks like a person's name is passed on.
 */
function personName(value: unknown): string {
  const name = text(value, 60);
  if (!/^[\p{L}\p{M}.' -]{2,60}$/u.test(name) || name.split(/\s+/).length > 3) return "";
  if (/\b(broker|developer|builder|agency|agent|visitor|customer|client|user|unknown|from|owner|sir|madam)\b/i.test(name)) return "";
  return name;
}

export default async function handler(request: RequestLike, response: ResponseLike): Promise<void> {
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("Allow", "POST");
  const answer = (status: number, body: Record<string, unknown>): void => response.status(status).json(body);
  if (request.method !== "POST") return answer(405, { ok: false, error: "method_not_allowed" });
  if (!sameSite(request.headers)) return answer(403, { ok: false, error: "forbidden" });

  const secret = passSecret(process.env);
  if (!secret) return answer(503, { ok: false, error: "not_configured" });

  let body: Record<string, unknown>;
  try {
    body = ((typeof request.body === "string" ? JSON.parse(request.body) : request.body) ?? {}) as Record<string, unknown>;
  } catch {
    return answer(400, { ok: false, error: "bad_request" });
  }

  const pass = readSendPass(secret, body.pass);
  if (!pass) return answer(401, { ok: false, error: "unauthorized" });
  const hook = hookFor(process.env, pass.industry);
  if (!hook) return answer(503, { ok: false, error: "not_configured" });
  if (body.number_confirmed !== true) return answer(200, { ok: false, error: "number_not_confirmed" });
  const phone = normalisePhone(body.phone);
  if (!phone) return answer(200, { ok: false, error: "invalid_number" });
  const ending = phone.slice(-4);

  const sent = sentByCall.get(pass.sessionId) ?? new Set<string>();
  if (sent.has(phone)) return answer(200, { ok: true, already_sent: true, sent_to_ending: ending });
  if (sent.size >= NUMBERS_PER_CALL) return answer(200, { ok: false, error: "too_many" });

  const now = Date.now();
  const ip = header(request.headers, "x-forwarded-for").split(",")[0]?.trim() || "unknown";
  const mine = (perIp.get(ip) ?? []).filter((t) => now - t < 3_600_000);
  if (mine.length >= SENDS_PER_HOUR_PER_IP) return answer(200, { ok: false, error: "too_many" });

  // Marked as sent before the CRM is called, so two requests at once cannot both go out.
  sent.add(phone);
  sentByCall.set(pass.sessionId, sent);
  if (sentByCall.size > 5000) sentByCall.delete(sentByCall.keys().next().value as string);

  const page = text(body.page, 200);
  const payload = {
    event: "whatsapp_details_requested",
    source: "EuroDigital website voice agent",
    phone,
    name: personName(body.name),
    interest: text(body.interest, 200),
    language: text(body.language, 40),
    page: page.startsWith("/") ? page : "",
    // The industry page the call started on ("healthcare"); empty on any other page.
    industry: pass.industry,
    consent: "yes",
    consent_note: "The visitor asked on the call to get the details on WhatsApp and confirmed this number when it was read back.",
    requested_at: new Date(now).toISOString(),
    session_id: pass.sessionId,
    idempotency_key: idempotencyKey(pass.sessionId, phone),
  };

  const started = Date.now();
  let status = 0;
  try {
    const crm = await fetch(hook.url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload), signal: AbortSignal.timeout(CRM_TIMEOUT_MS) });
    status = crm.status;
  } catch {
    status = 0;
  }
  const ms = Date.now() - started;
  if (status < 200 || status >= 300) {
    // A refusal certainly did not send, so this number may be tried again. After no answer at
    // all it may have gone through: it stays marked, and the visitor is told it failed.
    if (status !== 0) sent.delete(phone);
    console.warn("voice whatsapp: CRM did not accept", JSON.stringify({ status, ms, industry: pass.industry, own_hook: hook.own }));
    return answer(200, { ok: false, error: "send_failed" });
  }
  mine.push(now);
  perIp.set(ip, mine);
  console.log("voice whatsapp: sent", JSON.stringify({ status, ms, country: phone.slice(0, 3), industry: pass.industry, own_hook: hook.own }));
  return answer(200, { ok: true, sent_to_ending: ending });
}
