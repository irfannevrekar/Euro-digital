import assert from "node:assert/strict";
import { test } from "node:test";
import { type AudioSink, type ClientEvent, RealtimeClient, type Timers, type WebSocketLike } from "../src/voice/realtime/client.ts";
import type { CutItem, StopResult } from "../src/voice/realtime/playback.ts";
import { TYPED_LATIN_NOTE, typedForAssistant } from "../src/voice/realtime/typed-note.ts";
import type { SessionGrant, SpeechGrant } from "../src/voice/realtime/types.ts";

/**
 * The call client against a scripted voice service: what it sends when a page has been
 * shown, when the visitor interrupts, and when the visitor goes quiet. No network.
 */

class FakeSocket implements WebSocketLike {
  readyState = 1;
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
  /** An event from the voice service. */
  server(event: Record<string, unknown>): void {
    this.onmessage?.({ data: JSON.stringify(event) });
  }
  ofType(type: string): Record<string, unknown>[] {
    return this.sent.filter((event) => event.type === type);
  }
}

class FakeSink implements AudioSink {
  playing = false;
  cut: CutItem[] = [];
  spoken: string[] = [];
  turns: number[] = [];
  private waiters: (() => void)[] = [];
  enqueue(): void {}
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
  speakText(_itemId: string, delta: string): void {
    this.spoken.push(delta);
  }
  endText(): void {}
  markTurn(at: number): void {
    this.turns.push(at);
  }
  finish(): void {
    this.playing = false;
    const waiters = this.waiters;
    this.waiters = [];
    for (const resolve of waiters) resolve();
  }
}

/** Timers that run only when the test says so. */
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
  /** Runs the timer that was set for exactly `ms`. Returns false when there is none. */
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

function grant(speech: SpeechGrant | null): SessionGrant {
  return {
    session_id: "s1",
    token: "t",
    expires_at: 0,
    ws_url: "wss://example.invalid/realtime",
    simulated: true,
    session: {
      instructions: "BASE PROMPT",
      voice: "ara",
      reasoning: { effort: "high" },
      turn_detection: { type: "server_vad", idle_timeout_ms: IDLE_MS },
      resumption: { enabled: true },
      audio: {
        input: { format: { type: "audio/pcm", rate: 24000 }, transport: "json", transcription: { model: "grok-transcribe" } },
        output: { format: { type: "audio/pcm", rate: 24000 }, transport: "json", speed: 1 },
      },
      replace: {},
      tools: [],
    },
    greeting: "नमस्ते!",
    notice: "",
    wrap_up: "bye",
    idle_goodbye: "GOODBYE",
    language: "hinglish",
    persona_name: "Riya",
    voice: "ara",
    profiles: {},
    speech,
    whatsapp: null,
    max_session_seconds: 300,
    max_idle_checkins: 3,
    voice_switch: "session_update",
  };
}

const flush = async (): Promise<void> => {
  for (let index = 0; index < 6; index += 1) await Promise.resolve();
};

async function startCall(options: { speech: boolean; toolMs?: number } = { speech: true }) {
  const socket = new FakeSocket();
  const sink = new FakeSink();
  const timers = new ManualTimers();
  const events: ClientEvent[] = [];
  let clock = 1000;
  let finishTool: (() => void) | null = null;
  const client = new RealtimeClient({
    fetchGrant: () => Promise.resolve(grant(options.speech ? { url: "/api/voice/speak", token: "pass", sample_rate: 24000 } : null)),
    createSocket: () => socket,
    sink,
    executeTool: () =>
      new Promise((resolve) => {
        finishTool = () => resolve(JSON.stringify({ ok: true, now_showing: { page: "healthcare", section: "solutions", text: "…" } }));
      }),
    onEvent: (event) => events.push(event),
    now: () => clock,
    timers,
  });
  await client.start();
  socket.onopen?.({});
  socket.server({ type: "session.updated", session: {} });
  // The greeting is spoken and heard.
  socket.server({ type: "response.created", response: { id: "r0" } });
  socket.server({ type: "response.output_audio_transcript.delta", response_id: "r0", item_id: "i0", delta: "नमस्ते!" });
  socket.server({ type: "response.done", response: { id: "r0" } });
  await flush();
  const states = (): string[] => events.filter((event) => event.type === "state").map((event) => (event as { state: string }).state);
  return { socket, sink, timers, events, client, states, tick: (ms: number) => (clock += ms), finishTool: () => finishTool?.() };
}

