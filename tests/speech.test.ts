import assert from "node:assert/strict";
import { test } from "node:test";
import { voices } from "../src/voice/config/agent.ts";
import { buildInstructions } from "../src/voice/config/session.ts";
import { elevenVoices } from "../src/voice/config/speech-engine.ts";
import { cues, cuesToTags, stripCues } from "../src/voice/realtime/cues.ts";
import { fetchSpeech } from "../src/voice/realtime/audio-out.ts";
import { hedgedFetch, hedgesSent, resetRoutes } from "../src/voice/realtime/hedged-fetch.ts";
import { type AudioBackend, type CutItem, PlaybackQueue, type StopResult } from "../src/voice/realtime/playback.ts";
import { takePiece, takeSentences, TextSpeech, type SpeechPlayer } from "../src/voice/realtime/text-speech.ts";
import { issueSpeakPass, readSpeakPass } from "../src/voice/server/speak-pass.ts";

/** The separate speech engine: mood cues, cutting a reply into pieces, playing them, the pass. */

const PAGE = "/services/industry-specific/real-estate";

test("a mood cue becomes an audio tag for the speech engine and never reaches the captions", () => {
  assert.equal(cuesToTags("(sighs) उफ़… ये तो मुश्किल है।"), "[sighs] उफ़… ये तो मुश्किल है।");
  assert.equal(stripCues("(sighs) उफ़… ये तो मुश्किल है।"), "उफ़… ये तो मुश्किल है।");
  assert.equal(cuesToTags("अरे वाह! (laugh) ये तो बढ़िया है"), "अरे वाह! [laughs] ये तो बढ़िया है");
  // An unknown cue is dropped, not read aloud.
  assert.equal(cuesToTags("(dancing) हाँ हाँ, ठीक है।"), "हाँ हाँ, ठीक है।");
  // Ordinary brackets are left alone.
  assert.equal(cuesToTags("ED-CRM (CRM) का plan (AED 499) है"), "ED-CRM (CRM) का plan (AED 499) है");
  assert.equal(stripCues("Plan (AED 499) है"), "Plan (AED 499) है");
});

test("every cue the prompt offers is one the speech engine is given a tag for, and only with that engine", () => {
  const expressive = buildInstructions({ voiceId: "zara", pagePath: PAGE, expressive: true });
  const plain = buildInstructions({ voiceId: "zara", pagePath: PAGE });
  const section = expressive.slice(expressive.indexOf("## भावना की आवाज़"), expressive.indexOf("## हुंकारे"));
  const offered = [...section.matchAll(/\(([a-z]+)\)/g)].map((match) => match[1]!);
  assert.ok(offered.length >= 8, "the prompt lists the cues");
  for (const cue of offered) assert.ok(cues[cue], `the prompt offers (${cue}) but there is no tag for it`);
  assert.ok(!plain.includes("## भावना की आवाज़"), "no cues when the xAI voice speaks: it would read them aloud");
  assert.ok(plain.includes("कोई tag, bracket या stage direction कभी मत लिखो"));
  for (const prompt of [expressive, plain]) {
    assert.ok(prompt.includes("## हुंकारे, जैसे रोज़ की बातचीत में"), "back-channel words are described");
    assert.ok(prompt.includes("## भाषा, बोली और लहजा"), "any language and dialect is described");
    assert.ok(prompt.length < 50_500, `prompt is ${prompt.length} characters`);
  }
});

test("every voice in the menu has an ElevenLabs voice and an xAI voice of the same gender behind it", () => {
  for (const voice of voices) {
    assert.ok(/^[A-Za-z0-9]{20}$/.test(elevenVoices[voice.id] ?? ""), `${voice.id} has no ElevenLabs voice`);
    assert.equal(voice.xai, voice.gender === "female" ? "ara" : "naksh");
  }
});

