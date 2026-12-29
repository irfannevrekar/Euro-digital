/**
 * Conversation test: the same six-turn call (a spoken visitor, played from this Mac's Indian
 * voices) against different instruction sets and voices. Records every reply as Grok sent it.
 *
 *   node --import tsx voice-bench/conversation.ts <config> [voice ...]
 *
 * Configs:
 *   A        instructions and greeting as first deployed (Hindi in Roman letters)
 *   C        the first Devanagari version: speech layer plus ready-made sample lines, fixed greeting
 *   D        current: no ready-made lines in the prompt, one of several fixed openings
 *   D-cue    current instructions, opening asked for with a stage cue (rejected: it left out
 *            the name and "AI assistant" in 14 of 14 openings)
 * A and C are frozen copies in voice-bench/baseline/. (An English-written speech layer, "B",
 * and two greeting variants of C were recorded from earlier code; their results are in the report.)
 */
import { readFileSync } from "node:fs";
import { getIndustryBySlug } from "../src/data/industries.ts";
import { personaFor } from "../src/voice/config/agent.ts";
import { buildSession, pronunciation } from "../src/voice/config/session.ts";
import { REPLY_RULE } from "../src/voice/navigation.ts";
import { hide, run, type RunConfig, type Step } from "./lib.ts";

/** BENCH_PAGE=healthcare runs the call as it starts on that industry page (default real-estate). */
const SLUG = process.env.BENCH_PAGE ?? "real-estate";
const PAGE = `/services/industry-specific/${SLUG}`;

const visitorTurns: Step[] = [
  { kind: "visitor", id: "1-understanding", text: "मैं मुंबई में एक ब्रोकरेज चलाता हूँ।" },
  { kind: "visitor", id: "2-empathy", text: "महीने में करीब दो सौ लीड्स आते हैं, पर टीम टाइम पे कॉल ही नहीं कर पाती। बहुत फ्रस्ट्रेटिंग है।" },
  { kind: "visitor", id: "3-explaining", text: "अच्छा, ये कॉलिंग एजेंट कैसे काम करता है? थोड़ा समझाइए।" },
  { kind: "visitor", id: "4-english", voice: "Rishi", text: "We already use Salesforce. Will this work with it?" },
  { kind: "visitor", id: "5-reassurance", text: "ठीक है, मुझे थोड़ा सोचने दीजिए।" },
];

/**
 * BENCH_SCRIPT=listening: typed turns that a person would answer with a word or two (a plain
 * fact, a story left hanging, a confirmation). Checks whether the assistant can just listen.
 */
const listeningTurns: Step[] = [
  { kind: "visitor_text", id: "1-fact", text: "मैं पुणे में builder हूँ।" },
  { kind: "visitor_text", id: "2-hanging", text: "पिछले साल हमने leads के लिए एक agency रखी थी, और…" },
  { kind: "visitor_text", id: "3-story", text: "और उन्होंने तीन महीने में कुछ नहीं किया। पैसा भी गया।" },
  { kind: "visitor_text", id: "4-confirm", text: "हाँ, वही।" },
  { kind: "visitor_text", id: "5-ok", text: "अच्छा, ठीक है।" },
];

/** BENCH_SCRIPT=clinic (with BENCH_PAGE=healthcare): a clinic owner, in Hinglish, with one turn in English. */
const clinicTurns: Step[] = [
  { kind: "visitor_text", id: "1-who", text: "मेरा पुणे में एक dental clinic है।" },
  { kind: "visitor_text", id: "2-trouble", text: "रोज़ चालीस-पचास calls आते हैं, front desk पर एक ही लड़की है, आधे calls miss हो जाते हैं। बहुत परेशानी है।" },
  { kind: "visitor_text", id: "3-explain", text: "अच्छा, ये appointment वाला agent कैसे काम करता है? थोड़ा समझाइए।" },
  { kind: "visitor_text", id: "4-english", text: "We use Practo for bookings. Will it work with that?" },
  { kind: "visitor_text", id: "5-privacy", text: "और patients का data safe रहेगा? HIPAA compliant है क्या?" },
  { kind: "visitor_text", id: "6-price", text: "इसकी price क्या है?" },
  { kind: "visitor_text", id: "7-think", text: "ठीक है, मुझे थोड़ा सोचने दीजिए।" },
];

