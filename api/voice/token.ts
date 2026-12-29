import { randomUUID } from "node:crypto";
import { limits, personaFor, voiceOption } from "../../src/voice/config/agent.js";
import { elevenVoices, speechEngine } from "../../src/voice/config/speech-engine.js";
import { issueSpeakPass } from "../../src/voice/server/speak-pass.js";
import { hookFor, issueSendPass, passSecret } from "../../src/voice/server/whatsapp.js";
import { buildSession, industryOf } from "../../src/voice/config/session.js";
import { gemini, geminiSettings, geminiVoice, onThisCall } from "../../src/voice/config/gemini.js";
import { masterVoice } from "../../src/voice/config/gemini-master.js";
import { callTools } from "../../src/voice/config/gemini-tools.js";
import { conditioningFor, defaultPreference, knownLocale, readPreference } from "../../src/voice/config/preference.js";
import type { SessionGrant } from "../../src/voice/realtime/types.js";

/**
 * Starts a voice conversation: mints a short-lived xAI token for the browser and returns the
 * session settings (instructions, tools, voice). The API key stays here, in XAI_API_KEY. When
 * ELEVENLABS_API_KEY is also set, it adds a pass for /api/voice/speak, which speaks the replies.
 *
 * Protection, all best effort without a database:
 *   - same-site requests only (Origin must match the host);
 *   - at most `startsPerMinutePerIp` starts per visitor and `startsPerHour` in total, per server instance;
 *   - the token expires after `tokenTtlSeconds` and a conversation after `maxSessionSeconds`;
 *   - VOICE_AGENT_ENABLED=false switches the assistant off without a redeploy of code.
 *
 * A call started with engine "gemini" (the page's `?engine=gemini`) is answered by Google's
 * Gemini 4 Live instead, when GEMINI_API_KEY is set: the browser then gets a Google token that
 * carries the instructions, the tools and the voice, so none of them can be changed from the page.
 * When such a call moves to a new connection, the page sends what it takes over: Google's handle
 * of the conversation, the locale and the speaking preferences. They are read against lists and a
 * pattern, so no free text from the page reaches the instructions.
 */

const XAI_CLIENT_SECRETS_URL = "https://api.x.ai/v1/realtime/client_secrets";
const XAI_REALTIME_URL = "wss://api.x.ai/v1/realtime";
const MODEL = "grok-voice-3.0";

type Headers = Record<string, string | string[] | undefined>;

type RequestLike = {
  method?: string;
  headers?: Headers;
  body?: unknown;
};

type ResponseLike = {
  setHeader: (name: string, value: string) => void;
  status: (statusCode: number) => { json: (body: unknown) => void };
};

const perIp = new Map<string, number[]>();
let hourly: number[] = [];

