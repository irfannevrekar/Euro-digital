import { accentLocales, dialects, languageLocales, speeds, styles } from "./preference.js";

/**
 * The two tools of the Gemini engine that concern the call itself. They are answered in the
 * browser (realtime/gemini-client.ts) and do nothing on the page. Server only: they go into
 * the token.
 *
 * set_speaking_preference blocks: the model waits for the result and then answers in the new
 * way. Not blocking, it sometimes recorded the wish, said nothing and left the visitor in
 * silence (2 of 3 requests in one trial call, 17 Dec 2026). end_call does not block and its
 * result is SILENT, because the goodbye is spoken in the same turn.
 */
export const callTools = [
  {
    name: "set_speaking_preference",
    behavior: "BLOCKING",
    description:
      "Records how the visitor asked to be spoken to: a language, an accent, a dialect, a speed or a level of formality. Invocation condition: the visitor explicitly asked for it (\"speak in Marathi\", \"हिंदी में बोलो\", \"British accent please\", \"थोड़ा धीरे\", \"pure Hindi\"). Not when they merely speak another language, and not for a one-time translation. Call it first, before you speak; then answer in the new way. Send only what they asked for. Accents are accents of English; a regional way of speaking Hindi is a dialect.",
    parametersJsonSchema: {
      type: "object",
      properties: {
        language: { type: "string", enum: Object.keys(languageLocales), description: "Only if they asked for a language, or asked for an accent of another language than the one you are speaking." },
        accent: { type: "string", enum: Object.keys(accentLocales), description: "Only if they asked for an accent." },
        dialect: { type: "string", enum: dialects, description: "Only if they asked for a regional or simpler or purer way of speaking." },
        style: { type: "string", enum: styles, description: "Only if they asked for it." },
        speed: { type: "string", enum: speeds, description: "Only if they asked for slower or faster." },
      },
    },
  },
  {
    name: "end_call",
    behavior: "NON_BLOCKING",
    description:
      "Ends this call after your goodbye has been heard. Invocation condition: the visitor clearly said they are finished or asked to hang up, and you are saying your short goodbye in this same turn. Never to escape a difficult question, and never on a thank you in the middle of the talk.",
    parametersJsonSchema: { type: "object", properties: {} },
  },
];
