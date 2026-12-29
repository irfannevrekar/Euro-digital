/**
 * Guesses the language of one transcript turn. Used for the badge on each turn,
 * for choosing a voice and for analytics. The model decides the reply language itself.
 */

export interface DetectedLanguage {
  id: string;
  label: string;
}

const SCRIPTS: { id: string; label: string; from: number; to: number }[] = [
  { id: "hi", label: "Hindi", from: 0x0900, to: 0x097f },
  { id: "bn", label: "Bengali", from: 0x0980, to: 0x09ff },
  { id: "pa", label: "Punjabi", from: 0x0a00, to: 0x0a7f },
  { id: "gu", label: "Gujarati", from: 0x0a80, to: 0x0aff },
  { id: "or", label: "Odia", from: 0x0b00, to: 0x0b7f },
  { id: "ta", label: "Tamil", from: 0x0b80, to: 0x0bff },
  { id: "te", label: "Telugu", from: 0x0c00, to: 0x0c7f },
  { id: "kn", label: "Kannada", from: 0x0c80, to: 0x0cff },
  { id: "ml", label: "Malayalam", from: 0x0d00, to: 0x0d7f },
  { id: "ar", label: "Arabic", from: 0x0600, to: 0x06ff },
];

export const LANGUAGE_LABELS: Record<string, string> = {
  en: "English",
  hinglish: "Hinglish",
  mr: "Marathi",
  ...Object.fromEntries(SCRIPTS.map((s) => [s.id, s.label])),
};

/** Common Marathi words that Hindi does not use; both are written in Devanagari. */
const MARATHI_MARKERS = ["आहे", "नाही", "मला", "तुम्ही", "काय", "पाहिजे", "आहेत", "करा", "होय", "माझ"];

/** Romanised Hindi words that rarely appear in plain English sentences. */
const HINGLISH_MARKERS = new Set([
  "hai", "hain", "kya", "mujhe", "mujhko", "chahiye", "karo", "kar", "karna", "bhejo", "bhej",
  "haan", "nahi", "nahin", "mein", "aap", "aapka", "aapki", "kitna", "kitne", "kitni", "batao",
  "bataiye", "dijiye", "raha", "rahi", "wala", "wali", "accha", "achha", "theek", "thik", "ji",
  "kab", "kahan", "kaise", "kaun", "kyun", "abhi", "bhi", "aur", "lekin", "par", "ka", "ki", "ke",
  "ko", "se", "hoga", "hogi", "chalega", "dekhna", "dekho", "dikhao", "paas", "liye", "mera",
  "meri", "hum", "humein", "tak", "wahan", "yahan", "bilkul", "zaroor", "shukriya", "namaste",
  "baat", "tareekh", "lena", "dena", "milega", "sakta", "sakte", "sakti", "hu", "hoon", "tha", "thi",
  "aaj", "kal", "kaisa", "kaisi", "kaise", "kuch", "yeh", "woh", "bahut", "thoda", "sab", "koi",
  "apna", "apni", "tum", "ghar", "chahta", "chahti", "karni", "baje", "subah", "shaam", "raat",
  "naam", "sahi", "pe", "ho", "kijiye", "karwa", "chahte", "dekhne", "aana", "jeetega", "lagegi",
]);

function scriptCounts(text: string): { counts: Map<string, number>; latin: number } {
  const counts = new Map<string, number>();
  let latin = 0;
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    if ((code >= 0x41 && code <= 0x5a) || (code >= 0x61 && code <= 0x7a)) {
      latin += 1;
      continue;
    }
    const script = SCRIPTS.find((s) => code >= s.from && code <= s.to);
    if (script) counts.set(script.id, (counts.get(script.id) ?? 0) + 1);
  }
  return { counts, latin };
}

export function detectLanguage(text: string, fallback = "en"): DetectedLanguage {
  const trimmed = text.trim();
  if (!trimmed) return toLanguage(fallback);

  const { counts, latin } = scriptCounts(trimmed);
  let topScript = "";
  let topCount = 0;
  for (const [id, count] of counts) {
    if (count > topCount) {
      topScript = id;
      topCount = count;
    }
  }

  if (topCount > 0 && topCount >= latin * 0.5) {
    if (topScript === "hi" && MARATHI_MARKERS.some((w) => trimmed.includes(w))) {
      return toLanguage("mr");
    }
    return toLanguage(topScript);
  }
  // A Latin sentence with a little Devanagari mixed in is code-mixed speech.
  if (topScript === "hi" && topCount > 0) return toLanguage("hinglish");
  if (topCount > 0) return toLanguage(topScript);

  const tokens = trimmed.toLowerCase().match(/[a-z']+/g) ?? [];
  if (tokens.length === 0) return toLanguage(fallback);
  const hits = tokens.filter((t) => HINGLISH_MARKERS.has(t)).length;
  const needed = tokens.length <= 3 ? 1 : 2;
  if (hits >= needed && hits / tokens.length >= 0.18) return toLanguage("hinglish");
  return toLanguage("en");
}

/** Everyday English words. A few are also words of other languages ("is", "we", "will"), so two are needed. */
const ENGLISH_WORDS = new Set([
  "the", "you", "your", "what", "what's", "how", "does", "do", "can", "with", "for", "and", "this", "that", "please",
  "have", "about", "tell", "show", "much", "price", "prices", "pricing", "work", "works", "our", "we", "it", "it's", "is",
  "are", "of", "to", "i", "i'd", "i'm", "my", "would", "like", "want", "need", "will", "there", "which", "when", "where",
  "why", "who", "should", "could", "not", "don't", "from", "book", "any", "yes", "thanks", "thank",
]);

/**
 * True when a sentence in Latin letters is English, as far as its words show. detectLanguage
 * goes by the script alone and calls French, Spanish or German "en"; a typed French question
 * was then sent on as "typed in English" and answered in English (measured 21 Dec 2026).
 */
export function looksEnglish(text: string): boolean {
  if (detectLanguage(text).id !== "en") return false;
  // Accented letters (é, ñ, ü, ç): not English.
  if (/[\u00c0-\u024f]/.test(text)) return false;
  const tokens = text.toLowerCase().match(/[a-z']+/g) ?? [];
  const hits = tokens.filter((token) => ENGLISH_WORDS.has(token)).length;
  return hits >= 2 && hits / tokens.length >= 0.3;
}

function toLanguage(id: string): DetectedLanguage {
  return { id, label: LANGUAGE_LABELS[id] ?? id.toUpperCase() };
}

/** Anything shaped like a delivery tag: [laugh], [long-pause], <soft>, </whisper>. */
const DELIVERY_TAG = /\[[a-z][a-z-]{1,20}\]|<\/?[a-z][a-z-]{1,24}>/g;

/** Removes voice delivery tags such as [laugh] or <soft>…</soft>, so they are heard and never read on screen. */
export function stripDeliveryTags(text: string): string {
  return text.replace(DELIVERY_TAG, "").replace(/[ \t]{2,}/g, " ").replace(/\s+([,.!?।])/g, "$1").trimStart();
}