test("the silence check-in is timed by the client, not the voice service: the service is not given an idle timer", async () => {
  const { socket } = await startCall();
  const update = socket.ofType("session.update")[0] as { session: { turn_detection: Record<string, unknown> } };
  assert.deepEqual(update.session.turn_detection, { type: "server_vad" });
});

test("after a page is shown, the rest of the answer is asked for at once, while the words before it are still being heard", async () => {
  const call = await startCall({ speech: true });
  const { socket, sink } = call;
  socket.server({ type: "input_audio_buffer.speech_started", item_id: "u1" });
  socket.server({ type: "input_audio_buffer.speech_stopped", item_id: "u1" });
  socket.server({ type: "response.created", response: { id: "r1" } });
  socket.server({ type: "response.output_audio_transcript.delta", response_id: "r1", item_id: "i1", delta: "Appointments are booked by the calling agent itself." });
  socket.server({ type: "response.function_call_arguments.done", response_id: "r1", call_id: "c1", name: "scroll_to_section", arguments: '{"section":"solutions"}' });
  // Those words are still being spoken when the page has scrolled.
  sink.playing = true;
  socket.server({ type: "response.done", response: { id: "r1" } });
  await flush();
  assert.equal(call.states().at(-1), "working", "while the page is being shown");
  call.finishTool();
  await flush();
  assert.equal(socket.ofType("conversation.item.create").filter((event) => (event.item as { type: string }).type === "function_call_output").length, 1);
  assert.equal(socket.ofType("response.create").length, 1, "asked for without waiting for the sound to end");
  assert.equal(call.states().at(-1), "speaking", "and the widget no longer says it is showing something");

  // The rest of the answer arrives and is heard; then it is the visitor's turn.
  socket.server({ type: "response.created", response: { id: "r2" } });
  socket.server({ type: "response.output_audio_transcript.delta", response_id: "r2", item_id: "i2", delta: "For a dental clinic that means fewer empty chairs." });
  socket.server({ type: "response.done", response: { id: "r2" } });
  await flush();
  assert.equal(call.states().at(-1), "speaking");
  sink.finish();
  await flush();
  assert.equal(call.states().at(-1), "listening");
});

test("with the voice service's own audio the words before a tool are still allowed to finish first", async () => {
  const call = await startCall({ speech: false });
  const { socket, sink } = call;
  socket.server({ type: "response.created", response: { id: "r1" } });
  socket.server({ type: "response.output_audio_transcript.delta", response_id: "r1", item_id: "i1", delta: "Sure." });
  socket.server({ type: "response.function_call_arguments.done", response_id: "r1", call_id: "c1", name: "scroll_to_section", arguments: "{}" });
  sink.playing = true;
  socket.server({ type: "response.done", response: { id: "r1" } });
  await flush();
  call.finishTool();
  await flush();
  assert.equal(socket.ofType("response.create").length, 0, "not yet");
  sink.finish();
  await flush();
  assert.equal(socket.ofType("response.create").length, 1);
});