test("the first piece of a reply is spoken from its first few words, at a pause when there is one", () => {
  // What has arrived so far is cut at its last pause…
  assert.deepEqual(takePiece("Brokerage, मुंबई… portal", true), { piece: "Brokerage, मुंबई…", rest: " portal" });
  assert.deepEqual(takePiece("हम्म, दो सौ… और वो जो call नहीं", true), { piece: "हम्म, दो सौ…", rest: " और वो जो call नहीं" });
  assert.deepEqual(takePiece("देखिए portal से lead आता है, तो agent ख़ुद उठाता", true), { piece: "देखिए portal से lead आता है,", rest: " तो agent ख़ुद उठाता" });
  assert.deepEqual(takePiece("बिल्कुल, कोई जल्दी नहीं. जब मन करे", true), { piece: "बिल्कुल, कोई जल्दी नहीं.", rest: " जब मन करे" });
  // …and a pause at the very end of what has arrived counts, unless it follows a digit.
  assert.deepEqual(takePiece("अच्छा, मुंबई की brokerage!", true), { piece: "अच्छा, मुंबई की brokerage!", rest: "" });
  assert.deepEqual(takePiece("ठीक है।", true), { piece: "ठीक है।", rest: "" });
  assert.deepEqual(takePiece("Yes, Salesforce works fine.", true), { piece: "Yes, Salesforce works fine.", rest: "" });
  assert.equal(takePiece("Plan AED 1,", true), null, "1, may be the start of 1,499");
  // With no pause yet, three whole words are enough; the last word may still be growing.
  assert.deepEqual(takePiece("नया लीड आते ही साठ", true), { piece: "नया लीड आते ही", rest: " साठ" });
  assert.deepEqual(takePiece("Plan AED 1,499 से शुरू होता है v2.5 में", true), { piece: "Plan AED 1,499 से शुरू होता है v2.5", rest: " में" });
  // Too little to say anything natural: wait for more.
  assert.equal(takePiece("नमस्ते", true), null);
  assert.equal(takePiece("अच्छा,", true), null, "one word is not a piece");
  assert.equal(takePiece("दो सौ leads", true), null, "the third word may be unfinished");
  // A mood cue is not a word.
  assert.equal(takePiece("(sighs)", true), null);
  assert.equal(takePiece("(sighs) …", true), null);
  assert.equal(takePiece("(sighs) दो सौ", true), null);
  assert.deepEqual(takePiece("(sighs) उफ़… दो सौ leads,", true), { piece: "(sighs) उफ़… दो सौ leads,", rest: "" });
});

test("later pieces of a reply wait for the end of the sentence, never cutting inside a number", () => {
  assert.equal(takePiece("देखिए portal से lead आता है, तो agent ख़ुद उठाता", false), null, "later pieces wait for the sentence");
  assert.equal(takePiece("और plan AED 1,499 से शुरू होता है v2.5 में", false), null);
  assert.equal(takePiece("और ये सब अपने आप होता है।", false), null, "the end of the text so far may not be the end of the sentence");
  assert.deepEqual(takePiece("और ये सब अपने आप होता है। फिर", false), { piece: "और ये सब अपने आप होता है।", rest: " फिर" });
  assert.equal(takePiece("हाँ जी। और", false), null, "later pieces are at least four words");
  const long = "देखिए portal से lead आता है फिर agent ख़ुद call करता है budget पूछता है, location पूछता है";
  assert.equal(takePiece(long, false)?.piece.endsWith("पूछता है,"), true, "a long run without a full stop is cut at a comma");
});

class FakePlayer implements SpeechPlayer {
  played: { samples: number; itemId: string }[] = [];
  /** What a stop will report: the replies that still have sound waiting, and how much of each was heard. */
  cut: CutItem[] = [];
  playing = false;
  private waiters: (() => void)[] = [];
  enqueue(pcm: Int16Array, itemId: string): void {
    this.played.push({ samples: pcm.length, itemId });
  }
  stop(): StopResult {
    const items = this.cut;
    this.cut = [];
    this.played = [];
    this.finish();
    return { itemId: items[0]?.itemId ?? null, playedMs: items[0]?.playedMs ?? 0, items };
  }
  waitForPlaybackComplete(): Promise<void> {
    if (!this.playing) return Promise.resolve();
    return new Promise((resolve) => this.waiters.push(resolve));
  }
  isPlaying(): boolean {
    return this.playing;
  }
  /** Milliseconds heard of each reply, set by a test. */
  heard = new Map<string, number>();
  playedMs(itemId: string): number {
    return this.heard.get(itemId) ?? 0;
  }
  /** The last sound has been heard. */
  finish(): void {
    this.playing = false;
    const waiters = this.waiters;
    this.waiters = [];
    for (const resolve of waiters) resolve();
  }
}