function header(headers: Headers | undefined, name: string): string {
  const value = headers?.[name];
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

function allowed(ip: string, now: number): boolean {
  hourly = hourly.filter((t) => now - t < 3_600_000);
  const mine = (perIp.get(ip) ?? []).filter((t) => now - t < 60_000);
  if (mine.length >= limits.startsPerMinutePerIp || hourly.length >= limits.startsPerHour) {
    perIp.set(ip, mine);
    return false;
  }
  mine.push(now);
  hourly.push(now);
  perIp.set(ip, mine);
  if (perIp.size > 5000) for (const [key, times] of perIp) if (times.every((t) => now - t >= 60_000)) perIp.delete(key);
  return true;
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

function fail(response: ResponseLike, status: number, code: string, message: string): void {
  response.status(status).json({ error: { code, message } });
}

export default async function handler(request: RequestLike, response: ResponseLike): Promise<void> {
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("Allow", "POST");
  if (request.method !== "POST") return fail(response, 405, "method_not_allowed", "Method not allowed.");
  if (!sameSite(request.headers)) return fail(response, 403, "forbidden", "This request is not allowed.");

  const xaiKey = process.env.XAI_API_KEY?.trim();
  const secret = passSecret(process.env);
  if (!secret || process.env.VOICE_AGENT_ENABLED === "false") {
    return fail(response, 503, "voice_not_configured", "The voice assistant is not available right now.");
  }

  let body: { session_id?: unknown; voice?: unknown; page_path?: unknown; variant?: unknown; engine?: unknown; lang?: unknown; carry?: unknown };
  try {
    body = (typeof request.body === "string" ? JSON.parse(request.body) : request.body) ?? {};
  } catch {
    return fail(response, 400, "bad_request", "Invalid request body.");
  }
  const resumedId = typeof body.session_id === "string" && /^[0-9a-f-]{36}$/.test(body.session_id) ? body.session_id : null;
  const voiceId = typeof body.voice === "string" ? body.voice.slice(0, 40) : null;
  const pagePath = typeof body.page_path === "string" && body.page_path.startsWith("/") ? body.page_path.slice(0, 200) : "/";
  // Which set of instructions: only the names known here are accepted, never free text.
  const variant = body.variant === "lean" ? "lean" : null;

  const ip = header(request.headers, "x-forwarded-for").split(",")[0]?.trim() || "unknown";
  if (!allowed(ip, Date.now())) {
    response.setHeader("Retry-After", "60");
    return fail(response, 429, "rate_limited", "Too many calls started. Please try again in a minute.");
  }

  if (body.engine === "gemini") {
    const language = gemini.languageCodes.find((code) => code === body.lang) ?? null;
    return geminiGrant(response, { secret, resumedId, voiceId, pagePath, language, carry: resumedId ? body.carry : null });
  }

  // The earlier engine: it needs its own key.
  if (!xaiKey) return fail(response, 503, "engine_not_configured", "This voice engine is not set up on this server.");
  const apiKey = xaiKey;
  let token: string;
  let expiresAt = Math.floor(Date.now() / 1000) + limits.tokenTtlSeconds;
  try {
    const minted = await fetch(XAI_CLIENT_SECRETS_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ expires_after: { seconds: limits.tokenTtlSeconds } }),
      signal: AbortSignal.timeout(8000),
    });
    if (!minted.ok) {
      console.error("voice token: xAI refused", minted.status);
      return fail(response, 502, "voice_unavailable", "The voice service is not available right now. Please try again shortly.");
    }
    const data = (await minted.json()) as { value?: string; expires_at?: number };
    if (!data.value) return fail(response, 502, "voice_unavailable", "The voice service returned an unexpected reply.");
    token = data.value;
    expiresAt = data.expires_at ?? expiresAt;
  } catch (error) {
    console.error("voice token: xAI unreachable", error instanceof Error ? error.name : "error");
    return fail(response, 502, "voice_unavailable", "The voice service could not be reached. Please try again shortly.");
  }

  // With an ElevenLabs key the replies are spoken by an Indian library voice; without one, by xAI.
  const speechKey = process.env.ELEVENLABS_API_KEY?.trim();
  const menuVoice = voiceOption(voiceId).id;
  const expressive = Boolean(speechKey && elevenVoices[menuVoice]);
  const sessionId = resumedId ?? randomUUID();
  // "Send the details on WhatsApp" is offered only when the CRM hook is configured.
  const industry = industryOf(pagePath);
  const whatsapp = Boolean(hookFor(process.env, industry));
  const built = buildSession({ voiceId, pagePath, greetingPick: Math.floor(Math.random() * 1000), expressive, variant, whatsapp });
  const profiles: SessionGrant["profiles"] = {};
  for (const language of Object.keys(built.wrapUp)) {
    profiles[language] = {
      voice: built.session.voice,
      speed: built.session.audio.output.speed,
      replace: built.session.replace,
      wrap_up: built.wrapUp[language],
      idle_goodbye: built.idleGoodbye[language],
    };
  }

  const grant: SessionGrant = {
    session_id: sessionId,
    token,
    expires_at: expiresAt,
    ws_url: `${XAI_REALTIME_URL}?model=${MODEL}`,
    simulated: false,
    session: built.session,
    greeting: built.greeting,
    notice: "",
    wrap_up: built.wrapUp.en ?? "",
    idle_goodbye: built.idleGoodbye.en ?? "",
    language: "en",
    persona_name: built.persona.name,
    voice: built.session.voice,
    profiles,
    speech: expressive && speechKey ? { url: speechEngine.endpoint, token: issueSpeakPass(speechKey, menuVoice, sessionId, speechEngine.passTtlSeconds), sample_rate: speechEngine.sampleRate } : null,
    whatsapp: whatsapp ? { url: "/api/voice/whatsapp", token: issueSendPass(secret, sessionId, limits.maxSessionSeconds + 120, Date.now(), industry) } : null,
    max_session_seconds: limits.maxSessionSeconds,
    max_idle_checkins: limits.maxIdleCheckins,
    voice_switch: "session_update",
  };
  response.status(200).json(grant);
}