test("an interruption: each reply that was cut is cut on the server, and its caption becomes the words that were heard", async () => {
  const call = await startCall({ speech: true });
  const { socket, sink, events } = call;
  socket.server({ type: "response.created", response: { id: "r1" } });
  socket.server({ type: "response.output_audio_transcript.delta", response_id: "r1", item_id: "i1", delta: "Reminders go out a day before. Patients confirm on WhatsApp." });
  socket.server({ type: "response.output_audio_transcript.done", response_id: "r1", item_id: "i1" });
  socket.server({ type: "response.done", response: { id: "r1" } });
  socket.server({ type: "response.created", response: { id: "r2" } });
  socket.server({ type: "response.output_audio_transcript.delta", response_id: "r2", item_id: "i2", delta: "How many no-shows do you see in a week?" });
  sink.playing = true;
  sink.cut = [
    { itemId: "i1", playedMs: 2100, heardText: "Reminders go out a day before." },
    { itemId: "i2", playedMs: 0, heardText: "" },
  ];
  events.length = 0;
  socket.server({ type: "input_audio_buffer.speech_started", item_id: "u2" });

  assert.deepEqual(
    socket.ofType("conversation.item.truncate").map((event) => [event.item_id, event.audio_end_ms]),
    [["i1", 2100], ["i2", 0]],
  );
  const captions = events.filter((event) => event.type === "assistant_transcript") as Extract<ClientEvent, { type: "assistant_transcript" }>[];
  assert.deepEqual(captions.map((event) => [event.itemId, event.text, event.cut]), [
    ["i1", "Reminders go out a day before. …", true],
    ["i2", "", true],
  ]);
  assert.equal(events.some((event) => event.type === "interrupted"), true);

  // The server's own idea of where its audio was cut does not replace what was really heard.
  events.length = 0;
  socket.server({ type: "conversation.item.truncated", item_id: "i1", transcript: "Reminders go" });
  assert.equal(events.filter((event) => event.type === "assistant_transcript").length, 0);

  // More text of the reply that was cut off is not shown or spoken.
  const spokenBefore = sink.spoken.length;
  socket.server({ type: "response.output_audio_transcript.delta", response_id: "r2", item_id: "i2", delta: " Or in a month?" });
  assert.equal(sink.spoken.length, spokenBefore);
});

test("a reply that was heard to its end keeps its whole text when the visitor speaks next", async () => {
  const call = await startCall({ speech: true });
  const { socket, events } = call;
  socket.server({ type: "response.created", response: { id: "r1" } });
  socket.server({ type: "response.output_audio_transcript.delta", response_id: "r1", item_id: "i1", delta: "Yes, it works with your booking system." });
  socket.server({ type: "response.done", response: { id: "r1" } });
  await flush();
  events.length = 0;
  socket.server({ type: "input_audio_buffer.speech_started", item_id: "u2" });
  assert.equal(socket.ofType("conversation.item.truncate").length, 0, "nothing was playing: nothing is cut");
  assert.equal(events.some((event) => event.type === "assistant_transcript" || event.type === "interrupted"), false);
});

test("a quiet visitor: the assistant picks the thread up after the silence, three times at most, then says goodbye", async () => {
  const call = await startCall({ speech: true });
  const { socket, sink, timers } = call;
  assert.equal(call.states().at(-1), "listening");

  // Still speaking when the timer runs out: the silence has not begun, so nothing is asked.
  sink.playing = true;
  assert.equal(timers.fire(IDLE_MS), true);
  assert.equal(socket.ofType("response.create").length, 0);
  sink.playing = false;

  for (let round = 1; round <= 3; round += 1) {
    assert.equal(timers.fire(IDLE_MS), true, `the silence timer is running (round ${round})`);
    const asked = socket.ofType("response.create");
    assert.equal(asked.length, round);
    assert.equal(asked.at(-1)!.response, undefined, "an ordinary reply, with the session's own instructions");
    // The cue stands in the conversation where the visitor's words would have been.
    const notes = socket.ofType("conversation.item.create").filter((event) => (event.item as { role?: string }).role === "user");
    assert.equal(notes.length, round);
    const note = (notes.at(-1)!.item as { content: { text: string }[] }).content[0]!.text;
    assert.match(note, /^\[call\] The visitor has said nothing/);
    assert.match(note, /do NOT answer their question again/);
    assert.match(note, /ONE short sentence/);
    assert.equal(call.states().at(-1), "thinking");
    socket.server({ type: "response.created", response: { id: `idle${round}` } });
    socket.server({ type: "response.output_audio_transcript.delta", response_id: `idle${round}`, item_id: `idle_item${round}`, delta: "तो बताइए…" });
    socket.server({ type: "response.done", response: { id: `idle${round}` } });
    await flush();
    assert.equal(call.states().at(-1), "listening");
  }
  // A fourth silence: the goodbye, word for word, and no further question.
  assert.equal(timers.fire(IDLE_MS), true);
  assert.equal(socket.ofType("response.create").length, 3);
  const said = socket.ofType("conversation.item.create").filter((event) => (event.item as { type: string }).type === "force_message");
  assert.equal((said.at(-1)!.item as { content: { text: string }[] }).content[0]!.text, "GOODBYE");
});