const tick = (ms = 5): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** One second of audio per piece, delivered in two odd-sized parts to exercise the byte joining. */
async function* oneSecond(): AsyncIterable<Uint8Array> {
  const bytes = new Uint8Array(48_000);
  yield bytes.subarray(0, 10_001);
  yield bytes.subarray(10_001);
}

test("whole sentences: everything up to the last sentence that has ended, never inside a number", () => {
  assert.deepEqual(takeSentences("Yes, it connects to your CRM through APIs or webhooks. Which CRM is"), { piece: "Yes, it connects to your CRM through APIs or webhooks.", rest: " Which CRM is" });
  assert.deepEqual(takeSentences("ठीक है। दो सौ leads आते हैं? और"), { piece: "ठीक है। दो सौ leads आते हैं?", rest: " और" }, "two finished sentences go together");
  assert.deepEqual(takeSentences("ये रोज़ का हाल है क्या?"), { piece: "ये रोज़ का हाल है क्या?", rest: "" }, "a sentence end that is the last thing to arrive counts");
  assert.equal(takeSentences("Yes, it connects to your CRM"), null, "no sentence has ended: wait");
  assert.equal(takeSentences("Plan AED 1."), null, "1. may be the start of 1.5");
  assert.equal(takeSentences("Version v2.5 में"), null);
  assert.equal(takeSentences("ओह… दो सौ"), null, "one word is not a piece");
  assert.equal(takeSentences("हाँ जी। और", 4), null, "later pieces are at least four words");
  const long = `${"यह एक लंबा वाक्य है। ".repeat(30)}और`;
  const cut = takeSentences(long)!;
  assert.ok(cut.piece.length <= 500 && cut.piece.endsWith("है।"), "a piece stays under the size one request may carry");
  assert.equal(cut.piece + cut.rest, long, "nothing is lost");
});

test("a reply is spoken in whole sentences: the first words wait for the sentence to end", async () => {
  const player = new FakePlayer();
  const asked: string[] = [];
  const speech = new TextSpeech({ player, sentenceWaitMs: 5_000, fetchSpeech: (text) => (asked.push(text), Promise.resolve(oneSecond())) });
  speech.add("item_1", "Yes, it connects to your");
  assert.deepEqual(asked, [], "three words in, nothing is sent yet");
  speech.add("item_1", " CRM through APIs or webhooks. Which CRM");
  assert.deepEqual(asked, ["Yes, it connects to your CRM through APIs or webhooks."]);
  speech.add("item_1", " is your team on right now?");
  speech.end("item_1");
  await speech.waitForPlaybackComplete();
  assert.deepEqual(asked, ["Yes, it connects to your CRM through APIs or webhooks.", "Which CRM is your team on right now?"]);
});

test("a short reply that arrives in one go is spoken in one go", async () => {
  const player = new FakePlayer();
  const asked: string[] = [];
  const speech = new TextSpeech({ player, sentenceWaitMs: 5_000, fetchSpeech: (text) => (asked.push(text), Promise.resolve(oneSecond())) });
  speech.add("item_1", "ओह… दो सौ leads, और किसी को call ही नहीं हो पाया। ये रोज़ का हाल है क्या?");
  speech.end("item_1");
  await speech.waitForPlaybackComplete();
  assert.deepEqual(asked, ["ओह… दो सौ leads, और किसी को call ही नहीं हो पाया। ये रोज़ का हाल है क्या?"]);
});

