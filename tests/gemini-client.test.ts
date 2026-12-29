import assert from "node:assert/strict";
import { test } from "node:test";
import { IDLE_NOTE, type AudioSink, type ClientEvent, type Timers, type WebSocketLike } from "../src/voice/realtime/client.ts";
import { captionOf, GeminiClient, heardPart } from "../src/voice/realtime/gemini-client.ts";
import { bookingInvited, engineFor, geminiVoice, labAllowedOn } from "../src/voice/config/gemini.ts";
import { defaultPreference, type SpeakingPreference } from "../src/voice/config/preference.ts";
import { voices } from "../src/voice/config/agent.ts";
import type { CutItem, StopResult } from "../src/voice/realtime/playback.ts";
import type { GeminiCarry, SessionGrant } from "../src/voice/realtime/types.ts";

/**
 * The Gemini Live client against a scripted service, with the message shapes recorded from
 * the real one on 15 Dec 2026 (voice-bench/gemini-probe.ts). No network.
 */

class FakeSocket implements WebSocketLike {
  readyState = 1;
  binaryType = "";
  sent: Record<string, unknown>[] = [];
  onopen: ((event: unknown) => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onclose: ((event: { code?: number; reason?: string }) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  send(data: string | ArrayBufferLike | ArrayBufferView): void {
    if (typeof data === "string") this.sent.push(JSON.parse(data) as Record<string, unknown>);
  }
  close(): void {
    this.readyState = 3;
  }
  /** A message from the service, as it really arrives: JSON in a binary frame. */
  server(message: Record<string, unknown>): void {
    this.onmessage?.({ data: new TextEncoder().encode(JSON.stringify(message)).buffer });
  }
  texts(): string[] {
    return this.sent.map((message) => (message.realtimeInput as { text?: string } | undefined)?.text).filter((text): text is string => typeof text === "string");
  }
  audioChunks(): number {
    return this.sent.filter((message) => (message.realtimeInput as { audio?: unknown } | undefined)?.audio).length;
  }
}

class FakeSink implements AudioSink {
  playing = false;
  cut: CutItem[] = [];
  played: { itemId: string; samples: number }[] = [];
  private waiters: (() => void)[] = [];
  enqueue(pcm: Int16Array, itemId: string): void {
    this.played.push({ itemId, samples: pcm.length });
    this.playing = true;
  }
  stop(): StopResult {
    const items = this.cut;
    this.cut = [];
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
  useSpeech(): void {}
  finish(): void {
    this.playing = false;
    const waiters = this.waiters;
    this.waiters = [];
    for (const resolve of waiters) resolve();
  }
}

class ManualTimers implements Timers {
  private next = 1;
  pending = new Map<number, { fn: () => void; ms: number }>();
  setTimeout(fn: () => void, ms: number): unknown {
    this.pending.set(this.next, { fn, ms });
    return this.next++;
  }
  clearTimeout(handle: unknown): void {
    this.pending.delete(handle as number);
  }
  fire(ms: number): boolean {
    for (const [id, timer] of this.pending) {
      if (timer.ms !== ms) continue;
      this.pending.delete(id);
      timer.fn();
      return true;
    }
    return false;
  }
}

const IDLE_MS = 7000;

function grant(carry?: GeminiCarry, native = false): SessionGrant {
  return {
    engine: "gemini",
    session_id: "s1",
    token: "auth_tokens/abc",
    expires_at: 0,
    ws_url: "wss://example.invalid/live",
    simulated: true,
    session: {
      instructions: "BASE PROMPT",
      voice: "ara",
      reasoning: { effort: "high" },
      turn_detection: { type: "server_vad", idle_timeout_ms: IDLE_MS },
      resumption: { enabled: true },
      audio: {
        input: { format: { type: "audio/pcm", rate: 24000 }, transport: "json", transcription: { model: "x" } },
        output: { format: { type: "audio/pcm", rate: 24000 }, transport: "json", speed: 1 },
      },
      replace: {},
      tools: [],
    },
    greeting: "नमस्ते!",
    notice: "",
    wrap_up: "WRAP UP",
    idle_goodbye: "GOODBYE",
    language: "hinglish",
    persona_name: "Riya",
    voice: "Sulafat",
    profiles: {},
    speech: null,
    whatsapp: null,
    max_session_seconds: 300,
    max_idle_checkins: 3,
    voice_switch: "reconnect",
    gemini: { model: "gemini-4-live", locale: carry?.locale ?? "hi-IN", native, preference: carry?.preference ?? defaultPreference },
  };
}

const flush = async (): Promise<void> => {
  for (let index = 0; index < 8; index += 1) await Promise.resolve();
};

/** `ms` of silence as the service sends audio: base64 PCM at 24 kHz. */
const audio = (ms: number): Record<string, unknown> => ({ inlineData: { data: Buffer.from(new Int16Array((24000 * ms) / 1000).buffer).toString("base64"), mimeType: "audio/pcm;rate=24000" } });
const speech = (ms: number, words = ""): Record<string, unknown> => ({ serverContent: { modelTurn: { parts: [audio(ms)], role: "model" }, ...(words ? { outputTranscription: { text: words } } : {}) } });
const turnComplete = { serverContent: { turnComplete: true } };

const DEFAULT_OUTPUT = JSON.stringify({ ok: true, now_showing: { page: "healthcare", section: "solutions" } });

async function startCall(toolOutput = DEFAULT_OUTPUT, setup: { native?: boolean; where?: string; refuse?: () => boolean } = {}) {
  const carries: (GeminiCarry | undefined)[] = [];
  const sockets: FakeSocket[] = [];
  const urls: string[] = [];
  const sink = new FakeSink();
  const timers = new ManualTimers();
  const events: ClientEvent[] = [];
  let clock = 1000;
  let grants = 0;
  let finishTool: (() => void) | null = null;
  const client = new GeminiClient({
    fetchGrant: (_session, carry) => {
      grants += 1;
      carries.push(carry);
      if (setup.refuse?.()) return Promise.reject(new Error("no token"));
      return Promise.resolve(grant(carry, setup.native));
    },
    whereNow: () => setup.where ?? null,
    createSocket: (url) => {
      urls.push(url);
      const socket = new FakeSocket();
      sockets.push(socket);
      return socket;
    },
    sink,
    executeTool: () =>
      new Promise((resolve) => {
        finishTool = () => resolve(toolOutput);
      }),
    onEvent: (event) => events.push(event),
    now: () => clock,
    timers,
    random: () => 0.5,
    lastVoiceAt: () => null,
  });
  await client.start();
  await flush();
  const socket = (): FakeSocket => sockets.at(-1)!;
  socket().onopen?.({});
  return {
    client,
    socket,
    sockets,
    urls,
    sink,
    timers,
    events,
    carries,
    grants: () => grants,
    /** What was sent to be taken in without a reply. */
    silent: () => (sockets.at(-1)!.sent.map((message) => message.clientContent).filter(Boolean) as { turns: { parts: { text: string }[] }[]; turnComplete: boolean }[]).map((content) => {
      assert.equal(content.turnComplete, false);
      return content.turns[0]!.parts[0]!.text;
    }),
    /** The assistant speaks one whole reply and it is heard to its end. */
    says: async (words: string) => {
      sockets.at(-1)!.server(speech(1000, words));
      sockets.at(-1)!.server(turnComplete);
      sink.finish();
      await flush();
    },
    prefer: (args: Record<string, unknown>) => sockets.at(-1)!.server({ toolCall: { functionCalls: [{ name: "set_speaking_preference", args, id: "pref_1" }] } }),
    handle: (value: string) => sockets.at(-1)!.server({ sessionResumptionUpdate: { newHandle: value, resumable: true } }),
    tick: (ms: number) => void (clock += ms),
    finishTool: async () => {
      finishTool?.();
      await flush();
    },
    states: () => events.filter((event) => event.type === "state").map((event) => (event as { state: string }).state),
    captions: () => events.filter((event) => event.type === "assistant_transcript") as Extract<ClientEvent, { type: "assistant_transcript" }>[],
    /** The greeting has been asked for, said and heard to its end. */
    greeted: async () => {
      socket().server({ setupComplete: {} });
      socket().server(speech(1000, "नमस्ते!"));
      socket().server(turnComplete);
      sink.finish();
      await flush();
    },
  };
}

test("gemini: connects with the token, names only the model, and asks for the greeting", async () => {
  const call = await startCall();
  assert.equal(call.urls[0], "wss://example.invalid/live?access_token=auth_tokens%2Fabc");
  assert.deepEqual(call.socket().sent[0], { setup: { model: "models/gemini-4-live" } }, "the token carries the instructions; the page sends none");
  call.client.sendAudio(new Int16Array(2400));
  assert.equal(call.socket().audioChunks(), 0, "nothing is sent before the service is ready");
  call.socket().server({ setupComplete: {} });
  assert.match(call.socket().texts()[0] ?? "", /^\[call\] .*Say exactly this greeting.*नमस्ते!$/s);
  assert.equal(call.socket().audioChunks(), 1, "the microphone audio that waited is sent");
  assert.equal(call.states().at(-1), "thinking");
});

test("gemini: a reply is played and captioned, and the call listens again when it has been heard", async () => {
  const call = await startCall();
  call.socket().server({ setupComplete: {} });
  call.socket().server(speech(500, "नमस्ते! "));
  call.socket().server(speech(500, "मैं रिया।"));
  assert.equal(call.states().at(-1), "speaking");
  assert.equal(call.sink.played.length, 2);
  assert.equal(call.sink.played[0]!.itemId, call.sink.played[1]!.itemId, "one reply, one item");
  call.socket().server({ serverContent: { generationComplete: true } });
  call.socket().server(turnComplete);
  await flush();
  assert.equal(call.states().at(-1), "speaking", "still being heard");
  call.sink.finish();
  await flush();
  assert.equal(call.states().at(-1), "listening");
  const last = call.captions().at(-1)!;
  assert.equal(last.text, "नमस्ते! मैं रिया।");
  assert.equal(last.final, true);
  assert.ok(!last.cut);
});

test("gemini: what the visitor said is shown as it is recognised, once per turn", async () => {
  const call = await startCall();
  await call.greeted();
  call.socket().server({ voiceActivity: { type: "ACTIVITY_START", audioOffset: "1s" } });
  call.socket().server({ serverContent: { inputTranscription: { text: "मेरा clinic है।" } } });
  call.socket().server({ serverContent: { inputTranscription: { text: " Pricing बताइए।" } } });
  call.socket().server(speech(800, "जी।"));
  call.socket().server(turnComplete);
  const heard = call.events.filter((event) => event.type === "user_transcript") as Extract<ClientEvent, { type: "user_transcript" }>[];
  assert.equal(new Set(heard.map((event) => event.itemId)).size, 1);
  assert.deepEqual([heard.at(-1)!.text, heard.at(-1)!.final], ["मेरा clinic है। Pricing बताइए।", true]);
});

test("gemini: a tool runs, its result goes back with the call's id, and the card leaves 'Showing you'", async () => {
  const call = await startCall();
  await call.greeted();
  call.socket().server({ toolCall: { functionCalls: [{ name: "scroll_to_section", args: { section: "solutions" }, id: "call_1" }] } });
  call.socket().server(turnComplete);
  await flush();
  assert.equal(call.states().at(-1), "working");
  const started = call.events.find((event) => event.type === "tool_started") as Extract<ClientEvent, { type: "tool_started" }>;
  assert.deepEqual(started.call, { call_id: "call_1", name: "scroll_to_section", arguments: '{"section":"solutions"}' });
  await call.finishTool();
  const answer = call.socket().sent.find((message) => message.toolResponse) as { toolResponse: { functionResponses: { id: string; name: string; response: { ok: boolean } }[] } };
  assert.deepEqual(answer.toolResponse.functionResponses.map((item) => [item.id, item.name, item.response.ok]), [["call_1", "scroll_to_section", true]]);
  assert.equal(call.states().at(-1), "thinking", "the model speaks again by itself: nothing else is sent");
  assert.equal(call.socket().sent.filter((message) => message.clientContent).length, 0);
  call.socket().server(speech(600, "ये रहे solutions।"));
  assert.equal(call.states().at(-1), "speaking");
});

test("gemini: an answer given before the section was opened is not given again", async () => {
  const told = async (words: string) => {
    const call = await startCall();
    await call.greeted();
    if (words) call.socket().server(speech(1000, words));
    call.socket().server({ toolCall: { functionCalls: [{ name: "scroll_to_section", args: { section: "solutions" }, id: "call_1" }] } });
    await call.finishTool();
    return (toolAnswers(call.socket())[0]!.response as { already_said?: string }).already_said;
  };
  assert.match((await told("जी बिल्कुल, यह WhatsApp पर भी काम करता है और हर buyer की history एक ही जगह रखता है।"))!, /You have just said aloud: "जी बिल्कुल/);
  assert.equal(await told("जी, देखिए।"), undefined);

  // It had asked its question: what it adds after the result is not played, and the service is told so.
  const call = await startCall();
  await call.greeted();
  call.socket().server(speech(1000, "Our agent calls every lead within a minute and books the visit. How many leads do you get?"));
  call.socket().server({ toolCall: { functionCalls: [{ name: "scroll_to_section", args: { section: "solutions" }, id: "call_1" }] } });
  await call.finishTool();
  const before = call.sink.played.length;
  call.socket().server(speech(1000, " This way no buyer slips through."));
  assert.equal(call.sink.played.length, before);
  call.socket().server(turnComplete);
  call.sink.finish();
  await flush();
  assert.equal(call.captions().at(-1)!.text, "Our agent calls every lead within a minute and books the visit. How many leads do you get?");
  assert.match(call.silent().at(-1)!, /^\[heard\] .*How many leads do you get\?"/);
  // A statement before the tool (the price is still to come) is not cut off.
  const price = await startCall();
  await price.greeted();
  price.socket().server(speech(1000, "The exact figure depends on your volume, but the published plans are on this page."));
  price.socket().server({ toolCall: { functionCalls: [{ name: "navigate_to", args: { page: "ai-agent-talk-time" }, id: "call_2" }] } });
  await price.finishTool();
  const played = price.sink.played.length;
  price.socket().server(speech(1000, " The starter plan is 150 dollars."));
  assert.equal(price.sink.played.length, played + 1);
  assert.equal(await told(""), undefined);
});

test("gemini: a tool that was cancelled by the service gets no result", async () => {
  const call = await startCall();
  await call.greeted();
  call.socket().server({ toolCall: { functionCalls: [{ name: "navigate_to", args: { page: "contact" }, id: "call_9" }] } });
  call.socket().server({ toolCallCancellation: { ids: ["call_9"] } });
  await call.finishTool();
  assert.equal(call.socket().sent.filter((message) => message.toolResponse).length, 0);
});

test("gemini: talked over, the reply is cut and its caption keeps the share of words that was heard", async () => {
  const call = await startCall();
  await call.greeted();
  call.socket().server(speech(2000, "एक दो तीन चार "));
  call.socket().server(speech(2000, "पाँच छह सात आठ"));
  const item = call.sink.played.at(-1)!.itemId;
  call.sink.cut = [{ itemId: item, playedMs: 2000 }];
  call.socket().server({ serverContent: { interrupted: true } });
  call.socket().server(turnComplete);
  await flush();
  const last = call.captions().at(-1)!;
  assert.equal(last.cut, true);
  assert.equal(last.text, "एक दो तीन चार …", "half of the sound: the words of that half, ended at a word");
  assert.equal(call.events.filter((event) => event.type === "interrupted").length, 1);
  assert.equal(call.states().at(-1), "listening");
  // The next reply is a new item.
  call.socket().server(speech(500, "जी, बताइए।"));
  assert.notEqual(call.sink.played.at(-1)!.itemId, item);
});

test("gemini: a reply that had been heard to its end is not cut by a later interruption", async () => {
  const call = await startCall();
  await call.greeted();
  call.socket().server(speech(1000, "पूरा जवाब।"));
  call.sink.finish();
  call.socket().server({ serverContent: { interrupted: true } });
  call.socket().server(turnComplete);
  await flush();
  assert.equal(call.events.filter((event) => event.type === "interrupted").length, 0);
  assert.deepEqual([call.captions().at(-1)!.text, call.captions().at(-1)!.cut ?? false], ["पूरा जवाब।", false]);
});

test("gemini: typed text over a reply stops it, and the rest of that reply is not played when it arrives", async () => {
  const call = await startCall();
  await call.greeted();
  call.socket().server(speech(3000, "लंबा जवाब जो चल रहा है "));
  const old = call.sink.played.at(-1)!.itemId;
  call.sink.cut = [{ itemId: old, playedMs: 1000 }];
  const before = call.sink.played.length;
  assert.equal(call.client.sendText("  Pricing dikhao  "), "text_1");
  assert.equal(call.socket().texts().at(-1), "Pricing dikhao");
  call.socket().server(speech(1000, "और भी बातें"));
  assert.equal(call.sink.played.length, before, "the old reply's remaining sound is dropped");
  call.socket().server({ serverContent: { interrupted: true } });
  call.socket().server(turnComplete);
  call.socket().server(speech(500, "ये रही pricing।"));
  assert.equal(call.sink.played.length, before + 1);
  assert.notEqual(call.sink.played.at(-1)!.itemId, old);
});

test("gemini: a page note is passed on without asking for a reply", async () => {
  const call = await startCall();
  await call.greeted();
  call.client.note("The visitor opened Pricing.");
  const note = call.socket().sent.at(-1) as { clientContent: { turns: { role: string; parts: { text: string }[] }[]; turnComplete: boolean } };
  assert.equal(note.clientContent.turnComplete, false);
  assert.match(note.clientContent.turns[0]!.parts[0]!.text, /^\[note\] The visitor opened Pricing\.\n.*Say nothing/s);
});

test("gemini: after a silence it is cued up to three times, then says goodbye and ends when that has been heard", async () => {
  const call = await startCall();
  await call.greeted();
  for (let round = 1; round <= 3; round += 1) {
    assert.ok(call.timers.fire(IDLE_MS), `silence timer ${round}`);
    assert.equal(call.socket().texts().at(-1), IDLE_NOTE);
    call.socket().server(speech(400, `check-in ${round}`));
    call.socket().server(turnComplete);
    call.sink.finish();
    await flush();
  }
  assert.ok(call.timers.fire(IDLE_MS));
  assert.match(call.socket().texts().at(-1) ?? "", /Say exactly this.*GOODBYE$/s);
  call.socket().server(speech(400, "GOODBYE"));
  call.socket().server(turnComplete);
  call.sink.finish();
  await flush();
  const ended = call.events.find((event) => event.type === "ended") as Extract<ClientEvent, { type: "ended" }>;
  assert.equal(ended.reason, "idle");
  assert.equal(ended.metrics.idle_checkins, 3);
});

test("gemini: at 4 min 48 s the assistant says the time is over, and the call ends when that has been heard", async () => {
  const call = await startCall();
  await call.greeted();
  call.socket().server(speech(400, "a long answer"));
  assert.ok(call.timers.fire(300_000 - 12_000), "the time limit is on the clock from the start of the call");
  assert.match(call.socket().texts().at(-1) ?? "", /Say exactly this.*WRAP UP$/s);
  assert.equal(call.sink.isPlaying(), false, "the answer it was in the middle of is cut");
  // The service ends the answer it was giving, then says the closing line.
  call.socket().server({ serverContent: { interrupted: true } });
  call.socket().server(turnComplete);
  await flush();
  assert.equal(call.events.some((event) => event.type === "ended"), false, "the call does not end before the closing line");
  call.socket().server(speech(400, "WRAP UP"));
  call.socket().server(turnComplete);
  call.sink.finish();
  await flush();
  const ended = call.events.find((event) => event.type === "ended") as Extract<ClientEvent, { type: "ended" }>;
  assert.equal(ended.reason, "time_limit");
});

test("gemini: a call that will not say goodbye is cut off five seconds past five minutes", async () => {
  const call = await startCall();
  await call.greeted();
  assert.ok(call.timers.fire(300_000 + 5_000));
  const ended = call.events.find((event) => event.type === "ended") as Extract<ClientEvent, { type: "ended" }>;
  assert.equal(ended.reason, "time_limit");
});

test("gemini: a cue the model does not answer does not leave the card on 'Thinking'", async () => {
  const call = await startCall();
  await call.greeted();
  assert.ok(call.timers.fire(IDLE_MS));
  assert.equal(call.states().at(-1), "thinking");
  assert.ok(call.timers.fire(10_000));
  assert.equal(call.states().at(-1), "listening");
});

test("gemini: silence is sent when the microphone is not, so the service does not close the call", async () => {
  const call = await startCall();
  await call.greeted();
  const before = call.socket().audioChunks();
  call.tick(6000);
  assert.ok(call.timers.fire(5000));
  assert.equal(call.socket().audioChunks(), before + 1);
  call.client.sendAudio(new Int16Array(2400));
  call.tick(1000);
  assert.ok(call.timers.fire(5000));
  assert.equal(call.socket().audioChunks(), before + 2, "the microphone is sending: no extra silence");
});

test("gemini: closed for quota, the call ends with a clear message and is not started again", async () => {
  const call = await startCall();
  await call.greeted();
  call.socket().onclose?.({ code: 1011, reason: "You exceeded your current quota, please check your plan and billing details." });
  await flush();
  const error = call.events.find((event) => event.type === "error") as Extract<ClientEvent, { type: "error" }>;
  assert.equal(error.code, "quota");
  assert.equal(error.recoverable, false);
  assert.equal((call.events.find((event) => event.type === "ended") as Extract<ClientEvent, { type: "ended" }>).reason, "error");
  assert.equal(call.grants(), 1);
});

test("gemini: a dropped connection is opened again and told what was said so far", async () => {
  const call = await startCall();
  await call.greeted();
  call.client.sendText("Mera dental clinic hai.");
  call.socket().server(speech(500, "अच्छा, dental clinic।"));
  call.socket().server(turnComplete);
  call.sink.finish();
  await flush();
  call.socket().onclose?.({ code: 1006, reason: "" });
  assert.equal(call.states().at(-1), "reconnecting");
  assert.ok(call.timers.fire(375), "first retry after about half a second");
  await flush();
  assert.equal(call.sockets.length, 2);
  call.socket().onopen?.({});
  call.socket().server({ setupComplete: {} });
  const resume = call.socket().sent.find((message) => message.clientContent) as { clientContent: { turns: { parts: { text: string }[] }[]; turnComplete: boolean } };
  assert.equal(resume.clientContent.turnComplete, false);
  const text = resume.clientContent.turns[0]!.parts[0]!.text;
  assert.match(text, /You: नमस्ते!\nVisitor: Mera dental clinic hai\.\nYou: अच्छा, dental clinic।/);
  assert.equal(call.socket().texts().length, 0, "no second greeting");
  assert.equal(call.states().at(-1), "listening");
});

test("gemini: the words heard of a cut reply", () => {
  assert.equal(heardPart("एक दो तीन चार", 1), "एक दो तीन चार");
  assert.equal(heardPart("one two three four", 0.5), "one two …");
  assert.equal(heardPart("one two three four", 0.05), "");
  assert.equal(heardPart("", 0.5), "");
});

test("gemini: a voice chosen for the usual engine has its nearest here, and an unknown one the default", () => {
  for (const voice of voices) assert.equal(geminiVoice(voice.id).gender, voice.gender, voice.id);
  assert.equal(geminiVoice("nobody").id, "sulafat");
  assert.equal(geminiVoice("charon").id, "charon");
});

const toolAnswers = (socket: FakeSocket) =>
  socket.sent.filter((message) => message.toolResponse).flatMap((message) => (message.toolResponse as { functionResponses: { name: string; scheduling?: string; response: { preference?: SpeakingPreference } }[] }).functionResponses);

test("gemini: a language asked for is recorded and needs no new connection", async () => {
  const call = await startCall();
  await call.greeted();
  call.handle("handle-1");
  call.prefer({ language: "Marathi" });
  await call.says("हो, नक्कीच. तुम्हाला कोणती सुविधा हवी आहे?");
  const [answer] = toolAnswers(call.socket());
  assert.equal(answer!.scheduling, undefined, "the model waits for it and then speaks");
  assert.match(JSON.stringify(answer!.response), /every reply is in Marathi/);
  assert.deepEqual([answer!.response.preference!.activeLanguage, answer!.response.preference!.activeLocale, answer!.response.preference!.explicitLanguagePreference], ["Marathi", "mr", true]);
  assert.equal(call.events.filter((event) => event.type === "tool_started").length, 0, "nothing is shown as being done on the page");
  assert.equal(call.sockets.length, 1);
  assert.equal(call.client.speakingPreference.activeLanguage, "Marathi");
});

test("gemini: a British accent moves the call to a connection for it, once the reply has been heard, with everything kept", async () => {
  const call = await startCall();
  await call.greeted();
  call.handle("handle-1");
  call.prefer({ accent: "British" });
  call.socket().server(speech(1000, "Of course, certainly."));
  call.socket().server(turnComplete);
  call.handle("handle-2");
  await flush();
  assert.equal(call.sockets.length, 1, "not while the reply is being heard");
  call.sink.finish();
  await flush();
  assert.equal(call.sockets.length, 2);
  assert.equal(call.sockets[0]!.readyState, 3, "the old connection is closed first: the service refuses two at once");
  assert.deepEqual([call.carries.at(-1)!.handle, call.carries.at(-1)!.locale, call.carries.at(-1)!.preference.activeAccent], ["handle-2", "en-GB", "British"]);
  // What the visitor says meanwhile is kept, and nothing is shown as broken.
  call.client.sendAudio(new Int16Array(960));
  assert.equal(call.client.sendText("And the price?"), null);
  assert.ok(!call.states().includes("reconnecting"));
  call.socket().onopen?.({});
  call.socket().server({ setupComplete: {} });
  assert.equal(call.socket().audioChunks(), 1);
  assert.deepEqual(call.socket().texts(), ["And the price?"], "no second greeting");
  assert.equal(call.silent().length, 0, "the service remembers: nothing is told again");
  // It stays there: the next reply does not move it again.
  call.handle("handle-3");
  await call.says("It starts at ninety-nine.");
  assert.equal(call.sockets.length, 2);
});

test("gemini: a voice with a fixed Indian accent is never moved", async () => {
  const call = await startCall(DEFAULT_OUTPUT, { native: true });
  await call.greeted();
  call.handle("handle-1");
  call.prefer({ accent: "British" });
  await call.says("This voice keeps its Indian accent.");
  assert.equal(call.sockets.length, 1);
});

test("gemini: the move is called off when the visitor starts to speak, and a failed one does not disturb the call", async () => {
  let refuse = false;
  const call = await startCall(DEFAULT_OUTPUT, { refuse: () => refuse });
  await call.greeted();
  call.handle("handle-1");
  call.prefer({ accent: "American" });
  call.socket().server(speech(1000, "Sure."));
  call.socket().server(turnComplete);
  call.socket().server({ voiceActivity: { type: "ACTIVITY_START" } });
  call.sink.finish();
  await flush();
  assert.equal(call.sockets.length, 1);
  refuse = true;
  for (let round = 0; round < 4; round += 1) await call.says("Right, here it is.");
  assert.equal(call.sockets.length, 1);
  assert.equal(call.grants(), 3, "tried twice, then left alone");
  assert.equal(call.states().at(-1), "listening");
  assert.equal(call.events.filter((event) => event.type === "error").length, 0);
});

test("gemini: a dropped connection with a handle is taken over, and only what came after the handle is told", async () => {
  const call = await startCall(DEFAULT_OUTPUT, { where: "The visitor is now on Pricing." });
  await call.greeted();
  call.handle("handle-1");
  call.client.sendText("Mera clinic hai.");
  call.socket().onclose?.({ code: 1006, reason: "" });
  assert.ok(call.timers.fire(375));
  await flush();
  assert.equal(call.carries.at(-1)!.handle, "handle-1");
  call.socket().onopen?.({});
  call.socket().server({ setupComplete: {} });
  const [missed, where] = call.silent();
  assert.match(missed!, /Visitor: Mera clinic hai\./);
  assert.ok(!/नमस्ते/.test(missed!), "the greeting is in the service's own record");
  assert.match(where!, /now on Pricing/);
});

test("gemini: a handle the service refuses is given up, and the conversation is told in words", async () => {
  const call = await startCall();
  await call.greeted();
  call.handle("too-old");
  call.socket().onclose?.({ code: 1006, reason: "" });
  assert.ok(call.timers.fire(375));
  await flush();
  call.socket().onopen?.({});
  call.socket().onclose?.({ code: 1008, reason: "session not found" });
  assert.ok(call.timers.fire(750));
  await flush();
  assert.equal(call.carries.at(-1)!.handle, null);
  call.socket().onopen?.({});
  call.socket().server({ setupComplete: {} });
  assert.match(call.silent()[0]!, /You: नमस्ते!/);
});

async function cutBy(sound: string) {
  const call = await startCall();
  await call.greeted();
  call.socket().server(speech(4000, "एक दो तीन चार पाँच छह सात आठ"));
  call.sink.cut = [{ itemId: call.sink.played.at(-1)!.itemId, playedMs: 2000 }];
  call.socket().server({ voiceActivity: { type: "ACTIVITY_START" } });
  call.socket().server({ serverContent: { interrupted: true } });
  call.socket().server(turnComplete);
  call.socket().server({ serverContent: { inputTranscription: { text: sound } } });
  call.socket().server({ voiceActivity: { type: "ACTIVITY_END" } });
  await flush();
  return call;
}

test("gemini: after a cut the service is told how much was heard, and the rest of the old reply is not played", async () => {
  const call = await startCall();
  await call.greeted();
  call.socket().server(speech(4000, "एक दो तीन चार पाँच छह सात आठ"));
  call.sink.cut = [{ itemId: call.sink.played.at(-1)!.itemId, playedMs: 2000 }];
  call.socket().server({ serverContent: { interrupted: true } });
  const before = call.sink.played.length;
  call.socket().server(speech(500, "नौ"));
  assert.equal(call.sink.played.length, before);
  assert.match(call.silent()[0]!, /^\[heard\] .*"एक दो तीन चार …"/);
});

test("gemini: a mere listening sound that stopped the reply makes the assistant go on from there", async () => {
  const call = await cutBy("हम्म।");
  assert.ok(call.timers.fire(600));
  assert.match(call.socket().texts().at(-1)!, /Carry on from exactly there/);
  assert.match(call.socket().texts().at(-1)!, /"एक दो तीन चार …"/);
});

test("gemini: a real interruption is not talked over", async () => {
  for (const words of ["रुको", "wait", "नहीं, price बताइए"]) {
    const call = await cutBy(words);
    assert.equal(call.timers.fire(600), false, words);
  }
  const answered = await cutBy("हाँ");
  answered.socket().server(speech(500, "जी।"));
  assert.equal(answered.timers.fire(600), false, "the service has answered by itself");
});

test("gemini: the call ends after the goodbye has been heard, and goes on if the visitor says more", async () => {
  const ended = (call: Awaited<ReturnType<typeof startCall>>) => call.events.filter((event) => event.type === "ended").length;
  const goodbye = { toolCall: { functionCalls: [{ name: "end_call", args: {}, id: "end_1" }] } };
  const call = await startCall();
  await call.greeted();
  call.socket().server(speech(1000, "ठीक है, अच्छा दिन रहे।"));
  call.socket().server(goodbye);
  call.socket().server(turnComplete);
  await flush();
  assert.equal(ended(call), 0, "still being heard");
  call.sink.finish();
  await flush();
  assert.equal(ended(call), 1);

  const early = await startCall();
  await early.greeted();
  early.socket().server(goodbye);
  await flush();
  assert.equal(ended(early), 0, "end_call may come before the goodbye");
  early.socket().server(speech(1000, "Goodbye."));
  early.socket().server(turnComplete);
  early.sink.finish();
  await flush();
  assert.equal(ended(early), 1);

  const silent = await startCall();
  await silent.greeted();
  silent.socket().server(goodbye);
  assert.ok(silent.timers.fire(2500));
  await flush();
  assert.equal(ended(silent), 1, "no goodbye came");

  const more = await startCall();
  await more.greeted();
  more.socket().server(speech(1000, "Goodbye."));
  more.socket().server(goodbye);
  more.socket().server(turnComplete);
  more.socket().server({ voiceActivity: { type: "ACTIVITY_START" } });
  more.sink.finish();
  await flush();
  assert.equal(ended(more), 0);
});

test("gemini answers on every address; only the voice comparison page stays off the public site", () => {
  assert.equal(labAllowedOn("www.eurodigi.ai"), false);
  assert.equal(labAllowedOn("eurodigi.ai"), false);
  assert.equal(labAllowedOn("eurodigital-site-voice.vercel.app"), true);
  assert.equal(labAllowedOn("localhost:5199"), true);
  // A link can switch a tab to the earlier engine and back.
  assert.deepEqual(engineFor(null, null), { engine: "gemini", keep: null });
  assert.deepEqual(engineFor("xai", null), { engine: null, keep: "xai" });
  assert.deepEqual(engineFor(null, "xai"), { engine: null, keep: "xai" }, "the tab remembers");
  assert.deepEqual(engineFor("gemini", "xai"), { engine: "gemini", keep: null });
  assert.deepEqual(engineFor(null, "gemini"), { engine: "gemini", keep: null }, "what an earlier version left in the tab");
});

test("a typed English sentence says which language it is in", async () => {
  const call = await startCall();
  await call.greeted();
  // Also straight after the English greeting: the first English question was once answered in Hindi.
  call.client.sendText("Does it work with our CRM system?");
  assert.match(call.socket().texts().at(-1)!, /^Does it work with our CRM system\?\n\[note\] The visitor typed this message in English\./);
  await call.says("जी बिल्कुल, हम आपके CRM के साथ जुड़ जाते हैं।");
  call.client.sendText("Okay. I actually run a coaching institute. Does it work with our CRM?");
  assert.match(call.socket().texts().at(-1)!, /^Okay\. I actually run a coaching institute\. Does it work with our CRM\?\n\[note\] The visitor typed this message in English\./);
  await call.says("जी, जुड़ जाता है।");
  // Hinglish in Latin letters, and a word or two, are left alone.
  call.client.sendText("Fees ke reminders kaise jaate hain?");
  assert.equal(call.socket().texts().at(-1), "Fees ke reminders kaise jaate hain?");
  await call.says("फ़ीस से पहले call जाती है।");
  call.client.sendText("Okay thanks");
  assert.equal(call.socket().texts().at(-1), "Okay thanks");
  // Other languages written in Latin letters are not English: with the note they were answered in English.
  for (const other of ["Et combien de temps faut-il pour la mise en place ?", "Quiero ver los precios para mi clinica", "Was kostet das System im Monat", "Quanto costa il sistema per una clinica", "Wat is de prijs van het systeem"]) {
    call.client.sendText(other);
    assert.equal(call.socket().texts().at(-1), `${other}\n[note] The visitor typed this message. You follow the visitor: reply in the language this message is written in, even if your last reply was in another language.`);
    await call.says("ok");
  }
  for (const english of ["Show me your solutions", "How do you reduce no-shows?", "I'd like to book a demo", "What are your prices for clinics?"]) {
    call.client.sendText(english);
    assert.ok(call.socket().texts().at(-1)!.endsWith("reply in English."), english);
    await call.says("ok");
  }
  await call.says("जी, धन्यवाद।");
  // A language that was asked for stays.
  call.prefer({ language: "Hindi" });
  await flush();
  await call.says("जी, अब हिंदी में।");
  call.client.sendText("Does it work with our CRM system?");
  assert.equal(call.socket().texts().at(-1), "Does it work with our CRM system?");
});

test("a greeting whose caption came cut short or without its spaces is shown as the greeting", () => {
  const greeting = "Hello, EuroJini here… the AI assistant at EuroDigital. What do you look after in finance: a bank, an NBFC, or loan advisory?";
  assert.equal(captionOf("Hello, EuroJini here… the AI assistant at EuroDigital. What", greeting), greeting);
  assert.equal(captionOf("Hello, EuroJini here… the AI assistant at EuroDigital. Whatdo you look after in finance: a bank,an NBFC,or loan advisory?", greeting), greeting);
  // Something else was said, or hardly anything: the caption stays what the service wrote.
  assert.equal(captionOf("Hi there, how can I help you today?", greeting), "Hi there, how can I help you today?");
  assert.equal(captionOf("Hello", greeting), "Hello");
  assert.equal(captionOf("Our agent calls every lead.", undefined), "Our agent calls every lead.");
});

test("the booking calendar is not opened in the reply that asks whether to open it", async () => {
  const sent = (call: Awaited<ReturnType<typeof startCall>>) =>
    call.socket().sent.map((message) => message.toolResponse as { functionResponses: { name: string; response: Record<string, unknown> }[] } | undefined).filter(Boolean).map((answer) => answer!.functionResponses[0]!);
  const call = await startCall();
  await call.greeted();
  call.socket().server(speech(1000, "It depends on your case. Shall I open the calendar so you can book a short call?"));
  call.socket().server({ toolCall: { functionCalls: [{ name: "open_booking", args: {}, id: "book_1" }] } });
  await flush();
  assert.ok(call.timers.fire(250), "the captions are given a moment");
  await flush();
  assert.equal(call.events.filter((event) => event.type === "tool_started").length, 0, "nothing is opened");
  assert.deepEqual([sent(call).at(-1)!.name, sent(call).at(-1)!.response.opened], ["open_booking", false]);
  const before = call.sink.played.length;
  call.socket().server(speech(1000, " I have opened the calendar for you."));
  assert.equal(call.sink.played.length, before, "and it does not go on to say that it did");
  call.socket().server(turnComplete);
  call.sink.finish();
  await flush();

  // The visitor says yes: now it opens.
  call.client.sendText("Yes, please.");
  call.socket().server({ toolCall: { functionCalls: [{ name: "open_booking", args: {}, id: "book_2" }] } });
  await flush();
  assert.ok(call.timers.fire(250));
  await flush();
  assert.equal(call.events.filter((event) => event.type === "tool_started").length, 1);
});

test("the booking calendar does not open when the visitor only asked a question, and is never held back twice running", async () => {
  const answers = (call: Awaited<ReturnType<typeof startCall>>) =>
    call.socket().sent.map((message) => message.toolResponse as { functionResponses: { name: string; response: Record<string, unknown> }[] } | undefined).filter(Boolean).map((answer) => answer!.functionResponses[0]!);
  const started = (call: Awaited<ReturnType<typeof startCall>>) => call.events.filter((event) => event.type === "tool_started").length;
  const book = async (call: Awaited<ReturnType<typeof startCall>>, id: string) => {
    call.socket().server({ toolCall: { functionCalls: [{ name: "open_booking", args: {}, id }] } });
    await flush();
    assert.ok(call.timers.fire(250));
    await flush();
  };
  const call = await startCall();
  await call.greeted();
  call.client.sendText("How many leads will I get for fifty thousand a month?");
  call.socket().server(speech(1000, "Nobody can know that beforehand. Let me open the calendar for you."));
  await book(call, "book_1");
  assert.equal(started(call), 0, "nobody asked for it");
  assert.match(String(answers(call).at(-1)!.response.reason), /has not asked/);
  // It tries again at once: this time it opens, so a visitor is never kept from the calendar.
  await book(call, "book_2");
  assert.equal(started(call), 1);

  assert.equal(bookingInvited("I'd like to book a demo.", ""), true);
  assert.equal(bookingInvited("हाँ, खोल दीजिए", ""), true);
  assert.equal(bookingInvited("That sounds useful.", "Shall I open the calendar so you can pick a time?"), true);
  assert.equal(bookingInvited("What does it cost?", "It calls every lead within a minute, booking visits for your team."), false);
  assert.equal(bookingInvited("", ""), true, "nothing heard yet: not held back");
});
