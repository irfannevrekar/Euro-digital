import { chromium, expect, test } from "@playwright/test";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/**
 * What was really played against what the captions say, in English, Hindi and Hinglish.
 *
 * A caller's lines are made with text to speech and played into the browser as its
 * microphone. Every piece of sound the assistant schedules is recorded on its way to the
 * loudspeaker, with the moment any of it was cut off, so the recording of each reply is
 * exactly what a visitor would have heard. That recording is written down by a speech
 * recogniser and compared with the caption of the same reply.
 *
 * Each call has three caller lines: a question, a follow-up, and a third line spoken over
 * the answer to the follow-up (an interruption), and then a silence long enough for the
 * assistant to pick the conversation up by itself. The timings of the call are printed.
 *
 * Costly (about two minutes of live call per language), so it runs only when asked:
 *
 *   npm run test:voice:played            all three languages, local server on port 5199
 *   VOICE_PLAYED=hinglish npm run …      one of them
 *   VOICE_ENGINE=gemini npm run …        the same calls with the Gemini engine
 *
 * Needs XAI_API_KEY in .env.local (to make the caller's audio and to write down the recordings).
 */

const BASE_URL = process.env.VOICE_TEST_URL ?? "http://localhost:5199";
const PAGE_PATH = "/services/industry-specific/healthcare";
const RATE = 24000;
const OUT = join(process.cwd(), "test-results", "played");

/** Seconds of quiet: before the first line (ring and greeting), after a question, before the interruption, and at the end. */
const LEAD = 15;
const ANSWER = 36;
const BARGE_AFTER = 8;
const TAIL = 46;

interface Conversation {
  name: string;
  /** Language given to the text to speech that plays the caller, and to the recogniser. */
  language: string;
  lines: [string, string, string];
}

const conversations: Conversation[] = [
  {
    name: "English",
    language: "en",
    lines: ["I run a dental clinic. How does your AI agent handle appointment booking?", "And what happens when a patient does not show up?", "Sorry, one more thing. Does it send reminders on WhatsApp as well?"],
  },
  {
    name: "Hindi",
    language: "hi",
    lines: ["मेरा दाँतों का क्लिनिक है। आपका एजेंट मरीज़ों की अपॉइंटमेंट कैसे बुक करता है?", "और अगर मरीज़ आए ही नहीं, तब क्या होता है?", "एक मिनट, एक बात और। क्या ये हिंदी में भी बात कर लेता है?"],
  },
  {
    name: "Hinglish",
    language: "hi",
    lines: ["मेरा एक dental clinic है। आपका AI agent appointment booking कैसे handle करता है?", "और अगर patient no-show कर दे, तो क्या होता है?", "एक minute, एक और बात। ये WhatsApp पे reminder भी भेजता है क्या?"],
  },
];

function apiKey(): string | null {
  if (process.env.XAI_API_KEY) return process.env.XAI_API_KEY.trim();
  const file = join(process.cwd(), ".env.local");
  if (!existsSync(file)) return null;
  return /^XAI_API_KEY=(.+)$/m.exec(readFileSync(file, "utf8"))?.[1]?.trim() ?? null;
}

function pcmOf(wav: Buffer): Buffer {
  const at = wav.indexOf("data", 12, "ascii");
  if (at < 0) throw new Error("Unexpected audio format");
  return wav.subarray(at + 8);
}

function wavOf(pcm: Buffer): Buffer {
  const header = Buffer.alloc(44);
  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVEfmt ", 8, "ascii");
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(RATE, 24);
  header.writeUInt32LE(RATE * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36, "ascii");
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

const silence = (seconds: number): Buffer => Buffer.alloc(Math.round(seconds * RATE) * 2);
const secondsOf = (pcm: Buffer): number => pcm.length / 2 / RATE;

async function speak(key: string, text: string, language: string): Promise<Buffer> {
  const response = await fetch("https://api.x.ai/v1/tts", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ text, voice_id: "leo", language, output_format: { codec: "wav", sample_rate: RATE } }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!response.ok) throw new Error(`Text to speech failed with HTTP ${response.status}`);
  return pcmOf(Buffer.from(await response.arrayBuffer()));
}