test("a sentence that is slow to end does not keep the visitor waiting: after the limit the words so far are spoken", async () => {
  const player = new FakePlayer();
  const asked: string[] = [];
  const speech = new TextSpeech({ player, sentenceWaitMs: 40, fetchSpeech: (text) => (asked.push(text), Promise.resolve(oneSecond())) });
  speech.add("item_1", "देखिए, नया lead आते ही साठ");
  assert.deepEqual(asked, []);
  await new Promise((resolve) => setTimeout(resolve, 90));
  assert.deepEqual(asked, ["देखिए, नया lead आते ही"], "cut at the last whole word, as before");
  speech.add("item_1", " सेकंड के अंदर call हो जाती है।");
  speech.end("item_1");
  await speech.waitForPlaybackComplete();
  assert.equal(asked.length, 2);
  // An interruption while waiting: the limit must not speak a reply that was dropped.
  speech.add("item_2", "और एक बात जो");
  speech.stop();
  await new Promise((resolve) => setTimeout(resolve, 90));
  assert.equal(asked.length, 2, "nothing is spoken for a reply that was interrupted");
});

test("pieces are fetched as they arrive, played in order, and the caller is told when all is heard", async () => {
  const player = new FakePlayer();
  const asked: { text: string; previous: string }[] = [];
  const speech = new TextSpeech({
    player,
    sentenceWaitMs: 0,
    fetchSpeech: (text, previous) => {
      asked.push({ text, previous });
      return Promise.resolve(oneSecond());
    },
  });
  speech.serverAudio(new Int16Array(24_000), "item_1");
  speech.add("item_1", "हम्म, दो सौ… और वो जो call नहीं हो पाती,");
  speech.add("item_1", " वही असली नुकसान है ना?");
  assert.equal(speech.busy(), true);
  speech.end("item_1");
  await speech.waitForPlaybackComplete();
  assert.deepEqual(asked.map((request) => request.text), ["हम्म, दो सौ… और वो जो call नहीं हो पाती,", "वही असली नुकसान है ना?"]);
  assert.equal(asked[1]!.previous.trim(), "हम्म, दो सौ… और वो जो call नहीं हो पाती,", "the second piece is spoken knowing what came before");
  assert.equal(player.played.reduce((total, part) => total + part.samples, 0), 48_000, "two seconds of speech, no sample lost at the joins");
  assert.ok(player.played.every((part) => part.itemId === "item_1"));
  assert.equal(speech.busy(), false);
  assert.equal(speech.statistics.replies, 1);
  assert.equal(speech.statistics.fallback, false);
});

test("the earlier way (?cut=early): speech starts with the first words of a reply, and a mood cue alone is never sent to be spoken", async () => {
  const player = new FakePlayer();
  const asked: string[] = [];
  const speech = new TextSpeech({
    sentenceWaitMs: 0,
    player,
    fetchSpeech: (text) => {
      asked.push(text);
      return Promise.resolve(oneSecond());
    },
  });
  speech.add("item_1", "नया लीड आते ही साठ");
  assert.deepEqual(asked, ["नया लीड आते ही"], "asked for as soon as three words are there, before the sentence is complete");
  speech.add("item_1", " सेकंड के अंदर ये कॉल कर देता है। (sighs)");
  speech.end("item_1");
  await speech.waitForPlaybackComplete();
  assert.deepEqual(asked, ["नया लीड आते ही", "साठ सेकंड के अंदर ये कॉल कर देता है।"], "the cue left over at the end is dropped, not sent");
  assert.equal(speech.statistics.failures, 0);
});

test("when the speech engine does not answer in time, the reply is heard in the xAI voice without a long silence", async () => {
  const player = new FakePlayer();
  const aborted: string[] = [];
  let stuck = true;
  const speech = new TextSpeech({
    player,
    firstPieceWaitMs: 20,
    fetchSpeech: (text, _previous, signal) => {
      if (!stuck) return Promise.resolve(oneSecond());
      // A connection that has gone dead: no answer, until the request is given up.
      return new Promise((_resolve, reject) => signal.addEventListener("abort", () => { aborted.push(text); reject(new Error("aborted")); }));
    },
  });
  const started = Date.now();
  speech.serverAudio(new Int16Array(36_000), "item_1");
  speech.add("item_1", "देखिए, portal से lead आते ही agent ख़ुद call करता है।");
  speech.add("item_1", " Budget पूछता है, location पूछता है।");
  speech.end("item_1");
  await speech.waitForPlaybackComplete();
  assert.ok(Date.now() - started < 1000, "no long wait");
  assert.deepEqual(player.played, [{ samples: 36_000, itemId: "item_1" }], "the xAI audio of that reply was played, whole");
  assert.equal(aborted.length, 2, "both pieces of the reply were given up, not left hanging");
  assert.equal(speech.statistics.failures, 1, "one slow reply counts once, however many pieces it had");
  assert.equal(speech.statistics.lastFailure, "first slow");
  assert.equal(speech.statistics.fallback, false);
  assert.equal(speech.busy(), false);

  // The next reply is tried with the speech engine again.
  stuck = false;
  player.played = [];
  speech.serverAudio(new Int16Array(24_000), "item_2");
  speech.add("item_2", "बिल्कुल, कोई जल्दी नहीं।");
  speech.end("item_2");
  await speech.waitForPlaybackComplete();
  assert.equal(player.played.reduce((total, part) => total + part.samples, 0), 24_000, "one second from the speech engine, not the kept-aside audio");
  assert.equal(speech.statistics.replies, 1);
});

