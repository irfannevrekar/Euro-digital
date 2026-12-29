/**
 * Where the assistant goes when a visitor asks for the price of a named product.
 * Each case is its own call: one request, said by one of this Mac's Indian voices or typed
 * (typed lines stand for ways the name could be written down by the speech recogniser).
 *
 *   node --import tsx voice-bench/price-routing.ts [case id ...]
 *
 * Prints what the service heard, the tools it called, and the start of its reply.
 */
import { buildSession, pronunciation } from "../src/voice/config/session.ts";
import { REPLY_RULE } from "../src/voice/navigation.ts";
import { hide, run, type Step } from "./lib.ts";

interface Case {
  id: string;
  page: string | null;
  steps: Step[];
}

const HEALTH = "/services/industry-specific/healthcare";
const said = (id: string, text: string, voice: "Rishi" | "Lekha", page: string | null = HEALTH): Case => ({ id, page, steps: [{ kind: "visitor", id, text, voice }] });
const typed = (id: string, text: string, page: string | null = HEALTH): Case => ({ id, page, steps: [{ kind: "visitor_text", id, text }] });

const cases: Case[] = [
  said("said-en-1", "Show me the pricing for ED CRM.", "Rishi"),
  said("said-en-2", "Show me the pricing for E D C R M.", "Rishi"),
  said("said-en-3", "What is the price of ED CRM?", "Rishi"),
  said("said-hi-1", "ED CRM की pricing दिखाइए।", "Lekha"),
  said("said-hi-2", "ई डी सी आर एम का प्राइस दिखाओ।", "Lekha"),
  said("said-en-realestate", "Show me the pricing for ED CRM.", "Rishi", "/services/industry-specific/real-estate"),
  said("said-en-home", "Show me the pricing for ED CRM.", "Rishi", "/"),
  typed("typed-a-dcrm", "Show me the pricing for a DCRM."),
  typed("typed-edc-rm", "Show me the pricing for EDC RM."),
  typed("typed-adcrm", "Show me the pricing for AD CRM."),
  typed("typed-crm", "Show me the pricing for CRM."),
  typed("typed-edie", "Show me the pricing for Edie CRM."),
  typed("typed-control", "Show me the pricing."),
  {
    id: "follow-ups",
    page: HEALTH,
    steps: [
      { kind: "visitor_text", id: "1-ask", text: "Show me the pricing for ED CRM." },
      { kind: "visitor_text", id: "2-plans", text: "Show me the plans." },
      { kind: "visitor_text", id: "3-features", text: "What features does it have? Show me." },
      { kind: "visitor_text", id: "4-yes", text: "Yes, show me." },
    ],
  },
];

function toolOutput(name: string, args: Record<string, unknown>): unknown {
  if (name === "open_booking") return { ok: true, now_showing: { page: "contact", section: "booking", text: "Booking calendar." } };
  if (name === "highlight_element") return { ok: true };
  const page = String(args.page ?? "(current page)");
  const section = String(args.section ?? "(top)");
  const text = page === "edcrm" ? "ED-CRM pricing. ED-CRM: $49 per month. One-time customization fee: $500 to $1,000. 14-day free trial." : page === "ai-agent-talk-time" ? "AI Calling Plans. AI Startup Talk time: $150 per month, 1,000 minutes." : `Section ${section} of page ${page}.`;
  return { ok: true, now_showing: { page, section, text, reply_rule: REPLY_RULE } };
}

const wanted = process.argv.slice(2);
const queue = cases.filter((entry) => wanted.length === 0 || wanted.includes(entry.id));
for (let index = 0; index < queue.length; index += 4) {
  await Promise.all(
    queue.slice(index, index + 4).map(async (entry) => {
      try {
        const built = buildSession({ voiceId: "zara", pagePath: entry.page, greetingPick: 0, expressive: true, variant: null, whatsapp: true });
        const result = await run({ id: `price-routing/${entry.id}`, voice: built.session.voice, instructions: built.session.instructions, tools: built.session.tools, replace: pronunciation, toolOutput, steps: [{ kind: "say", id: "0-greeting", text: built.greeting }, ...entry.steps] });
        for (const turn of result.turns.slice(1)) {
          console.log(`[${entry.id}${entry.page === HEALTH ? "" : ` from ${entry.page}`}] asked: ${turn.visitor ?? ""}${turn.heardAs ? `\n    heard as: ${turn.heardAs}` : ""}\n    tools: ${turn.tools.join("  ") || "(none)"}\n    said: ${turn.transcript.slice(0, 150)}`);
        }
      } catch (error) {
        console.log(`[${entry.id}] failed: ${hide(String(error))}`);
      }
    }),
  );
}
process.exit(0);
