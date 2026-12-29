/**
 * How the visitor wants to be spoken to, kept for one call of the Gemini engine: the object
 * the owner specified on 17 Dec 2026. The assistant changes it with the tool
 * set_speaking_preference, only when the visitor asks for something; simply answering in the
 * visitor's language needs no change here. Used in the browser and on the server, so every
 * value that crosses between them is taken from a list below, never free text.
 */

export interface SpeakingPreference {
  activeLanguage: string;
  activeLocale: string;
  activeAccent: string;
  activeDialect: string;
  speakingStyle: string;
  speakingSpeed: string;
  codeSwitching: boolean;
  explicitLanguagePreference: boolean;
}

/**
 * Language → locale code. All are in Google's table of Live API languages (read 17 Dec 2026)
 * except hi-IN, which the table lists as `hi`; the service was asked and accepts hi-IN.
 */
export const languageLocales: Record<string, string> = {
  Hindi: "hi-IN",
  Hinglish: "hi-IN",
  English: "en-IN",
  Odia: "or",
  Bengali: "bn",
  Marathi: "mr",
  Gujarati: "gu",
  Punjabi: "pa",
  Tamil: "ta",
  Telugu: "te",
  Kannada: "kn",
  Malayalam: "ml",
  Urdu: "ur",
  Assamese: "as",
  Nepali: "ne",
  Arabic: "ar",
  Spanish: "es",
  French: "fr",
  German: "de",
  Italian: "it",
  Portuguese: "pt-BR",
  Mandarin: "zh-Hans",
  Japanese: "ja",
  Korean: "ko",
  Other: "",
};

/** English accents that have a locale of their own in Google's table. */
export const accentLocales: Record<string, string> = {
  "Neutral Indian": "en-IN",
  British: "en-GB",
  American: "en-US",
  Australian: "en-AU",
  Singaporean: "en-SG",
  "Neutral international": "en",
};

export const dialects = [
  "Urban Conversational Hindi", "Delhi Hindi", "Mumbai Hindi", "Lucknow Hindi", "North Indian Hindi", "Casual Hinglish",
  "Formal Hindi", "Simple Hindi", "Pure Hindi", "Bhojpuri", "Awadhi", "Haryanvi", "Rajasthani", "Standard",
];
export const styles = ["Professional Friendly", "Casual", "Formal", "Simple"];
export const speeds = ["Slow", "Natural", "Fast"];

/** A call starts in English and follows the visitor from there (the owner, 18 Dec 2026). */
export const defaultPreference: SpeakingPreference = {
  activeLanguage: "English",
  activeLocale: "en-IN",
  activeAccent: "Neutral Indian",
  activeDialect: "Standard",
  speakingStyle: "Professional Friendly",
  speakingSpeed: "Natural",
  codeSwitching: false,
  explicitLanguagePreference: false,
};

const pick = (value: unknown, allowed: readonly string[], otherwise: string): string => {
  const asked = typeof value === "string" ? value.trim().toLowerCase() : "";
  return allowed.find((entry) => entry.toLowerCase() === asked) ?? otherwise;
};

const isForeign = (accent: string): boolean => accent !== "Neutral Indian";

/** The preference after the visitor asked for something. Only what they asked for changes. */
export function changePreference(current: SpeakingPreference, asked: Record<string, unknown>): SpeakingPreference {
  const next = { ...current };
  next.activeLanguage = pick(asked.language, Object.keys(languageLocales), current.activeLanguage);
  next.activeAccent = pick(asked.accent, Object.keys(accentLocales), current.activeAccent);
  // The accents in the list are accents of English: asked for one without naming a language, the visitor is listening to English.
  if (isForeign(next.activeAccent) && next.activeAccent !== current.activeAccent && asked.language === undefined) next.activeLanguage = "English";
  // Leaving English leaves its accent behind, unless one was asked for in the same breath.
  if (next.activeLanguage !== "English" && asked.accent === undefined) next.activeAccent = "Neutral Indian";
  // A way of speaking Hindi asked for by a visitor who was only being followed into Hindi: Hindi is now asked for.
  const hindiWay = pick(asked.dialect, dialects, "Standard") !== "Standard";
  if (hindiWay && asked.language === undefined && !["Hindi", "Hinglish"].includes(next.activeLanguage)) {
    next.activeLanguage = "Hindi";
    next.activeAccent = "Neutral Indian";
    next.explicitLanguagePreference = true;
  }
  const dialectOf = next.activeLanguage === "Hindi" || next.activeLanguage === "Hinglish" ? "Urban Conversational Hindi" : "Standard";
  next.activeDialect = pick(asked.dialect, dialects, next.activeLanguage === current.activeLanguage ? current.activeDialect : dialectOf);
  next.speakingStyle = pick(asked.style, styles, current.speakingStyle);
  next.speakingSpeed = pick(asked.speed, speeds, current.speakingSpeed);
  next.codeSwitching = !["Pure Hindi"].includes(next.activeDialect) && next.activeLanguage !== "English";
  if (asked.language !== undefined) next.explicitLanguagePreference = true;
  next.activeLocale = localeOf(next);
  return next;
}

/** The locale that belongs to a preference. An unlisted language keeps the Hindi one: the model still speaks it. */
export function localeOf(preference: SpeakingPreference): string {
  if (preference.activeLanguage === "English") return accentLocales[preference.activeAccent] ?? "en-IN";
  return languageLocales[preference.activeLanguage] || defaultPreference.activeLocale;
}

/** A preference that came from the browser, rebuilt from the lists: anything unknown becomes the default. */
export function readPreference(value: unknown): SpeakingPreference {
  const from = value && typeof value === "object" ? (value as Partial<Record<keyof SpeakingPreference, unknown>>) : {};
  const read = changePreference(defaultPreference, {
    language: from.activeLanguage,
    accent: from.activeAccent,
    dialect: from.activeDialect,
    style: from.speakingStyle,
    speed: from.speakingSpeed,
  });
  return { ...read, explicitLanguagePreference: from.explicitLanguagePreference === true };
}

const FOREIGN_ENGLISH = new Set(["en-GB", "en-US", "en-AU", "en-SG", "en"]);

/** A locale code sent by the browser, if it is one of ours. */
export function knownLocale(value: unknown): string | null {
  return typeof value === "string" && (Object.values(accentLocales).includes(value) || (value !== "" && Object.values(languageLocales).includes(value)) || value === "hi") ? value : null;
}

/**
 * The locale the voice must be conditioned on for a preference, given the one it has now.
 * Google fixes it when a connection opens ("contextUpdate" takes instructions and tools only;
 * a locale in it was refused, 17 Dec 2026), so a different one means a new connection that
 * takes the conversation over.
 *
 * That is done for one case only, the accents of English, because it is the one where it was
 * needed: the same line asked for in a British accent was heard as British 8 times of 8 on
 * en-GB and 4 of 8 on hi-IN, while Indian English did as well on hi-IN as on en-IN (5 of 6
 * each; a second model was the listener, see voice-bench/gemini-accent.ts). Other languages
 * switch inside the running session, from the first word.
 */
export function conditioningFor(preference: SpeakingPreference, current: string): string {
  const wanted = localeOf(preference);
  if (FOREIGN_ENGLISH.has(wanted)) return wanted;
  // Back from a foreign accent: the locale a call starts with, on which the switches were tried.
  return FOREIGN_ENGLISH.has(current) ? defaultPreference.activeLocale : current;
}