test("an interruption reports the words that were heard, and the matching position in the server's own audio", async () => {
  const player = new FakePlayer();
  const speech = new TextSpeech({ player, fetchSpeech: () => Promise.resolve(oneSecond()) });
  speech.serverAudio(new Int16Array(96_000), "item_1"); // the server's audio of this reply: 4 s
  const first = "Reminders go out on WhatsApp a day before.";
  const second = " Patients confirm or move the slot themselves.";
  speech.add("item_1", first);
  speech.add("item_1", second);
  speech.end("item_1");
  await tick();
  // Two pieces of one second each are queued; the visitor spoke half way through the second.
  player.playing = true;
  player.cut = [{ itemId: "item_1", playedMs: 1500, queuedMs: 2000 }];
  const stopped = speech.stop();
  assert.equal(stopped.items?.length, 1);
  const cut = stopped.items![0]!;
  assert.equal(cut.itemId, "item_1");
  assert.ok(cut.heardText!.startsWith(first), "the sentence that was heard to its end is kept whole");
  assert.ok(cut.heardText!.length > first.length && !cut.heardText!.endsWith("themselves."), "and the next one up to where it was cut");
  assert.ok(!/\S$/.test(cut.heardText!) || second.includes(cut.heardText!.slice(first.length).trim()), "cut at a whole word");
  assert.ok(cut.playedMs > 2000 && cut.playedMs < 3600, `about three quarters of the server's four seconds, got ${cut.playedMs}`);
  assert.equal(speech.busy(), false);
});

test("how far the voice is into a reply is known while it speaks, so a caption can follow the voice", async () => {
  const player = new FakePlayer();
  const speech = new TextSpeech({ player, fetchSpeech: () => Promise.resolve(oneSecond()) });
  assert.equal(speech.progress("item_1"), null, "an unknown reply");
  speech.add("item_1", "Reminders go out on WhatsApp a day before.");
  speech.add("item_1", " Patients confirm or move the slot themselves.");
  speech.end("item_1");
  await tick();
  assert.equal(speech.progress("item_1"), 0, "nothing heard yet, though all the text is here");
  player.heard.set("item_1", 1000); // the first of two one-second pieces
  const half = speech.progress("item_1")!;
  assert.ok(half > 0.4 && half < 0.55, `about half, got ${half}`);
  player.heard.set("item_1", 2000);
  assert.equal(speech.progress("item_1"), 1);
});

test("a reply that was heard to its end is not cut by a later interruption: only the one still playing is", async () => {
  const player = new FakePlayer();
  const speech = new TextSpeech({ player, fetchSpeech: () => Promise.resolve(oneSecond()) });
  speech.serverAudio(new Int16Array(24_000), "item_1");
  speech.add("item_1", "Yes, it connects to your booking system.");
  speech.end("item_1");
  await speech.waitForPlaybackComplete();
  // The next reply is queued and has not started when the visitor speaks.
  speech.serverAudio(new Int16Array(24_000), "item_2");
  speech.add("item_2", "Which system does your front desk use today?");
  speech.end("item_2");
  await tick();
  player.playing = true;
  player.cut = [{ itemId: "item_2", playedMs: 0, queuedMs: 1000 }];
  const stopped = speech.stop();
  assert.deepEqual(stopped.items, [{ itemId: "item_2", playedMs: 0, heardText: "" }], "the first reply is not in the list, so its text stays whole");
});