test("the visitor speaking stops the silence timer, and the answer is timed from the end of their turn", async () => {
  const call = await startCall({ speech: true });
  const { socket, sink, timers, events } = call;
  socket.server({ type: "input_audio_buffer.speech_started", item_id: "u1" });
  call.tick(1500);
  socket.server({ type: "input_audio_buffer.speech_stopped", item_id: "u1" });
  assert.equal(timers.fire(IDLE_MS), false, "no silence timer while the answer is being prepared");
  assert.equal(sink.turns.length, 1, "the speaker is told when the visitor's turn ended");
  call.tick(400);
  socket.server({ type: "conversation.item.input_audio_transcription.completed", item_id: "u1", transcript: "no-shows kaise kam honge" });
  call.tick(500);
  socket.server({ type: "response.created", response: { id: "r1" } });
  socket.server({ type: "response.output_audio_transcript.delta", response_id: "r1", item_id: "i1", delta: "देखिए," });
  call.client.stop("user");
  const ended = events.find((event) => event.type === "ended") as Extract<ClientEvent, { type: "ended" }>;
  assert.deepEqual(ended.metrics.recognition_ms, [400]);
  assert.deepEqual(ended.metrics.first_text_ms, [900]);
});

test("the visitor starting to speak over the assistant lowers its voice at once; a short noise does not, and an unconfirmed one lets it back up", async () => {
  const { BargeDetector } = await import("../src/voice/realtime/barge.ts");
  const barge = new BargeDetector({ level: 0.15, afterMs: 160, dipMs: 100, holdMs: 1500 });
  let now = 0;
  const feed = (level: number, speaking = true): "lower" | "restore" | null => barge.feed(level, (now += 20), speaking);

  // A click: three loud readings, then quiet.
  assert.deepEqual([feed(0.6), feed(0.5), feed(0.4)], [null, null, null]);
  for (let index = 0; index < 10; index += 1) assert.equal(feed(0.01), null);

  // A voice: steady sound, with one short dip in it.
  const acts: (string | null)[] = [];
  for (const level of [0.3, 0.4, 0.05, 0.35, 0.4, 0.5, 0.4, 0.45, 0.5, 0.4]) acts.push(feed(level));
  assert.equal(acts.filter((act) => act === "lower").length, 1, "lowered once");
  assert.equal(acts.indexOf("lower"), 8, "after 160 ms of sound, the dip included");

  // Confirmed by the voice service: the voice is cut and the detector starts afresh.
  assert.equal(barge.reset(), true);
  assert.equal(barge.reset(), false);

  // Not confirmed: after the hold the voice comes back up, once.
  for (let index = 0; index < 9; index += 1) feed(0.4);
  const later: (string | null)[] = [];
  for (let index = 0; index < 80; index += 1) later.push(feed(0.01));
  assert.equal(later.filter((act) => act === "restore").length, 1);
  assert.equal(later.includes("lower"), false);

  // Steady noise that the voice service never takes for speech must not make the voice pump.
  const noise: (string | null)[] = [];
  for (let index = 0; index < 200; index += 1) noise.push(feed(0.4));
  assert.equal(noise.filter((act) => act === "lower").length, 0, "no second lowering within six seconds of one that was not confirmed");

  // Nothing is lowered while the assistant is silent, however loud the visitor is.
  for (let index = 0; index < 30; index += 1) assert.equal(feed(0.8, false), null);
});

test("a message typed in Latin letters carries the note on spelling; the visitor's own line on the screen does not", async () => {
  const { socket, events, client } = await startCall();
  client.sendText("  aapke solutions dikhaiye ");
  const sent = socket.ofType("conversation.item.create").at(-1) as { item: { role: string; content: { text: string }[] } };
  assert.equal(sent.item.role, "user");
  assert.equal(sent.item.content[0]!.text, `aapke solutions dikhaiye\n\n${TYPED_LATIN_NOTE}`);
  const shown = events.filter((event) => event.type === "user_transcript").at(-1) as { text: string };
  assert.equal(shown.text, "aapke solutions dikhaiye");
  // Already in its own script, or nothing to spell: sent as it is.
  for (const text of ["आपके solutions दिखाइए", "ممكن ترسلي التفاصيل", "98765 43210"]) assert.equal(typedForAssistant(text), text);
});
