/**
 * The separate speech engine: ElevenLabs speaks the assistant's replies when ELEVENLABS_API_KEY
 * is set on the server. Without the key the xAI voice is used, as before. Server only.
 *
 * Model: Eleven v4 Turbo, the one ElevenLabs recommends for real-time agents. It performs
 * audio tags such as [sighs] (checked 11 Dec 2026 by transcribing its output: the tag came
 * out as a sound; the older Flash v2.5 read the word aloud) and covers 90+ languages.
 */
export const speechEngine = {
  model: "eleven_v4_turbo",
  sampleRate: 24000,
  endpoint: "/api/voice/speak",
  /** Longest piece of text spoken in one request. A reply is cut into sentences well below this. */
  maxCharsPerRequest: 600,
  /** Lifetime of the pass the browser uses for the speech endpoint: a call plus reconnect margin. */
  passTtlSeconds: 600,
  /** Characters one visitor (IP address) may have spoken per hour, per server instance. */
  charsPerHourPerIp: 20_000,
  /** Characters all visitors together may have spoken per day, per server instance. */
  charsPerDay: 150_000,
};

/** Voice menu id → ElevenLabs library voice. All are Indian speakers from the shared library. */
export const elevenVoices: Record<string, string> = {
  zara: "OtEfb2LVzIE45wdYe54M",
  sia: "KYiVPerWcenyBTIvWbfY",
  simran: "9w21nMuk8CWXIME31V1S",
  "riya-rao": "mfMM3ijQgz8QtMeKifko",
  raju: "zT03pEAEi0VHKciJODfn",
  viraj: "iWNf11sz1GrUE4ppxTOL",
};