test("the wait for playback ends when only sound is left to play (it used to hang until its thirty-second limit)", async () => {
  const player = new FakePlayer();
  const speech = new TextSpeech({ player, fetchSpeech: () => Promise.resolve(oneSecond()) });
  speech.add("item_1", "Sure, here are the solutions.");
  speech.end("item_1");
  await tick();
  // The speech has been fetched and queued; it is still being heard when someone starts to wait.
  player.playing = true;
  let done = false;
  void speech.waitForPlaybackComplete().then(() => {
    done = true;
  });
  await tick();
  assert.equal(done, false, "still playing");
  player.finish();
  await tick();
  assert.equal(done, true, "released when the sound ends");
});

/** A clock and a list of scheduled sounds; `at()` moves the clock and ends what has finished. */
class FakeBackend implements AudioBackend {
  time = 0;
  private sounds: { end: number; onEnded: () => void; stopped: boolean }[] = [];
  now(): number {
    return this.time;
  }
  play(samples: Float32Array, sampleRate: number, when: number, onEnded: () => void): { stop(): void } {
    const sound = { end: when + samples.length / sampleRate, onEnded, stopped: false };
    this.sounds.push(sound);
    return { stop: () => (sound.stopped = true) };
  }
  at(time: number): void {
    this.time = time;
    for (const sound of this.sounds.filter((entry) => !entry.stopped && entry.end <= time)) {
      sound.stopped = true;
      sound.onEnded();
    }
  }
}

test("what was heard of a reply adds up across a pause between its pieces, and the pause is counted", () => {
  const backend = new FakeBackend();
  const queue = new PlaybackQueue(backend, { sampleRate: 24000, leadSeconds: 0.08 });
  queue.enqueue(new Int16Array(24_000), "item_1"); // one second, from 0.08
  backend.at(1.5); // it ended at 1.08: the queue ran dry
  assert.equal(queue.isPlaying(), false);
  queue.enqueue(new Int16Array(24_000), "item_1"); // the next piece arrives late, from 1.58
  assert.deepEqual(queue.gaps(), { count: 1, maxMs: 500 });
  backend.at(2.08);
  const stopped = queue.stop();
  // Before 15 Dec 2026 the count started again after the pause and this said 500 of 1000.
  assert.deepEqual(stopped.items, [{ itemId: "item_1", playedMs: 1500, queuedMs: 2000 }]);
  assert.equal(stopped.itemId, "item_1");
  assert.equal(stopped.playedMs, 1500);
});

test("two replies queued one behind the other: a stop reports both, the second as not heard; one heard to its end is not reported", () => {
  const backend = new FakeBackend();
  const queue = new PlaybackQueue(backend, { sampleRate: 24000, leadSeconds: 0.08 });
  queue.enqueue(new Int16Array(24_000), "item_1");
  queue.enqueue(new Int16Array(24_000), "item_2");
  backend.at(0.58);
  assert.deepEqual(queue.stop().items, [
    { itemId: "item_1", playedMs: 500, queuedMs: 1000 },
    { itemId: "item_2", playedMs: 0, queuedMs: 1000 },
  ]);

  queue.enqueue(new Int16Array(24_000), "item_3");
  queue.enqueue(new Int16Array(24_000), "item_4");
  backend.at(backend.time + 1.58);
  assert.deepEqual(queue.stop().items?.map((item) => item.itemId), ["item_4"], "item_3 was heard to its end");
  assert.deepEqual(queue.stop(), { itemId: null, playedMs: 0, items: [] }, "nothing playing: nothing cut");
});

/** Replaces fetch() for one test: each call is answered by `answer`, or never when it returns null. */
function withFetch(answer: (credentials: string, call: number) => Response | null | Error, run: (calls: { credentials: string; aborted: boolean }[]) => Promise<void>): Promise<void> {
  const real = globalThis.fetch;
  const calls: { credentials: string; aborted: boolean }[] = [];
  globalThis.fetch = ((_url: string, init: RequestInit) => {
    const call = { credentials: String(init.credentials), aborted: false };
    calls.push(call);
    const reply = answer(call.credentials, calls.length);
    return new Promise<Response>((resolve, reject) => {
      init.signal?.addEventListener("abort", () => {
        call.aborted = true;
        reject(new Error("aborted"));
      });
      if (reply instanceof Error) reject(reply);
      else if (reply) resolve(reply);
    });
  }) as typeof fetch;
  resetRoutes();
  return run(calls).finally(() => {
    globalThis.fetch = real;
    resetRoutes();
  });
}

