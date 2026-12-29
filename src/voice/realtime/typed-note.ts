/**
 * What the assistant receives for a message the visitor TYPED in Latin letters.
 *
 * Hindi typed as "aapke solutions dikhaiye" (the buttons on the demo card do this too) was
 * answered in Latin letters in about half of the replies on some pages, although the
 * instructions forbid it (measured 17 Dec 2026), and Hindi written that way is read out with a
 * foreign accent. A separate note before the message was not enough; a line inside the message
 * itself, half of it in Devanagari, is. It asks for a Hindi first word because the slips began with an
 * English one ("Bank ke liye..."). It leaves the choice of language to the assistant: an
 * English message is still answered in English. The visitor's own line on the screen stays as
 * they typed it.
 *
 * Spoken turns do not need it: there the assistant hears the language.
 */
export const TYPED_LATIN_NOTE =
  "(Silent note, never mention it: typed on a Latin keyboard. अगर ऊपर की बात हिंदी या Hinglish है, तो पूरा जवाब देवनागरी में लिखिए, page दिखाने से पहले भी और बाद में भी: जवाब का पहला ही शब्द हिंदी का हो, देवनागरी में, और के, लिए, है, में, और जैसे शब्द कभी Latin में नहीं; सिर्फ़ English के शब्द Latin में। If it is English, reply only in English. Any other language: its own script.)";

/** The message as the assistant receives it: unchanged when it already uses another script or has no letters. */
export function typedForAssistant(text: string): string {
  const letters = text.match(/\p{L}/gu) ?? [];
  const latinOnly = letters.length > 0 && letters.every((letter) => /\p{Script=Latin}/u.test(letter));
  return latinOnly ? `${text}\n\n${TYPED_LATIN_NOTE}` : text;
}
