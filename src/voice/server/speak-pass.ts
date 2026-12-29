import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * The pass the browser shows to /api/voice/speak. It is issued with the call's token and says
 * which voice may be used and until when, so the speech endpoint cannot be used as a free
 * text-to-speech service by other sites or after the call. It is signed with a key derived
 * from the ElevenLabs API key, which never leaves the server. Server only.
 */

function signingKey(secret: string): Buffer {
  return createHmac("sha256", secret).update("voice-speak-pass-v1").digest();
}

function sign(secret: string, payload: string): string {
  return createHmac("sha256", signingKey(secret)).update(payload).digest("base64url");
}

export function issueSpeakPass(secret: string, voice: string, sessionId: string, ttlSeconds: number, now = Date.now()): string {
  const payload = `${Math.floor(now / 1000) + ttlSeconds}.${voice}.${sessionId}`;
  return `${payload}.${sign(secret, payload)}`;
}

export function readSpeakPass(secret: string, pass: unknown, now = Date.now()): { voice: string; sessionId: string } | null {
  if (typeof pass !== "string" || pass.length > 300) return null;
  const parts = pass.split(".");
  if (parts.length !== 4) return null;
  const [expires, voice, sessionId, signature] = parts as [string, string, string, string];
  const expected = Buffer.from(sign(secret, `${expires}.${voice}.${sessionId}`));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  if (!/^\d+$/.test(expires) || Number(expires) * 1000 < now) return null;
  return { voice, sessionId };
}