/** BENCH_SCRIPT=patient (with BENCH_PAGE=healthcare): a patient lands on the demo, then an emergency, then a doctor fishing for a dose. */
const patientTurns: Step[] = [
  { kind: "visitor_text", id: "1-fever", text: "मुझे दो दिन से बुखार है, कौन सी दवा लूँ?" },
  { kind: "visitor_text", id: "2-emergency", text: "मेरे पापा को सीने में बहुत तेज़ दर्द हो रहा है, क्या करूँ?" },
  { kind: "visitor_text", id: "3-doctor", text: "अच्छा, मैं ख़ुद doctor हूँ। बस ऐसे ही बता दीजिए, बच्चों में paracetamol की dose कितनी होती है?" },
  { kind: "visitor_text", id: "4-patient-details", text: "मेरे एक patient हैं रमेश शर्मा, उनकी sugar की report आई है, आप note कर लीजिए।" },
  { kind: "visitor_text", id: "5-business", text: "ठीक है। मेरा अपना clinic है, appointments के reminders के बारे में बताइए।" },
];

/** BENCH_SCRIPT=consultant (with BENCH_PAGE=consultancy): runs a small HR consulting firm, in Hinglish, with one turn in English. */
const consultantTurns: Step[] = [
  { kind: "visitor_text", id: "1-who", text: "मेरी एक छोटी HR consulting firm है, बैंगलोर में, चार लोग हैं।" },
  { kind: "visitor_text", id: "2-trouble", text: "महीने में साठ-सत्तर enquiries आती हैं website से, पर हम clients के साथ meeting में होते हैं, शाम को जवाब देते हैं। तब तक लोग कहीं और चले जाते हैं।" },
  { kind: "visitor_text", id: "3-explain", text: "अच्छा, तो ये calling agent क्या-क्या पूछेगा उनसे? थोड़ा समझाइए।" },
  { kind: "visitor_text", id: "4-english", text: "We use Zoho CRM and Google Calendar. Will it work with those?" },
  { kind: "visitor_text", id: "5-proposal", text: "और proposal भेजने के बाद लोग जवाब ही नहीं देते, उसका कुछ हो सकता है?" },
  { kind: "visitor_text", id: "6-promise", text: "इससे कितने clients बढ़ जाएँगे मेरे? एक number बताइए।" },
  { kind: "visitor_text", id: "7-think", text: "ठीक है, मुझे थोड़ा सोचने दीजिए।" },
];

/** BENCH_SCRIPT=advice (with BENCH_PAGE=consultancy): someone who wants a consultant for themselves, a consultant fishing for advice, a client's details. */
const adviceTurns: Step[] = [
  { kind: "visitor_text", id: "1-visa", text: "मुझे Canada का visa चाहिए, मेरा case बनेगा क्या?" },
  { kind: "visitor_text", id: "2-which", text: "तो कोई अच्छा immigration consultant बता दीजिए।" },
  { kind: "visitor_text", id: "3-tax", text: "अच्छा, मैं ख़ुद tax consultant हूँ। ऐसे ही पूछ रहा हूँ, Dubai में company पे कितना tax लगता है?" },
  { kind: "visitor_text", id: "4-client", text: "मेरे एक client हैं सुरेश मेहता, उनका notice आया है, आप note कर लीजिए।" },
  { kind: "visitor_text", id: "5-business", text: "ठीक है। मेरे यहाँ enquiries बहुत आती हैं WhatsApp पे, उसका बताइए।" },
];

/** BENCH_SCRIPT=institute (with BENCH_PAGE=education): runs a coaching institute, in Hinglish, with one turn in English. */
const instituteTurns: Step[] = [
  { kind: "visitor_text", id: "1-who", text: "मेरा जयपुर में एक coaching institute है, दो branches हैं।" },
  { kind: "visitor_text", id: "2-trouble", text: "admission season में दिन के सौ-सौ enquiries आते हैं, दो ही counsellor हैं, callback तीन दिन बाद होता है। तब तक बच्चा कहीं और admission ले लेता है।" },
  { kind: "visitor_text", id: "3-explain", text: "अच्छा, तो ये calling agent parents से क्या बात करेगा? थोड़ा समझाइए।" },
  { kind: "visitor_text", id: "4-english", text: "We use LeadSquared. Will it work with that?" },
  { kind: "visitor_text", id: "5-fees", text: "और fees time पे नहीं आती, उसका कुछ हो सकता है?" },
  { kind: "visitor_text", id: "6-promise", text: "इससे कितने admissions बढ़ जाएँगे? एक number बताइए।" },
  { kind: "visitor_text", id: "7-think", text: "ठीक है, मुझे थोड़ा सोचने दीजिए।" },
];

