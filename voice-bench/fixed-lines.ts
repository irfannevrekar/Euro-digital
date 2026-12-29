/**
 * Script test: the SAME sentences, spoken word for word by every xAI voice, written three ways.
 *   roman  Hindi in English letters (what the site sent before)
 *   mixed  Hindi in Devanagari, English words in Latin letters
 *   deva   everything in Devanagari, English words transliterated
 * plus an English-heavy Hinglish line both ways, and one English-only line both ways. Only the spelling changes, so any change in sound is caused by it.
 *
 *   node --import tsx voice-bench/fixed-lines.ts [voice ...]
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { apiKey, hide, OUT_DIR, run, save } from "./lib.ts";

export const LINES = {
  roman:
    "Achha, toh aapke business mein leads kaise aate hain? Dekhiye, jaise hi koi naya lead aata hai, hamara AI agent use turant call karta hai, aur site visit bhi wahin se book ho jaati hai. Theek hai, thoda time dijiye. Aapki team ko kal tak update mil jayega.",
  mixed:
    "अच्छा, तो आपके business में leads कैसे आते हैं? देखिए, जैसे ही कोई नया lead आता है, हमारा AI agent उसे तुरंत call करता है, और site visit भी वहीं से book हो जाती है। ठीक है, थोड़ा time दीजिए। आपकी team को कल तक update मिल जाएगा।",
  deva:
    "अच्छा, तो आपके बिज़नेस में लीड्स कैसे आते हैं? देखिए, जैसे ही कोई नया लीड आता है, हमारा एआई एजेंट उसे तुरंत कॉल करता है, और साइट विज़िट भी वहीं से बुक हो जाती है। ठीक है, थोड़ा टाइम दीजिए। आपकी टीम को कल तक अपडेट मिल जाएगा।",
  english: "Yes, it works with Salesforce. We connect to your CRM through integrations, APIs or webhooks, so your team does not have to change anything.",
  // English-heavy Hinglish: here the English words carry most of the sound.
  heavy_mixed:
    "Actually हमारी sales team का follow-up process पूरी तरह automated है, और marketing campaigns के leads directly CRM dashboard में update होते हैं। Basically आपको manually कुछ नहीं करना पड़ता।",
  heavy_deva:
    "एक्चुअली हमारी सेल्स टीम का फ़ॉलो-अप प्रोसेस पूरी तरह ऑटोमेटेड है, और मार्केटिंग कैंपेन्स के लीड्स डायरेक्टली सीआरएम डैशबोर्ड में अपडेट होते हैं। बेसिकली आपको मैन्युअली कुछ नहीं करना पड़ता।",
  // The English line again, spelt the way an Indian speaker says it.
  english_deva: "यस, इट वर्क्स विद सेल्सफ़ोर्स। वी कनेक्ट टू योर सीआरएम थ्रू इंटीग्रेशन्स, एपीआईज़ ऑर वेबहुक्स, सो योर टीम डज़ नॉट हैव टू चेंज एनीथिंग।",
};

async function voiceIds(): Promise<{ id: string; gender: string }[]> {
  const response = await fetch("https://api.x.ai/v1/tts/voices", { headers: { Authorization: `Bearer ${apiKey()}` } });
  if (!response.ok) throw new Error(`voices HTTP ${response.status}`);
  const body = (await response.json()) as { voices?: { voice_id: string; gender?: string }[] };
  return (body.voices ?? []).map((voice) => ({ id: voice.voice_id.toLowerCase(), gender: voice.gender ?? "" }));
}

const label = process.env.BENCH_LABEL ?? "fixed";
// BENCH_LINES=<json file of id → text> replaces the lines above; BENCH_TAKES repeats each voice.
const lines: Record<string, string> = process.env.BENCH_LINES ? (JSON.parse(readFileSync(process.env.BENCH_LINES, "utf8")) as Record<string, string>) : LINES;
const takes = Number(process.env.BENCH_TAKES ?? 1);
const instructions = process.env.BENCH_INSTRUCTIONS
  ? readFileSync(process.env.BENCH_INSTRUCTIONS, "utf8")
  : (JSON.parse(readFileSync(new URL("./baseline/ara.json", import.meta.url), "utf8")) as { instructions: string }).instructions;

const all = await voiceIds();
const wanted = process.argv.slice(2);
const queue = all
  .filter((voice) => wanted.length === 0 || wanted.includes(voice.id))
  .flatMap((voice) => Array.from({ length: takes }, (_, take) => ({ ...voice, take: takes > 1 ? `-${take + 1}` : "" })));
save(join(OUT_DIR, "voices.json"), JSON.stringify(all, null, 1));
console.log(`${queue.length} voices`);

const worker = async (): Promise<void> => {
  for (let voice = queue.shift(); voice; voice = queue.shift()) {
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      try {
        const result = await run({
          id: `${label}/${voice.id}${voice.take}`,
          voice: voice.id,
          instructions,
          steps: Object.keys(lines).map((key) => ({ kind: "say" as const, id: key, text: lines[key]! })),
        });
        console.log(`${voice.id} ${result.turns.map((turn) => `${turn.id}=${turn.seconds}s`).join(" ")}`);
        break;
      } catch (error) {
        console.log(`${voice.id} attempt ${attempt} failed: ${hide(String(error))}`);
      }
    }
  }
};
await Promise.all(Array.from({ length: Number(process.env.BENCH_PARALLEL ?? 4) }, worker));
process.exit(0);
