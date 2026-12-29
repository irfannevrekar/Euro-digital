/**
 * Mood cues: how the assistant tells the speech engine HOW to say something.
 *
 * The assistant writes a cue in round brackets, for example "(sighs) उफ़…". Round brackets are
 * used because the xAI voice service removes square-bracket tags from the text it returns
 * (measured 11 Dec 2026). On the way to ElevenLabs a known cue becomes one of its audio tags,
 * "[sighs]", which the v4 Turbo model performs as a sound or a tone of voice instead of
 * reading it out (checked by transcribing the result). Cues are never shown in the captions.
 *
 * No browser or server APIs here: used on both sides.
 */

/** Cue the assistant may write → audio tag documented by ElevenLabs. */
export const cues: Record<string, string> = {
  laughs: "[laughs]",
  chuckles: "[chuckles]",
  sighs: "[sighs]",
  excited: "[excited]",
  curious: "[curious]",
  thoughtful: "[thoughtful]",
  surprised: "[surprised]",
  happy: "[happy]",
  sad: "[sad]",
  whispers: "[whispers]",
};

/** Spellings the model also produces for the same cue. */
const aliases: Record<string, string> = {
  laugh: "laughs",
  laughing: "laughs",
  chuckle: "chuckles",
  chuckling: "chuckles",
  sigh: "sighs",
  sighing: "sighs",
  excitedly: "excited",
  curiously: "curious",
  thinking: "thoughtful",
  thoughtfully: "thoughtful",
  surprise: "surprised",
  happily: "happy",
  sadly: "sad",
  whisper: "whispers",
  whispering: "whispers",
};

/**
 * A cue-shaped piece of text: one to three plain lower-case English words in round brackets.
 * Capitals, digits and hyphens are left alone, so "(CRM)" or "(AED 499)" stay what they are.
 */
const CUE = /\(\s*([A-Za-z]?[a-z]+(?: [a-z]+){0,2})\s*\)/g;

function tidy(text: string): string {
  return text
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\s+([,.!?।…])/g, "$1")
    .trimStart();
}

/** For the captions: every cue is removed, known or not. */
export function stripCues(text: string): string {
  return tidy(text.replace(CUE, ""));
}

/** For the speech engine: known cues become audio tags, anything else cue-shaped is dropped. */
export function cuesToTags(text: string): string {
  return tidy(
    text.replace(CUE, (_match, word: string) => {
      const key = word.toLowerCase();
      return cues[aliases[key] ?? key] ?? "";
    }),
  );
}