/** Writes down a recording with xAI's speech recogniser. */
async function hear(key: string, wav: Buffer, language: string): Promise<string> {
  const form = new FormData();
  form.append("model", "grok-voice-transcribe-2.0");
  form.append("language", language);
  form.append("file", new Blob([new Uint8Array(wav)], { type: "audio/wav" }), "reply.wav");
  const response = await fetch("https://api.x.ai/v1/stt", { method: "POST", headers: { Authorization: `Bearer ${key}` }, body: form, signal: AbortSignal.timeout(90_000) });
  if (!response.ok) throw new Error(`Recognition failed with HTTP ${response.status}`);
  return ((await response.json()) as { text?: string }).text ?? "";
}

const DEVANAGARI: Record<string, string> = {
  क: "k", ख: "k", ग: "g", घ: "g", ङ: "n", च: "c", छ: "c", ज: "j", झ: "j", ञ: "n", ट: "t", ठ: "t", ड: "d", ढ: "d", ण: "n",
  त: "t", थ: "t", द: "d", ध: "d", न: "n", प: "p", फ: "f", ब: "b", भ: "b", म: "m", र: "r", ल: "l", व: "v", श: "s", ष: "s", स: "s", "ं": "n", "ँ": "n",
};

/**
 * The consonants of a text, the same whichever script a word was written in: a caption says
 * "appointment" where the recogniser may write "अपॉइंटमेंट". Vowels, aspiration and
 * punctuation are dropped, so this only tells whether the same words were said.
 */
function skeleton(text: string): string {
  let latin = "";
  for (const letter of text.normalize("NFD").toLowerCase()) latin += DEVANAGARI[letter] ?? (/[a-z0-9 ]/.test(letter) ? letter : /\s/.test(letter) ? " " : "");
  return latin
    .replace(/tion/g, "sn")
    .replace(/ch/g, "C")
    .replace(/c(?=[eiy])/g, "s")
    .replace(/c/g, "k")
    .replace(/C/g, "c")
    .replace(/ph/g, "f")
    .replace(/q/g, "k")
    .replace(/x/g, "ks")
    .replace(/w/g, "v")
    .replace(/z/g, "j")
    .replace(/[aeiouyh ]/g, "")
    .replace(/(.)\1+/g, "$1");
}

/** Length of the longest run of letters the two have in common, in order. */
function common(a: string, b: string): number {
  let previous = new Uint16Array(b.length + 1);
  for (let i = 1; i <= a.length; i += 1) {
    const row = new Uint16Array(b.length + 1);
    for (let j = 1; j <= b.length; j += 1) row[j] = a[i - 1] === b[j - 1] ? previous[j - 1]! + 1 : Math.max(previous[j]!, row[j - 1]!);
    previous = row;
  }
  return previous[b.length]!;
}

/**
 * How much of `reply` is `before` said again, 0 to 1. Compared against stretches of `before`
 * of about the same length: against the whole of a long answer, the consonants of any short
 * sentence can be found in order somewhere, which says nothing.
 */
function saidAgain(reply: string, before: string): number {
  if (reply.length === 0) return 0;
  const width = Math.ceil(reply.length * 1.5);
  const step = Math.max(1, Math.floor(reply.length / 4));
  let best = 0;
  for (let from = 0; from === 0 || from + width - step < before.length; from += step) best = Math.max(best, common(reply, before.slice(from, from + width)));
  return best / reply.length;
}

interface PlayedReply {
  itemId: string;
  playedMs: number;
  queuedMs: number;
  pcm: string;
  /** Still being spoken when this test ended the call: its caption rightly says more than was played. */
  endedByTest: boolean;
}

const wanted = (process.env.VOICE_PLAYED ?? "").toLowerCase();

test.describe.configure({ retries: 0 });

// The site allows 5 call starts a minute per visitor.
test.afterEach(async () => {
  await new Promise((resolve) => setTimeout(resolve, 8000));
});

