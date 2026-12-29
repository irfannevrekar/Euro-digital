/** Shapes shared by the voice client, the token endpoint and the page. */
import type { SpeakingPreference } from "../config/preference.js";

export interface RealtimeToolDefinition {
  type: "function";
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export interface RealtimeSessionConfig {
  instructions: string;
  voice: string;
  reasoning: { effort: "high" | "none" };
  turn_detection: { type: "server_vad"; idle_timeout_ms?: number };
  resumption: { enabled: boolean };
  audio: {
    input: {
      format: { type: "audio/pcm"; rate: number };
      transport: "json" | "binary";
      transcription: { model: string; language_hint?: string; keyterms?: string[] };
    };
    output: {
      format: { type: "audio/pcm"; rate: number };
      transport: "json" | "binary";
      speed: number;
    };
  };
  replace: Record<string, string>;
  tools: RealtimeToolDefinition[];
}

/** Where the browser gets the assistant's speech when a separate speech engine is used. */
export interface SpeechGrant {
  /** Same-site endpoint that turns text into audio. */
  url: string;
  /** Short-lived pass for that endpoint, bound to this conversation and voice. Not an API key. */
  token: string;
  sample_rate: number;
}

/** What /api/voice/token returns: a short-lived token and the full session settings. Never the API key. */
export interface SessionGrant {
  /** Which service answers the call. Absent means xAI (Grok), as before. */
  engine?: "xai" | "gemini";
  session_id: string;
  token: string;
  expires_at: number;
  ws_url: string;
  simulated: boolean;
  session: RealtimeSessionConfig;
  greeting: string;
  /** Optional line spoken after the greeting that cannot be interrupted. Empty to skip. */
  notice: string;
  wrap_up: string;
  idle_goodbye: string;
  language: string;
  persona_name: string;
  voice: string;
  profiles: Record<string, { voice: string; speed: number; replace: Record<string, string>; wrap_up?: string; idle_goodbye?: string }>;
  /** Set when the reply is spoken by a separate speech engine; the xAI audio is then only a fallback. */
  speech?: SpeechGrant | null;
  /** Where and with which pass the page asks for the details to be sent on WhatsApp; absent when not connected. */
  whatsapp?: { url: string; token: string } | null;
  max_session_seconds: number;
  max_idle_checkins: number;
  voice_switch: "session_update" | "reconnect";
  /** Gemini engine only: what this connection was opened with. */
  gemini?: {
    model: string;
    /** The locale the voice is conditioned on. Fixed for the life of the connection. */
    locale: string;
    /** A voice with a fixed Indian accent: another locale would change nothing. */
    native: boolean;
    preference: SpeakingPreference;
  };
}

/** What a new connection of the same Gemini call takes over from the one before. */
export interface GeminiCarry {
  /** Google's handle of the conversation so far; null when there is none, then it is told in words. */
  handle: string | null;
  locale: string;
  preference: SpeakingPreference;
}

export interface SessionMetrics {
  started_at: number;
  ended_at: number | null;
  connect_ms: number | null;
  first_audio_ms: number | null;
  /** One entry per user turn: end of speech to first agent audio from the voice service. */
  time_to_first_audio_ms: number[];
  /** One entry per user turn: end of the visitor's turn to the first words of the answer (text). */
  first_text_ms: number[];
  /** One entry per spoken turn: end of speech to the finished transcript of what was said. */
  recognition_ms: number[];
  /** Times the assistant picked the thread up after a silence. */
  idle_checkins: number;
  interruptions: number;
  reconnects: number;
  tools: { name: string; ok: boolean; ms: number }[];
  languages: string[];
  /** Gemini engine only: the largest number of tokens one turn counted against the per-minute limit. */
  turn_tokens?: number;
  /** Gemini engine only. Numbers about languages, connections and sound; never words. */
  gemini?: {
    /** All tokens the service counted in this call: what it is billed on, before its discount for cached ones. */
    tokens_total: number;
    /** Times the visitor asked for a language that can be told apart by its script, and how often the reply was in it. */
    languages_asked: number;
    languages_answered: number;
    /** New connections opened for another accent, and how long the line was away each time. */
    transitions: number;
    transitions_failed: number;
    transition_ms: number[];
    /** Connections that took the conversation over from Google's own record, and those that were told it in words. */
    resumed: number;
    retold: number;
    /** Most sound waiting to be played, once for each reply. */
    buffered_ms: number[];
    playback_errors: number;
    /** Replies taken up again after a mere listening sound had stopped them. */
    carried_on: number;
  };
}