test("a request that gets no answer is sent again on the browser's other connection, and that one is tried first afterwards", async () => {
  await withFetch(
    // The usual connection has gone dead: it never answers. The one without credentials is new and works.
    (credentials) => (credentials === "omit" ? new Response("ok") : null),
    async (calls) => {
      const started = Date.now();
      const response = await hedgedFetch("/api/voice/speak", { method: "POST" }, { hedgeAfterMs: 30, timeoutMs: 2000 });
      assert.equal(await response.text(), "ok");
      assert.ok(Date.now() - started < 500, "answered soon after the second try, not after the dead connection's 20 s");
      assert.deepEqual(calls.map((call) => call.credentials), ["same-origin", "omit"]);
      assert.equal(calls[0]!.aborted, true, "the one that did not answer is given up");
      assert.equal(hedgesSent(), 1);

      await hedgedFetch("/api/voice/speak", { method: "POST" }, { hedgeAfterMs: 30, timeoutMs: 2000 });
      assert.equal(calls[2]!.credentials, "omit", "the connection that worked is tried first for a while");
      assert.equal(calls.length, 3, "and answers before a second copy is needed");
    },
  );
});

test("a connection that answers in time is never doubled; too busy is tried once more; a refusal is final", async () => {
  await withFetch(
    () => new Response("ok"),
    async (calls) => {
      await hedgedFetch("/x", {}, { hedgeAfterMs: 30, timeoutMs: 1000 });
      await tick(60);
      assert.equal(calls.length, 1, "no second copy when the first answered");
    },
  );
  await withFetch(
    (_credentials, call) => (call === 1 ? new Response("busy", { status: 429 }) : new Response("ok")),
    async (calls) => {
      const stream = await fetchSpeech({ url: "/api/voice/speak", token: "pass", sample_rate: 24000 }, "नमस्ते", "", new AbortController().signal);
      const parts: number[] = [];
      for await (const bytes of stream) parts.push(bytes.length);
      assert.deepEqual(parts, [2]);
      assert.equal(calls.length, 2, "429 from one connection: the other is tried");
    },
  );
  await withFetch(
    () => new Response("no", { status: 401 }),
    async (calls) => {
      await assert.rejects(fetchSpeech({ url: "/api/voice/speak", token: "old", sample_rate: 24000 }, "नमस्ते", "", new AbortController().signal), /speech 401/);
      assert.equal(calls.length, 1, "an expired pass is not asked about twice");
    },
  );
  // A slow answer on a connection that is alive is waited for: nothing is sent twice.
  await withFetch(
    () => null,
    async (calls) => {
      const probes: string[] = [];
      const waiting = hedgedFetch("/x", {}, { hedgeAfterMs: 20, timeoutMs: 200, alive: (credentials) => (probes.push(credentials), Promise.resolve(true)) });
      await assert.rejects(waiting);
      assert.equal(calls.length, 1, "one request only");
      assert.ok(probes.length >= 2 && probes.every((credentials) => credentials === "same-origin"), "the connection was checked, more than once");
      assert.equal(hedgesSent(), 0);
    },
  );
  // A connection that no longer answers the check: the request goes out the other way at once.
  await withFetch(
    (credentials) => (credentials === "omit" ? new Response("ok") : null),
    async (calls) => {
      const response = await hedgedFetch("/x", {}, { hedgeAfterMs: 20, timeoutMs: 2000, alive: () => Promise.resolve(false) });
      assert.equal(await response.text(), "ok");
      assert.deepEqual(calls.map((call) => call.credentials), ["same-origin", "omit"]);
    },
  );
  // Neither connection answers, nor its check: the request fails soon, long before its full wait.
  await withFetch(
    () => null,
    async (calls) => {
      const started = Date.now();
      await assert.rejects(hedgedFetch("/x", {}, { hedgeAfterMs: 20, timeoutMs: 5000, alive: () => Promise.resolve(false) }), /unreachable/);
      assert.ok(Date.now() - started < 500, "failed fast");
      assert.equal(calls.length, 2, "both ways were tried");
    },
  );
  await withFetch(
    () => null,
    async () => {
      const abort = new AbortController();
      const waiting = hedgedFetch("/x", {}, { hedgeAfterMs: 20, timeoutMs: 5000, signal: abort.signal });
      abort.abort();
      await assert.rejects(waiting, /cancelled/);
    },
  );
});