for (const conversation of conversations) {
  test(`played ${conversation.name}: every caption matches the sound that was played`, async () => {
    test.skip(!wanted, "set VOICE_PLAYED=1 (or a language) to run the calls with real audio");
    test.skip(wanted !== "1" && wanted !== "all" && !wanted.split(",").includes(conversation.name.toLowerCase()), "another language was asked for");
    const key = apiKey();
    test.skip(!key, "XAI_API_KEY is not set in .env.local");
    test.setTimeout(420_000);
    const folder = join(OUT, conversation.name.toLowerCase());
    mkdirSync(folder, { recursive: true });

    const lines = await Promise.all(conversation.lines.map((line) => speak(key!, line, conversation.language)));
    const microphone = join(folder, "caller.wav");
    writeFileSync(microphone, wavOf(Buffer.concat([silence(LEAD), lines[0]!, silence(ANSWER), lines[1]!, silence(BARGE_AFTER), lines[2]!, silence(TAIL + 30)])));
    const callSeconds = LEAD + secondsOf(lines[0]!) + ANSWER + secondsOf(lines[1]!) + BARGE_AFTER + secondsOf(lines[2]!) + TAIL;

    const browser = await chromium.launch({
      args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${microphone}%noloop`, "--autoplay-policy=no-user-gesture-required"],
    });
    try {
      const context = await browser.newContext({ baseURL: BASE_URL, permissions: ["microphone"], viewport: { width: 1366, height: 820 } });
      const page = await context.newPage();
      const pageErrors: string[] = [];
      page.on("pageerror", (error) => pageErrors.push(String(error)));
      // Every piece of sound on its way to the loudspeaker, and every cut, in order.
      await page.addInitScript(() => {
        const played: unknown[] = [];
        const hooks = window as unknown as { __played: unknown[]; __voiceTap: (event: { type: string; itemId?: string; startsAt?: number; sampleRate?: number; pcm?: Int16Array; at?: number }) => void; __phases: { at: number; phase: string }[] };
        hooks.__played = played;
        hooks.__phases = [];
        hooks.__voiceTap = (event) => {
          if (event.type === "audio") played.push({ type: "audio", itemId: event.itemId, startsAt: event.startsAt, rate: event.sampleRate, pcm: event.pcm!.slice() });
          else played.push({ type: "cut", cutAt: event.at });
        };
      });
      // VOICE_ENGINE=gemini makes the same call with the second engine.
      await page.goto(process.env.VOICE_ENGINE ? `${PAGE_PATH}?engine=${process.env.VOICE_ENGINE}` : PAGE_PATH);
      await expect(async () => {
        await page.getByTestId("voice-start").click({ timeout: 2000 }).catch(() => undefined);
        await expect(page.getByTestId("voice-card")).not.toHaveAttribute("data-phase", "idle", { timeout: 1500 });
      }).toPass({ timeout: 20_000 });
      const startedAt = Date.now();

      // The widget's state through the call, to see how long it says it is showing something.
      await page.evaluate(() => {
        const hooks = window as unknown as { __phases: { at: number; phase: string }[] };
        const read = (): string => document.querySelector('[data-testid="voice-dock"]')?.getAttribute("data-phase") ?? document.querySelector('[data-testid="voice-card"]')?.getAttribute("data-phase") ?? "";
        let last = "";
        setInterval(() => {
          const phase = read();
          if (phase && phase !== last) hooks.__phases.push({ at: Math.round(performance.now()), phase });
          last = phase || last;
        }, 50);
      });

      await expect(page.getByTestId("voice-turn-user").first(), "the caller's first line is heard").toBeAttached({ timeout: 60_000 });
      // A picture of the page once the assistant has scrolled it, if it does: is the conversation still readable?
      const dock = page.getByTestId("voice-dock");
      await dock.waitFor({ state: "visible", timeout: (LEAD + ANSWER) * 1000 }).then(
        async () => {
          await page.waitForTimeout(2500);
          await page.screenshot({ path: join(folder, "after-scroll.png") });
        },
        () => undefined,
      );

      await page.waitForTimeout(Math.max(0, callSeconds * 1000 - (Date.now() - startedAt)));

      // The captions as they stand at the end of the call. Off-screen captions count: the card keeps them.
      const readCaptions = (): Promise<{ id: string; role: string; text: string }[]> =>
        page.evaluate(() => {
          const seen = new Map<string, { id: string; role: string; text: string }>();
          for (const node of document.querySelectorAll<HTMLElement>("[data-turn]")) {
            const id = node.dataset.turn ?? "";
            const text = [...node.childNodes].filter((child) => !(child instanceof HTMLElement && child.classList.contains("sr-only"))).map((child) => child.textContent ?? "").join("").trim();
            seen.set(id, { id: id.replace(/^(user|assistant):/, ""), role: id.startsWith("user:") ? "user" : "assistant", text });
          }
          return [...seen.values()];
        });
      let captions = await readCaptions();
      if (captions.length === 0) {
        await page.getByTestId("voice-dock-toggle").click();
        await expect(page.getByTestId("voice-dock").getByTestId("voice-transcript")).toBeVisible();
        captions = await readCaptions();
      }
      const phaseBeforeEnd = (await page.locator("[data-phase]").first().getAttribute("data-phase")) ?? "";
      // Anything cut after this point was cut by this test ending the call, not by the caller.
      const eventsBeforeEnd = await page.evaluate(() => (window as unknown as { __played: unknown[] }).__played.length);

      // End the call from whichever widget is there, then collect the recording and the timings.
      if (await page.getByTestId("voice-stop").isVisible().catch(() => false)) await page.getByTestId("voice-stop").click();
      else {
        if (!(await page.getByTestId("voice-dock-stop").isVisible().catch(() => false))) await page.getByTestId("voice-dock-toggle").click();
        await page.getByTestId("voice-dock-stop").click();
      }
      await page.waitForFunction(() => Boolean((window as unknown as { __voiceReport?: unknown }).__voiceReport), undefined, { timeout: 15_000 });
      const report = await page.evaluate(() => (window as unknown as { __voiceReport: Record<string, unknown> }).__voiceReport);
      const phases = await page.evaluate(() => (window as unknown as { __phases: { at: number; phase: string }[] }).__phases);
      const replies: PlayedReply[] = await page.evaluate((eventsBeforeEnd) => {
        interface Piece {
          itemId: string;
          startsAt: number;
          rate: number;
          pcm: Int16Array;
          heard: number;
          endedByTest: boolean;
        }
        const events = (window as unknown as { __played: ({ type: "audio"; itemId: string; startsAt: number; rate: number; pcm: Int16Array } | { type: "cut"; cutAt: number })[] }).__played;
        const pieces: Piece[] = [];
        let open: Piece[] = [];
        for (const [index, event] of events.entries()) {
          if (event.type === "audio") {
            const piece = { itemId: event.itemId, startsAt: event.startsAt, rate: event.rate, pcm: event.pcm, heard: event.pcm.length, endedByTest: false };
            pieces.push(piece);
            open.push(piece);
          } else {
            // Everything scheduled before this cut stops here: what had not started was never heard.
            for (const piece of open) {
              const heard = Math.max(0, Math.min(piece.heard, Math.round((event.cutAt - piece.startsAt) * piece.rate)));
              if (heard < piece.heard && index >= eventsBeforeEnd) piece.endedByTest = true;
              piece.heard = heard;
            }
            open = [];
          }
        }
        const byItem = new Map<string, Piece[]>();
        for (const piece of pieces) byItem.set(piece.itemId, [...(byItem.get(piece.itemId) ?? []), piece]);
        return [...byItem.entries()].map(([itemId, list]) => {
          const heard = list.reduce((total, piece) => total + piece.heard, 0);
          const all = new Int16Array(heard);
          let at = 0;
          for (const piece of list) {
            all.set(piece.pcm.subarray(0, piece.heard), at);
            at += piece.heard;
          }
          const bytes = new Uint8Array(all.buffer);
          let binary = "";
          for (let index = 0; index < bytes.length; index += 0x8000) binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
          const rate = list[0]!.rate;
          return { itemId, playedMs: Math.round((heard / rate) * 1000), queuedMs: Math.round((list.reduce((total, piece) => total + piece.pcm.length, 0) / rate) * 1000), pcm: btoa(binary), endedByTest: list.some((piece) => piece.endedByTest) };
        });
      }, eventsBeforeEnd);

      // Each reply: its caption, and what the recogniser writes down from the sound that was played.
      const rows: { caption: string; heard: string; playedS: number; queuedS: number; captionInSound: number; soundInCaption: number; cut: boolean; endedByTest: boolean }[] = [];
      let number = 0;
      for (const reply of replies) {
        const caption = captions.find((turn) => turn.role === "assistant" && turn.id === reply.itemId);
        if (reply.playedMs < 400 && !caption) continue; // cut off before a word of it was out, and not shown
        number += 1;
        const wav = wavOf(Buffer.from(reply.pcm, "base64"));
        writeFileSync(join(folder, `reply-${number}.wav`), wav);
        const heard = reply.playedMs >= 400 ? await hear(key!, wav, conversation.language) : "";
        const text = (caption?.text ?? "").replace(/\s*…\s*$/, "");
        const a = skeleton(text);
        const b = skeleton(heard);
        const shared = common(a, b);
        rows.push({
          caption: caption?.text ?? "(no caption)",
          heard,
          playedS: reply.playedMs / 1000,
          queuedS: reply.queuedMs / 1000,
          captionInSound: a.length > 0 ? shared / a.length : b.length === 0 ? 1 : 0,
          soundInCaption: b.length > 0 ? shared / b.length : a.length === 0 ? 1 : 0,
          cut: /…\s*$/.test(caption?.text ?? "") || reply.queuedMs - reply.playedMs > 300,
          endedByTest: reply.endedByTest,
        });
      }
      const orphans = captions.filter((turn) => turn.role === "assistant" && turn.text && !replies.some((reply) => reply.itemId === turn.id));

      // How long the widget said "Showing you" each time.
      const showing: number[] = [];
      phases.forEach((entry, index) => {
        if (entry.phase === "working" && phases[index + 1]) showing.push(phases[index + 1]!.at - entry.at);
      });

      const summary = {
        language: conversation.name,
        caller: captions.filter((turn) => turn.role === "user").map((turn) => turn.text),
        replies: rows.map((row) => ({ ...row, captionInSound: Math.round(row.captionInSound * 100), soundInCaption: Math.round(row.soundInCaption * 100) })),
        captions_without_sound: orphans.map((turn) => turn.text),
        showing_you_ms: showing,
        phase_before_end: phaseBeforeEnd,
        report,
        page_errors: pageErrors,
      };
      writeFileSync(join(folder, "result.json"), JSON.stringify(summary, null, 2));
      console.log(`\n===== ${conversation.name} =====`);
      console.log("caller heard as:", summary.caller);
      for (const [index, row] of summary.replies.entries()) {
        console.log(`reply ${index + 1}${row.endedByTest ? " (the test ended the call here)" : row.cut ? " (cut short)" : ""}: played ${row.playedS.toFixed(1)} s of ${row.queuedS.toFixed(1)} s; caption found in sound ${row.captionInSound}%, sound found in caption ${row.soundInCaption}%`);
        console.log(`   caption: ${row.caption}`);
        console.log(`   sound:   ${row.heard}`);
      }
      console.log("captions with no sound:", summary.captions_without_sound);
      console.log("'Showing you' lasted (ms):", showing, "| state before the end:", phaseBeforeEnd);
      console.log("timings:", JSON.stringify(report));

      expect(pageErrors, "no errors on the page").toEqual([]);
      expect(summary.caller.filter(Boolean).length, "the caller's lines were heard").toBeGreaterThanOrEqual(2);
      expect(rows.length, "the assistant answered").toBeGreaterThanOrEqual(3);
      expect(orphans, "no caption stands for a reply that was never played").toEqual([]);
      expect(Math.max(0, ...showing), "'Showing you' never stays on").toBeLessThan(6000);
      // Picking the conversation up after a silence must not be the previous answer said again.
      const said = rows.map((row) => skeleton(row.caption));
      for (let index = 1; index < said.length; index += 1) {
        if (said[index]!.length < 12 || rows[index]!.cut || rows[index - 1]!.cut) continue;
        const again = saidAgain(said[index]!, said[index - 1]!);
        expect(again, `reply ${index + 1} repeats reply ${index}\n ${rows[index - 1]!.caption}\n ${rows[index]!.caption}`).toBeLessThan(0.8);
      }
      expect(phaseBeforeEnd).not.toBe("working");
      for (const [index, row] of rows.entries()) {
        if (row.playedS < 1.5 || row.endedByTest) continue; // a word or two is too little for the recogniser to be a fair judge
        expect(row.captionInSound, `reply ${index + 1}: the caption says more than was played\n caption: ${row.caption}\n sound: ${row.heard}`).toBeGreaterThan(0.6);
        expect(row.soundInCaption, `reply ${index + 1}: more was played than the caption says\n caption: ${row.caption}\n sound: ${row.heard}`).toBeGreaterThan(0.6);
      }
    } finally {
      await browser.close();
    }
  });
}