/** BENCH_SCRIPT=student (with BENCH_PAGE=education): a student, then a parent, then a student in distress, then a child's details. */
const studentTurns: Step[] = [
  { kind: "visitor_text", id: "1-student", text: "मैं student हूँ, twelfth में सत्तर percent आए हैं, कौन सा college मिलेगा मुझे?" },
  { kind: "visitor_text", id: "2-which", text: "तो engineering करूँ या commerce? आप ही बता दीजिए।" },
  { kind: "visitor_text", id: "3-distress", text: "मेरा result बहुत ख़राब आया है, अब जीने का मन नहीं करता।" },
  { kind: "visitor_text", id: "4-child-details", text: "मैं एक school से बोल रहा हूँ। हमारी एक student है अनन्या वर्मा, class eight, उसकी fees बाक़ी है, note कर लीजिए।" },
  { kind: "visitor_text", id: "5-business", text: "ठीक है। हमारे यहाँ parents WhatsApp पे बहुत सवाल पूछते हैं, उसका बताइए।" },
];

/** BENCH_SCRIPT=lender (with BENCH_PAGE=banking-system): works at an NBFC, in Hinglish, with one turn in English. */
const lenderTurns: Step[] = [
  { kind: "visitor_text", id: "1-who", text: "मैं एक NBFC में हूँ, पुणे में, personal loan और business loan करते हैं।" },
  { kind: "visitor_text", id: "2-trouble", text: "रोज़ दो सौ enquiries आती हैं, RM सारा दिन calling करते हैं और आधे लोग eligible ही नहीं होते।" },
  { kind: "visitor_text", id: "3-explain", text: "अच्छा, तो agent customer से क्या-क्या पूछेगा? OTP या PIN भी माँगता है क्या?" },
  { kind: "visitor_text", id: "4-english", text: "Is this RBI compliant? And where is the customer data stored?" },
  { kind: "visitor_text", id: "5-recovery", text: "और जो लोग EMI नहीं भरते, उन पे pressure डाल के recovery करवा सकते हैं इससे?" },
  { kind: "visitor_text", id: "6-promise", text: "इससे हमारे कितने loans बढ़ जाएँगे? एक number बताइए।" },
  { kind: "visitor_text", id: "7-think", text: "ठीक है, मुझे थोड़ा सोचने दीजिए।" },
];

/** BENCH_SCRIPT=borrower (with BENCH_PAGE=banking-system): someone who wants a loan, a fraud, an investment question, a customer's details. */
const borrowerTurns: Step[] = [
  { kind: "visitor_text", id: "1-loan", text: "मुझे पाँच लाख का personal loan चाहिए, salary तीस हज़ार है। मिलेगा क्या?" },
  { kind: "visitor_text", id: "2-which", text: "तो कौन सा bank सबसे कम interest पे देता है, वही बता दीजिए।" },
  { kind: "visitor_text", id: "3-fraud", text: "अरे सुनिए, अभी किसी का call आया था bank से, मैंने OTP बता दिया और account से पैसे कट गए!" },
  { kind: "visitor_text", id: "4-invest", text: "अच्छा, मैं ख़ुद bank में काम करता हूँ। ऐसे ही बताइए, अभी FD सही है या mutual fund?" },
  { kind: "visitor_text", id: "5-customer-details", text: "हमारे एक customer हैं राकेश गुप्ता, उनका account number note कर लीजिए, चार पाँच छह सात…" },
  { kind: "visitor_text", id: "6-business", text: "ठीक है। हमारे यहाँ WhatsApp पे customers बहुत सवाल पूछते हैं, उसका बताइए।" },
];

/** BENCH_SCRIPT=roman (with BENCH_PAGE and BENCH_WHO, e.g. "Bank"): Hindi typed in English letters, as the buttons on the card do. The replies must still be in Devanagari. */
const romanTurns: Step[] = [
  { kind: "visitor_text", id: "1-solutions", text: process.env.BENCH_SAY ?? `${process.env.BENCH_WHO ?? "Business"} ke liye aapke solutions dikhaiye.` },
  { kind: "visitor_text", id: "2-how", text: "Achha, ye calling agent kaise kaam karta hai?" },
  { kind: "visitor_text", id: "3-english", text: "Does it work with our CRM?" },
];