/** The same call, answered by Gemini 4 Live: one model listens, thinks and speaks. */
async function geminiGrant(
  response: ResponseLike,
  input: { secret: string; resumedId: string | null; voiceId: string | null; pagePath: string; language: string | null; carry: unknown },
): Promise<void> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return fail(response, 503, "engine_not_configured", "This voice engine is not set up on this server.");

  const settings = geminiSettings(process.env);
  const voice = geminiVoice(input.voiceId, settings.voice);
  const carry = (input.carry && typeof input.carry === "object" ? input.carry : null) as { handle?: unknown; locale?: unknown; preference?: unknown } | null;
  const handle = typeof carry?.handle === "string" && /^[A-Za-z0-9_-]{8,400}$/.test(carry.handle) ? carry.handle : null;
  const preference = carry ? readPreference(carry.preference) : defaultPreference;
  const asked = knownLocale(carry?.locale) ?? input.language ?? settings.locale;
  // Never a foreign accent that the preference does not call for, whatever the page says.
  const locale = voice.native ? settings.locale : conditioningFor(preference, asked);

  const sessionId = input.resumedId ?? randomUUID();
  const industry = industryOf(input.pagePath);
  const whatsapp = Boolean(hookFor(process.env, industry));
  // The assistant's name and its Hindi verb forms follow the voice's gender.
  const speaker = personaFor(voice.gender === "female" ? "zara" : "raju");
  const manner = { opening: `# HOW YOU SPEAK: MASTER VOICE PROMPT\n${masterVoice(speaker.name, speaker.gender)}`, closing: onThisCall(speaker.name, voice, preference, whatsapp) };
  const built = buildSession({ voiceId: voice.gender === "female" ? "zara" : "raju", pagePath: input.pagePath, greetingPick: Math.floor(Math.random() * 1000), expressive: false, whatsapp, manner });
  const instructions = built.session.instructions;
  const now = Date.now();
  const expiresAt = Math.floor(now / 1000) + limits.maxSessionSeconds + 120;

  let token: string;
  try {
    const minted = await fetch(gemini.tokenUrl, {
      method: "POST",
      headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({
        uses: 1,
        // The call may run this long; a new connection may only be opened in the first two minutes.
        expireTime: new Date(expiresAt * 1000).toISOString(),
        newSessionExpireTime: new Date(now + limits.tokenTtlSeconds * 1000).toISOString(),
        // With no field mask the whole setup comes from here and the browser's own is ignored.
        bidiGenerateContentSetup: {
          model: `models/${settings.model}`,
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice.id } }, languageCode: locale },
          },
          systemInstruction: { parts: [{ text: instructions }] },
          tools: [{ functionDeclarations: built.session.tools.map((tool) => ({ name: tool.name, description: tool.description, parametersJsonSchema: tool.parameters, behavior: "BLOCKING" as string })).concat(callTools) }],
          // Google's own detection of speech; a voice over the assistant's stops it (both are the defaults, written out).
          realtimeInputConfig: { automaticActivityDetection: { silenceDurationMs: gemini.silenceMs }, activityHandling: "START_OF_ACTIVITY_INTERRUPTS" },
          // The service names the conversation, so that a new connection can take it over.
          sessionResumption: handle ? { handle } : {},
          inputAudioTranscription: {},
          outputAudioTranscription: {},
        },
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!minted.ok) {
      console.error("voice token: Gemini refused", minted.status);
      return fail(response, 502, "voice_unavailable", "The voice service is not available right now. Please try again shortly.");
    }
    const data = (await minted.json()) as { name?: string };
    if (!data.name) return fail(response, 502, "voice_unavailable", "The voice service returned an unexpected reply.");
    token = data.name;
  } catch (error) {
    console.error("voice token: Gemini unreachable", error instanceof Error ? error.name : "error");
    return fail(response, 502, "voice_unavailable", "The voice service could not be reached. Please try again shortly.");
  }

  const profiles: SessionGrant["profiles"] = {};
  for (const language of Object.keys(built.wrapUp)) {
    profiles[language] = { voice: built.session.voice, speed: 1, replace: {}, wrap_up: built.wrapUp[language], idle_goodbye: built.idleGoodbye[language] };
  }
  const grant: SessionGrant = {
    engine: "gemini",
    session_id: sessionId,
    token,
    expires_at: expiresAt,
    ws_url: gemini.wsUrl,
    simulated: false,
    session: { ...built.session, instructions },
    greeting: built.greeting,
    notice: "",
    wrap_up: built.wrapUp.en ?? "",
    idle_goodbye: built.idleGoodbye.en ?? "",
    language: "en",
    persona_name: built.persona.name,
    voice: voice.id,
    profiles,
    speech: null,
    whatsapp: whatsapp ? { url: "/api/voice/whatsapp", token: issueSendPass(input.secret, sessionId, limits.maxSessionSeconds + 120, Date.now(), industry) } : null,
    max_session_seconds: limits.maxSessionSeconds,
    max_idle_checkins: limits.maxIdleCheckins,
    voice_switch: "reconnect",
    gemini: { model: settings.model, locale, native: voice.native, preference },
  };
  response.status(200).json(grant);
}