test("if the speech engine fails, the visitor hears the xAI audio of that reply instead", async () => {
  const player = new FakePlayer();
  let calls = 0;
  const speech = new TextSpeech({
    player,
    fetchSpeech: () => {
      calls += 1;
      return Promise.reject(new Error("speech 429"));
    },
  });
  speech.serverAudio(new Int16Array(12_000), "item_1");
  speech.add("item_1", "हाँ हाँ, बिल्कुल हो जाएगा।");
  speech.end("item_1");
  await speech.waitForPlaybackComplete();
  assert.deepEqual(player.played, [{ samples: 12_000, itemId: "item_1" }], "the audio kept aside is played");
  speech.serverAudio(new Int16Array(2400), "item_1");
  assert.equal(player.played.length, 2, "and the rest of that reply's audio follows it");

  // A second failure in a row is not yet the end of it: one bad patch of network must not
  // put the whole call on the other voice (seen on the owner's call of 14 Dec 2026).
  speech.serverAudio(new Int16Array(2400), "item_2");
  speech.add("item_2", "ठीक है, दिखाती हूँ।");
  speech.end("item_2");
  await speech.waitForPlaybackComplete();
  assert.equal(speech.statistics.fallback, false);

  // Three replies in a row: the speech engine is really down, so the rest of the call stays
  // on the xAI voice and nothing more is fetched.
  speech.serverAudio(new Int16Array(2400), "item_3");
  speech.add("item_3", "अच्छा, समझ गई।");
  speech.end("item_3");
  await speech.waitForPlaybackComplete();
  assert.equal(speech.statistics.fallback, true);
  speech.add("item_4", "और कुछ?");
  speech.end("item_4");
  assert.equal(calls, 3);
  speech.serverAudio(new Int16Array(2400), "item_4");
  assert.equal(player.played.at(-1)?.itemId, "item_4");
});

test("a reply that the speech engine speaks again clears the count of failures", async () => {
  const player = new FakePlayer();
  let fail = true;
  const speech = new TextSpeech({ player, fetchSpeech: () => (fail ? Promise.reject(new Error("speech 502")) : Promise.resolve(oneSecond())) });
  const reply = async (id: string): Promise<void> => {
    speech.serverAudio(new Int16Array(2400), id);
    speech.add(id, "ठीक है, दिखाती हूँ।");
    speech.end(id);
    await speech.waitForPlaybackComplete();
  };
  await reply("item_1");
  await reply("item_2");
  fail = false;
  await reply("item_3");
  fail = true;
  await reply("item_4");
  await reply("item_5");
  assert.equal(speech.statistics.failures, 4);
  assert.equal(speech.statistics.fallback, false, "never three in a row");
});

test("the speech pass names the voice, expires, and cannot be altered", () => {
  const secret = "test-secret-not-a-real-key";
  const now = 1_800_000_000_000;
  const pass = issueSpeakPass(secret, "zara", "3f2c1a00-0000-4000-8000-000000000000", 600, now);
  assert.deepEqual(readSpeakPass(secret, pass, now + 60_000), { voice: "zara", sessionId: "3f2c1a00-0000-4000-8000-000000000000" });
  assert.equal(readSpeakPass(secret, pass, now + 601_000), null, "expired");
  assert.equal(readSpeakPass("another-secret", pass, now), null, "signed with another key");
  assert.equal(readSpeakPass(secret, pass.replace(".zara.", ".raju."), now), null, "voice changed");
  assert.equal(readSpeakPass(secret, undefined, now), null);
  assert.ok(!pass.includes(secret));
});
