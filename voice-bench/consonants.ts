/**
 * Consonant test. Roman spelling cannot tell त from ट, द from ड, or थ from ठ ("thoda", "theek",
 * "daal", "team" all use the same letters), so a voice reading Roman Hindi has to guess.
 * The same sentence, full of such words, is spoken from Roman and from Devanagari text, and
 * xAI's own Hindi speech recogniser writes down what it heard. Counted: how many of the ten
 * marked words come back with the right consonants.
 *
 *   node --import tsx voice-bench/consonants.ts [voice ...]
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { apiKey, hide, OUT_DIR, run, save } from "./lib.ts";

const DEVANAGARI = "ठंडा पानी थोड़ा और डालिए, दाल में तड़का बाद में लगेगा। टीम ने ताला तोड़ा नहीं, बस दरवाज़ा ढकेला था।";
const ROMAN = "Thanda paani thoda aur daliye, daal mein tadka baad mein lagega. Team ne taala toda nahi, bas darwaza dhakela tha.";
const TARGETS = ["ठंडा", "थोड़ा", "डालिए", "दाल", "तड़का", "टीम", "ताला", "तोड़ा", "दरवाज़ा", "ढकेला"];

const plain = (text: string): string => text.normalize("NFC").replace(/़/g, "").replace(/[ँं]/g, "ं");

async function hear(file: string): Promise<string> {
  const form = new FormData();
  form.append("model", "grok-voice-transcribe-2.0");
  form.append("language", "hi");
  form.append("file", new Blob([new Uint8Array(readFileSync(file))], { type: "audio/wav" }), "line.wav");
  const response = await fetch("https://api.x.ai/v1/stt", { method: "POST", headers: { Authorization: `Bearer ${apiKey()}` }, body: form, signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`recognition HTTP ${response.status}`);
  return ((await response.json()) as { text?: string }).text ?? "";
}

const instructions = (JSON.parse(readFileSync(new URL("./baseline/ara.json", import.meta.url), "utf8")) as { instructions: string }).instructions;
const voices = process.argv.slice(2).length > 0 ? process.argv.slice(2) : ["ara", "celeste", "naksh"];
const rows: unknown[] = [];
await Promise.all(
  voices.flatMap((voice) =>
    [1, 2].map(async (take) => {
      try {
        // Each spelling in its own call, so one cannot colour the other.
        for (const [script, text] of [["roman", ROMAN], ["devanagari", DEVANAGARI]] as const) {
          const result = await run({ id: `consonants/${voice}-${take}-${script}`, voice, instructions, steps: [{ kind: "say", id: script, text }] });
          const heard = await hear(join(OUT_DIR, result.turns[0]!.file));
          const words = plain(heard).split(/[^\p{L}\p{M}]+/u);
          const right = TARGETS.filter((target) => words.includes(plain(target)));
          rows.push({ voice, take, script, right: right.length, missed: TARGETS.filter((t) => !right.includes(t)).join(" "), heard });
          console.log(`${voice} take ${take} ${script}: ${right.length}/10  heard: ${heard}`);
        }
      } catch (error) {
        console.log(`${voice} take ${take} failed: ${hide(String(error))}`);
      }
    }),
  ),
);
save(join(OUT_DIR, "consonants", "result.json"), JSON.stringify(rows, null, 1));
process.exit(0);
