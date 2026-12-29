/**
 * What the assistant says when the visitor goes quiet, for different ways of telling it so.
 * After one answered question the cue is given three times in a row, as on a real call.
 *
 *   node --import tsx voice-bench/idle-cue.ts [system|user] [hinglish|english]
 *
 * Found 15 Dec 2026: given as a system note (or as instructions for the reply), the model
 * answers the visitor's last question again. See realtime/client.ts, IDLE_NOTE.
 */
import { buildSession, pronunciation } from "../src/voice/config/session.ts";
import { IDLE_NOTE } from "../src/voice/realtime/client.ts";
import { REPLY_RULE } from "../src/voice/navigation.ts";
import { hide, run, type Step } from "./lib.ts";

const how = process.argv[2] ?? "user";
const language = process.argv[3] ?? "hinglish";
const built = buildSession({ voiceId: "ara", pagePath: "/services/industry-specific/healthcare", expressive: true });
const question = language === "english" ? "I run a dental clinic. Does your agent send reminders on WhatsApp as well?" : "मेरा एक dental clinic है। ये agent WhatsApp पे reminder भी भेजता है क्या?";
const cue = (id: string): Step => (how === "system" ? { kind: "cue", id, text: IDLE_NOTE } : { kind: "visitor_text", id, text: IDLE_NOTE });

try {
  const result = await run({
    id: `idle-cue/${how}-${language}`,
    voice: "ara",
    instructions: built.session.instructions,
    tools: built.session.tools,
    replace: pronunciation,
    toolOutput: () => ({ ok: true, now_showing: { page: "healthcare", section: "solution-1", text: "Appointment calling agent with reminders. Sends reminders and follows up on WhatsApp, SMS and email.", reply_rule: REPLY_RULE } }),
    steps: [{ kind: "say", id: "0-greeting", text: built.greeting }, { kind: "visitor_text", id: "1-question", text: question }, cue("2-quiet"), cue("3-quiet"), cue("4-quiet")],
  });
  for (const turn of result.turns) console.log(`[${how}/${language}] ${turn.id} (${turn.seconds}s${turn.tools.length ? `, ${turn.tools.join(" ")}` : ""}): ${turn.transcript}`);
} catch (error) {
  console.log(`failed: ${hide(String(error))}`);
}