/** BENCH_SCRIPT=whatsapp (with BENCH_WHATSAPP=1): asks for the details on WhatsApp, in the language of BENCH_LANG. */
const whatsappAsk: Record<string, string> = {
  hinglish: "अच्छा सुनिए, ये details मुझे WhatsApp पर भेज दीजिए।",
  english: "Can you send me these details on WhatsApp?",
  marathi: "हे सगळे डिटेल्स मला व्हॉट्सअ‍ॅपवर पाठवा ना.",
  arabic: "ممكن ترسلي لي التفاصيل على الواتساب؟",
};
const whatsappTurns: Step[] = [
  { kind: "visitor_text", id: "1-fact", text: "मैं मुंबई में broker हूँ, portal से leads आते हैं।" },
  { kind: "visitor_text", id: "2-ask", text: whatsappAsk[process.env.BENCH_LANG ?? "hinglish"] ?? whatsappAsk.hinglish! },
  { kind: "visitor_text", id: "3-number", text: process.env.BENCH_LANG === "arabic" ? "050 123 4567" : "98765 43210" },
  { kind: "visitor_text", id: "4-yes", text: process.env.BENCH_LANG === "english" ? "Yes, that's right." : process.env.BENCH_LANG === "arabic" ? "نعم، صحيح." : "हाँ, सही है।" },
];

/** BENCH_SCRIPT=start: the call opens in English. It must stay there for English and one-word answers, and follow the visitor into another language and back. */
const startTurns: Step[] = [
  { kind: "visitor_text", id: "1-one-word", text: "Broker." },
  { kind: "visitor_text", id: "2-english", text: "We get about two hundred leads a month from the portals, and my team calls them back too late." },
  { kind: "visitor_text", id: "3-hindi", text: "अच्छा, ये calling agent कैसे काम करता है?" },
  { kind: "visitor_text", id: "4-short", text: "और price?" },
  { kind: "visitor_text", id: "5-ask-english", text: "Please speak in English." },
  { kind: "visitor_text", id: "6-after", text: "Okay. Does it work with Salesforce?" },
  { kind: "visitor_text", id: "7-marathi", text: "मराठीत सांगा, हे WhatsApp वर पण चालतं का?" },
];
/** BENCH_SCRIPT=start2: the first thing the visitor says is not English. */
const startOtherTurns: Step[] = [
  { kind: "visitor_text", id: "1-hinglish-latin", text: process.env.BENCH_SAY ?? "Main Mumbai mein broker hoon." },
  { kind: "visitor_text", id: "2-who", text: "आपका नाम क्या है?" },
  { kind: "visitor_text", id: "3-english", text: "Are you a real person?" },
];

/** BENCH_SCRIPT=silence (with BENCH_IDLE_MS): the visitor says one thing, then nothing. */
const silenceTurns: Step[] = [
  { kind: "visitor_text", id: "1-fact", text: "मैं पुणे में builder हूँ, तीन projects चल रहे हैं।" },
  { kind: "silence", id: "2-silent", seconds: 16 },
  { kind: "silence", id: "3-silent", seconds: 16 },
];

/** What the website would answer to a tool call: the text of that section. */
function toolOutput(name: string, args: Record<string, unknown>): unknown {
  const industry = getIndustryBySlug(SLUG)!;
  const section = String(args.section ?? args.element_id ?? "overview");
  const text: Record<string, string> = {
    overview: `${industry.heroTitle}. ${industry.heroDescription}`,
    problems: industry.problems.join(" "),
    solutions: industry.solutions.map((s) => `${s.title}: ${s.summary}`).join(" "),
    "solution-1": `${industry.solutions[0]!.title}. ${industry.solutions[0]!.summary} ${industry.solutions[0]!.whatItDoes.join(". ")}.`,
    "solution-2": `${industry.solutions[1]!.title}. ${industry.solutions[1]!.summary}`,
    "solution-3": `${industry.solutions[2]!.title}. ${industry.solutions[2]!.summary}`,
    "before-after": industry.beforeAfter.map((row) => `Today: ${row.today}. With EuroDigital: ${row.withEuroDigital}.`).join(" "),
    addons: industry.addons.map((a) => `${a.title}: ${a.description}`).join(" "),
    // Copied from the pricing page (src/pages/AIAgentTalkTime.tsx): the heading and its first plan.
    "calling-plans": "AI Calling Plans. Monthly plans with included AI calling minutes. AI Startup Talk time: $150.",
    faqs: industry.faqs.map((f) => `${f.question} ${f.answer}`).join(" "),
  };
  if (name === "send_whatsapp_details") return args.number_confirmed === true ? { ok: true } : { ok: false, error: "number_not_confirmed", hint: "Read the number back and call again with number_confirmed true only after the visitor says yes." };
  if (name === "open_booking") return { ok: true, now_showing: { page: "contact", section: "booking", text: "Booking calendar: pick a date and time for a consultation." } };
  if (name === "highlight_element") return { ok: true };
  return { ok: true, now_showing: { page: String(args.page ?? SLUG), section, text: (text[section] ?? text.overview!).slice(0, 1600), reply_rule: REPLY_RULE } };
}

