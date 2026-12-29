/**
 * Settings of the website voice assistant. Plain data, safe to read in the browser and on
 * the server. No API key is here: they live only in the XAI_API_KEY and ELEVENLABS_API_KEY
 * environment variables.
 */

export type VoiceGender = "female" | "male";

export interface VoiceOption {
  /** Id used in the voice menu and the saved choice. */
  id: string;
  /** Shown in the voice menu. */
  label: string;
  gender: VoiceGender;
  /** The xAI voice of the same gender. It is what the visitor hears only if the separate speech engine is unavailable. */
  xai: string;
}

/**
 * Voices a visitor may pick: Indian speakers from the ElevenLabs voice library (their library
 * ids are in config/speech-engine.ts, on the server). The assistant's Hindi verb forms follow
 * the voice's gender. Chosen by the site
 * owner by ear on 11 Dec 2026 from a side-by-side test with the xAI voices; every xAI stock
 * voice speaks English with an American or British accent (see GROK_HINGLISH_VOICE_REPORT.md).
 */
export const voices: VoiceOption[] = [
  { id: "zara", label: "Zara", gender: "female", xai: "ara" },
  { id: "sia", label: "Sia", gender: "female", xai: "ara" },
  { id: "simran", label: "Simran", gender: "female", xai: "ara" },
  { id: "riya-rao", label: "Riya Rao", gender: "female", xai: "ara" },
  { id: "raju", label: "Raju", gender: "male", xai: "naksh" },
  { id: "viraj", label: "Viraj", gender: "male", xai: "naksh" },
];

export const defaultVoiceId = "zara";

/**
 * The assistant has one name whatever voice speaks it (the owner, 18 Dec 2026: "change the
 * name to EuroJini"). Its own Hindi verb forms still follow the gender of the voice.
 */
export const personas: Record<VoiceGender, { name: string }> = {
  female: { name: "EuroJini" },
  male: { name: "EuroJini" },
};

/** Finds a voice by its menu id, or by the xAI voice behind it (older saved choices, the benchmark). */
export function voiceOption(id: string | null | undefined): VoiceOption {
  return voices.find((voice) => voice.id === id) ?? voices.find((voice) => voice.xai === id) ?? voices.find((voice) => voice.id === defaultVoiceId) ?? voices[0]!;
}

export function personaFor(voiceId: string | null | undefined): { name: string; gender: VoiceGender } {
  const voice = voiceOption(voiceId);
  return { name: personas[voice.gender].name, gender: voice.gender };
}

export const company = {
  name: "EuroDigital",
  legalName: "Euro Digital Technologies LLC",
  about:
    "EuroDigital (Euro Digital Technologies LLC) is a digital marketing and AI automation company based in Abu Dhabi, UAE, with a team in Mumbai, India. It builds AI voice agents, chatbots, CRM, websites and marketing automation for businesses.",
  phoneUae: "+971 55 511 3655",
  phoneIndia: "+91 74074 05200",
  email: "sales@eurodigital.ae",
};

export const limits = {
  /** A conversation ends by itself after this long: the closing line starts 12 s before, at 4 min 48 s. */
  maxSessionSeconds: 300,
  /** Silence before the assistant picks the conversation up again. 12 s felt like dead air. */
  idleTimeoutMs: 7_000,
  /** Check-ins without an answer before it says goodbye. */
  maxIdleCheckins: 3,
  /** Lifetime of the one-time token the browser connects with. */
  tokenTtlSeconds: 120,
  /** New conversations one visitor (IP address) may start per minute. */
  startsPerMinutePerIp: 5,
  /** New conversations all visitors together may start per hour, per server instance. */
  startsPerHour: 120,
};

export const VOICE_STORAGE_KEY = "ed_voice";
