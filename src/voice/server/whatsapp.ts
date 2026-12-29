import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/**
 * Server-side parts of "send me the details on WhatsApp": the pass the browser shows to
 * /api/voice/whatsapp, and the check that turns a spoken phone number into one international
 * number. Server only.
 */

function signingKey(secret: string): Buffer {
  return createHmac("sha256", secret).update("voice-whatsapp-pass-v1").digest();
}

function sign(secret: string, payload: string): string {
  return createHmac("sha256", signingKey(secret)).update(payload).digest("base64url");
}

/**
 * Issued with the call's token. Without it the endpoint could be used by anyone to make the
 * CRM message any number; with it, only a page that has just started a call can ask, and
 * only until the call's time is up.
 */
/**
 * What the send pass is signed with: a secret the server already has. The xAI key while it is
 * there; without it the Gemini key, so that the Gemini engine does not need an xAI account.
 */
export function passSecret(env: Record<string, string | undefined>): string | null {
  return env.XAI_API_KEY?.trim() || env.GEMINI_API_KEY?.trim() || null;
}

/**
 * `industry` is the industry page the call started on ("healthcare"), or "" for any other page.
 * It is part of what is signed, so the page cannot pick another industry's CRM hook.
 */
export function issueSendPass(secret: string, sessionId: string, ttlSeconds: number, now = Date.now(), industry = ""): string {
  const expires = Math.floor(now / 1000) + ttlSeconds;
  const payload = INDUSTRY.test(industry) ? `${expires}.${sessionId}.${industry}` : `${expires}.${sessionId}`;
  return `${payload}.${sign(secret, payload)}`;
}

export function readSendPass(secret: string, pass: unknown, now = Date.now()): { sessionId: string; industry: string } | null {
  if (typeof pass !== "string" || pass.length > 300) return null;
  const parts = pass.split(".");
  if (parts.length !== 3 && parts.length !== 4) return null;
  const signature = parts.pop()!;
  const [expires, sessionId, industry = ""] = parts as [string, string, string?];
  if (parts.length === 3 && !INDUSTRY.test(industry)) return null;
  const expected = Buffer.from(sign(secret, parts.join(".")));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  if (!/^\d+$/.test(expires) || Number(expires) * 1000 < now) return null;
  return { sessionId, industry };
}

const INDUSTRY = /^[a-z][a-z0-9-]{1,39}$/;

/** The setting that holds one industry's own hook: GHL_WHATSAPP_WEBHOOK_URL_SAAS_COMPANY for "saas-company". */
export function hookSettingFor(industry: string): string {
  return `GHL_WHATSAPP_WEBHOOK_URL_${industry.toUpperCase().replace(/-/g, "_")}`;
}

/**
 * Where a call's WhatsApp request goes: the hook of the industry page the call started on when
 * that industry has one of its own, otherwise the general hook (GHL_WHATSAPP_WEBHOOK_URL).
 * The owner, 22 Dec 2026: one CRM workflow per industry; the general hook is real estate's.
 */
export function hookFor(env: Record<string, string | undefined>, industry: string): { url: string; own: boolean } | null {
  const own = INDUSTRY.test(industry) ? env[hookSettingFor(industry)]?.trim() : undefined;
  if (own && /^https:\/\//.test(own)) return { url: own, own: true };
  const general = env.GHL_WHATSAPP_WEBHOOK_URL?.trim();
  return general && /^https:\/\//.test(general) ? { url: general, own: false } : null;
}

/**
 * One international number (E.164) from what the visitor said, or null when it cannot be one.
 * A bare ten-digit number is read as an Indian mobile (starts 6 to 9) or a UAE mobile
 * (starts 05), the two markets of this site; anything else needs its country code.
 */
export function normalisePhone(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!/^[+\d][\d\s().-]*$/.test(trimmed)) return null;
  let digits = trimmed.replace(/\D/g, "");
  const international = trimmed.startsWith("+") || digits.startsWith("00");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (international) return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null;
  if (/^[6-9]\d{9}$/.test(digits)) return `+91${digits}`;
  if (/^0[6-9]\d{9}$/.test(digits)) return `+91${digits.slice(1)}`;
  if (/^91[6-9]\d{9}$/.test(digits)) return `+${digits}`;
  if (/^05\d{8}$/.test(digits)) return `+971${digits.slice(1)}`;
  if (/^9715\d{8}$/.test(digits)) return `+${digits}`;
  return null;
}

/** The same request gives the same key, so the CRM can drop a repeat. Says nothing about the number. */
export function idempotencyKey(sessionId: string, phone: string): string {
  return createHash("sha256").update(`${sessionId}:${phone}`).digest("hex").slice(0, 32);
}