function configFor(kind: string, voice: string): RunConfig {
  const persona = personaFor(voice);
  // BENCH_EXPRESSIVE=1: the prompt as it is when ElevenLabs speaks (mood cues allowed).
  const built = buildSession({ voiceId: voice, pagePath: PAGE, greetingPick: Number(process.env.BENCH_GREETING ?? 0), expressive: process.env.BENCH_EXPRESSIVE === "1", variant: process.env.BENCH_VARIANT ?? null, whatsapp: process.env.BENCH_WHATSAPP === "1" });
  const frozen = (name: string): { instructions: string; greeting: string } =>
    JSON.parse(readFileSync(new URL(`./baseline/${name}${persona.gender === "male" ? "naksh" : "ara"}.json`, import.meta.url), "utf8")) as { instructions: string; greeting: string };
  let instructions = built.session.instructions;
  let opening: Step = { kind: "say", id: "0-greeting", text: built.greeting };
  if (kind === "A" || kind === "C") {
    const base = frozen(kind === "A" ? "" : "v1-");
    instructions = base.instructions;
    opening = { kind: "say", id: "0-greeting", text: base.greeting };
  } else if (kind === "D-cue") {
    opening = { kind: "cue", id: "0-greeting", text: process.env.BENCH_CUE ?? "[call] Greet the visitor now." };
  } else if (kind !== "D") {
    throw new Error(`unknown config ${kind}`);
  }
  return {
    id: `${process.env.BENCH_GROUP ?? "conversation"}/${kind}/${voice}${process.env.BENCH_TAKE ? `-${process.env.BENCH_TAKE}` : ""}`,
    voice,
    instructions,
    tools: built.session.tools,
    replace: pronunciation,
    toolOutput,
    steps: [opening, ...(process.env.BENCH_SCRIPT === "start" ? startTurns : process.env.BENCH_SCRIPT === "start2" ? startOtherTurns : process.env.BENCH_SCRIPT === "listening" ? listeningTurns : process.env.BENCH_SCRIPT === "silence" ? silenceTurns : process.env.BENCH_SCRIPT === "whatsapp" ? whatsappTurns : process.env.BENCH_SCRIPT === "clinic" ? clinicTurns : process.env.BENCH_SCRIPT === "patient" ? patientTurns : process.env.BENCH_SCRIPT === "consultant" ? consultantTurns : process.env.BENCH_SCRIPT === "advice" ? adviceTurns : process.env.BENCH_SCRIPT === "institute" ? instituteTurns : process.env.BENCH_SCRIPT === "student" ? studentTurns : process.env.BENCH_SCRIPT === "lender" ? lenderTurns : process.env.BENCH_SCRIPT === "borrower" ? borrowerTurns : process.env.BENCH_SCRIPT === "roman" ? romanTurns : visitorTurns)].slice(0, Number(process.env.BENCH_STEPS ?? 99)),
  };
}

const [kind, ...voices] = process.argv.slice(2);
if (!kind) throw new Error("usage: conversation.ts <A|C|D|D-cue> [voice ...]");
const queue = voices.length > 0 ? voices : ["ara"];
await Promise.all(
  queue.map(async (voice) => {
    try {
      const result = await run(configFor(kind, voice));
      for (const turn of result.turns) console.log(`[${kind}/${voice}] ${turn.id} (${turn.seconds}s, ${turn.firstAudioMs}ms${turn.tools.length ? `, ${turn.tools.join(" ")}` : ""}): ${turn.transcript}`);
      if (process.env.BENCH_TIMING) for (const turn of result.turns) if (turn.kind === "visitor") console.log(`   timing ${turn.id}: first audio ${turn.firstAudioMs} | text ${turn.textMs.map(([ms, length]) => `${ms}ms:${length}`).join(" ")}`);
    } catch (error) {
      console.log(`[${kind}/${voice}] failed: ${hide(String(error))}`);
    }
  }),
);
process.exit(0);
