/* eslint-disable @typescript-eslint/no-explicit-any -- the service's messages are looked at as they come */
/**
 * Asks the live Gemini service what it really accepts, so nothing in config/gemini*.ts is
 * taken from memory. Prints facts only; needs GEMINI_API_KEY in .env.local.
 *
 *   node --env-file=.env.local --import tsx voice-bench/gemini-facts.ts locales|voices|update|resume|limit|config
 */
import { buildSession } from "../src/voice/config/session.ts";

const KEY = (process.env.GEMINI_API_KEY ?? "").trim();
const MODEL = process.env.GEMINI_LIVE_MODEL?.trim() || "gemini-4-live";
const HOST = "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService";
const hide = (text: string): string => text.split(KEY).join("[key hidden]").replace(/auth_tokens\/[A-Za-z0-9_-]{12,}/g, "[token hidden]");
type Msg = Record<string, any>;

interface Live {
  ask(text: string, ms?: number): Promise<{ said: string; firstMs: number | null; tokens: number; audioMs: number }>;
  send(message: Msg): void;
  close(): void;
  handle: string | null;
  closed: string | null;
  others: string[];
  raw?: (message: Msg) => void;
}

function open(setup: Msg, url = `${HOST}.BidiGenerateContent?key=${encodeURIComponent(KEY)}`): Promise<Live> {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(url);
    socket.binaryType = "arraybuffer";
    let said = "", tokens = 0, bytes = 0, sentAt = 0;
    let firstMs: number | null = null;
    let done: (() => void) | null = null;
    const live: Live = {
      handle: null, closed: null, others: [],
      send: (message) => socket.send(JSON.stringify(message)),
      close: () => socket.close(1000),
      ask: (text, ms = 30_000) => new Promise((answer) => {
        said = ""; tokens = 0; bytes = 0; firstMs = null; sentAt = Date.now();
        const end = (): void => { clearTimeout(timer); done = null; answer({ said: said.trim(), firstMs, tokens, audioMs: Math.round(bytes / 48) }); };
        const timer = setTimeout(end, ms);
        done = end;
        socket.send(JSON.stringify({ realtimeInput: { text } }));
      }),
    };
    socket.onopen = () => socket.send(JSON.stringify({ setup }));
    socket.onmessage = (event) => {
      const raw = typeof event.data === "string" ? event.data : Buffer.from(event.data as ArrayBuffer).toString("utf8");
      const message = JSON.parse(raw) as Msg;
      live.raw?.(message);
      if (message.setupComplete) resolve(live);
      if (message.sessionResumptionUpdate?.newHandle) live.handle = message.sessionResumptionUpdate.newHandle;
      if (message.usageMetadata) tokens = Math.max(tokens, message.usageMetadata.totalTokenCount ?? 0);
      const content = message.serverContent;
      for (const part of content?.modelTurn?.parts ?? []) if (part.inlineData?.data) { firstMs ??= Date.now() - sentAt; bytes += Buffer.from(part.inlineData.data, "base64").length; }
      if (content?.outputTranscription?.text) said += content.outputTranscription.text;
      if (content?.turnComplete && (bytes > 0)) done?.();
      for (const key of Object.keys(message)) if (!["setupComplete", "serverContent", "usageMetadata", "sessionResumptionUpdate", "voiceActivity"].includes(key)) live.others.push(key);
    };
    socket.onclose = (event) => {
      live.closed = `${event.code} ${hide(event.reason).slice(0, 260)}`;
      done?.();
      reject(new Error(live.closed));
    };
  });
}

const speech = (languageCode?: string, voiceName = "Sulafat"): Msg => ({ voiceConfig: { prebuiltVoiceConfig: { voiceName } }, ...(languageCode ? { languageCode } : {}) });
const small = (over: Msg = {}, languageCode: string | undefined = "hi", voice = "Sulafat"): Msg => ({
  model: `models/${MODEL}`,
  generationConfig: { responseModalities: ["AUDIO"], speechConfig: speech(languageCode, voice) },
  systemInstruction: { parts: [{ text: "You are Riya. Answer in one very short sentence." }] },
  outputAudioTranscription: {},
  ...over,
});
async function attempt(label: string, setup: Msg, line?: string): Promise<void> {
  try {
    const live = await open(setup);
    const answer = line ? await live.ask(line, 15_000) : null;
    console.log(`${label}: accepted${answer ? `, spoke ${answer.audioMs} ms: "${answer.said.slice(0, 80)}"` : ""}${live.closed ? `, then closed ${live.closed}` : ""}`);
    live.close();
  } catch (error) {
    console.log(`${label}: REFUSED ${hide(String(error)).slice(0, 260)}`);
  }
}

const what = process.argv[2];
if (what === "locales") for (const code of (process.env.CODES ?? "hi-IN,hi,en-IN,en-GB,en-US,en-AU,en-SG,mr,mr-IN,or,or-IN,te,te-IN,xx-YY").split(",")) await attempt(code, small({}, code), process.env.LINE);
if (what === "voices") for (const voice of (process.env.VOICES ?? "Sulafat,sulafat,hi-in-assistant-12,hi-in-concierge-12,en-in-assistant-1,not-a-voice").split(",")) await attempt(voice, small({}, "hi-IN", voice), "नमस्ते बोलिए।");
if (what === "config") {
  await attempt("vad + compression + resumption", small({
    realtimeInputConfig: { automaticActivityDetection: { startOfSpeechSensitivity: "START_SENSITIVITY_HIGH", endOfSpeechSensitivity: "END_SENSITIVITY_HIGH", prefixPaddingMs: 100, silenceDurationMs: 500 }, activityHandling: "START_OF_ACTIVITY_INTERRUPTS" },
    contextWindowCompression: { triggerTokens: "60000", slidingWindow: { targetTokens: "40000" } }, sessionResumption: {},
  }), "Say hello.");
  await attempt("made-up field", small({ madeUpField: {} }));
}
if (what === "update") {
  for (const [label, update] of Object.entries({
    "systemInstruction": { systemInstruction: { parts: [{ text: "You are Riya. End every reply with the word mango." }] } },
    "generationConfig.speechConfig": { generationConfig: { speechConfig: speech("en-GB") } },
    "speechConfig": { speechConfig: speech("en-GB") },
  } as Record<string, Msg>)) {
    const live = await open(small());
    await live.ask("Remember the word tiger. Say ok.");
    if (live.closed) { console.log(label, "closed early", live.closed); continue; }
    live.send({ contextUpdate: update });
    const answer = await live.ask("Which word did I ask you to remember?");
    console.log(`contextUpdate ${label}: "${answer.said}" ${live.closed ? `CLOSED ${live.closed}` : "open"}`);
    if (!live.closed) live.close();
  }
}
if (what === "resume") {
  const first = await open(small({ sessionResumption: {} }));
  console.log("1:", (await first.ask("My company is called Tiger Dental and I am in Pune. Say ok.")).said);
  await new Promise((r) => setTimeout(r, 1500));
  console.log("handle received:", Boolean(first.handle));
  const t0 = Date.now();
  first.close();
  try {
    const second = await open(small({ sessionResumption: { handle: first.handle } }, "en-GB"));
    const ready = Date.now() - t0;
    const answer = await second.ask("What is my company called and where am I?");
    console.log(`2 (key, locale hi → en-GB): ready in ${ready} ms, "${answer.said}" ${second.closed ?? ""}`);
    second.close();
  } catch (error) { console.log("2 REFUSED", hide(String(error))); }
  // The same through a browser token whose locked setup carries the handle and the new locale.
  const minted = await fetch("https://generativelanguage.googleapis.com/v1beta/auth_tokens", { method: "POST", headers: { "x-goog-api-key": KEY, "Content-Type": "application/json" }, body: JSON.stringify({ uses: 1, expireTime: new Date(Date.now() + 300_000).toISOString(), newSessionExpireTime: new Date(Date.now() + 60_000).toISOString(), bidiGenerateContentSetup: small({ sessionResumption: { handle: first.handle } }, "en-GB") }) });
  const token = ((await minted.json()) as { name?: string }).name;
  console.log("token with a handle:", minted.status);
  if (token) {
    try {
      const third = await open({ model: `models/${MODEL}` }, `${HOST}.BidiGenerateContentConstrained?access_token=${encodeURIComponent(token)}`);
      const answer = await third.ask("What is my company called and where am I?");
      console.log(`3 (token): "${answer.said}" ${third.closed ?? ""}`);
      third.close();
    } catch (error) { console.log("3 REFUSED", hide(String(error))); }
  }
}
if (what === "limit") {
  // More than 65,000 tokens in a minute: Google's free tier closes the call, tier 1 (250,000) does not.
  const built = buildSession({ voiceId: "zara", pagePath: "/services/industry-specific/healthcare", greetingPick: 1, expressive: false, whatsapp: true });
  const live = await open(small({ systemInstruction: { parts: [{ text: built.session.instructions }] } }));
  let sum = 0;
  const started = Date.now();
  for (let i = 1; i <= 8 && !live.closed; i += 1) {
    const answer = await live.ask("Answer with one word only: yes or no. Is this a website?", 15_000);
    sum += answer.tokens;
    console.log(`turn ${i}: ${answer.tokens} tokens, first audio ${answer.firstMs} ms, ${sum} tokens in ${Math.round((Date.now() - started) / 1000)} s ${live.closed ? `CLOSED ${live.closed}` : ""}`);
  }
  if (!live.closed) live.close();
}
if (what === "overlap") {
  // Can the next session be opened from the handle while the first is still connected?
  const first = await open(small({ sessionResumption: {} }));
  await first.ask("My company is called Tiger Dental. Say ok.");
  await new Promise((r) => setTimeout(r, 1500));
  const second = await open(small({ sessionResumption: { handle: first.handle } }, "en-GB"));
  console.log("first while second is open:", first.closed ?? "still open");
  console.log("second knows:", (await second.ask("What is my company called?")).said);
  console.log("first still answers:", (await first.ask("Say the word lemon.")).said, first.closed ?? "");
  process.exit(0);
}
if (what === "pref") {
  // A tool that records a preference: does the reply itself come in the same turn, and is there a second one?
  const tools = [{ functionDeclarations: [{ name: "set_speaking_preference", ...(process.env.BEHAVIOR ? { behavior: process.env.BEHAVIOR } : {}), description: "Records a change of language, accent, dialect or speed the visitor asked for. Call it in the same turn in which you already answer in the new way.", parametersJsonSchema: { type: "object", properties: { language: { type: "string" }, accent: { type: "string" } } } }] }];
  const live = await open(small({ tools, systemInstruction: { parts: [{ text: "You are Riya, a voice assistant for a company that sells AI calling. Reply in one or two short sentences. When the visitor asks for another language or accent, answer at once in it, continuing the same topic, and call set_speaking_preference in the same turn." }] } }, "hi-IN"));
  const t0 = Date.now(); const at = (): string => `${((Date.now() - t0) / 1000).toFixed(2)}s`;
  live.raw = (message) => {
    const c = message.serverContent;
    if (c?.outputTranscription?.text) console.log(at(), "says", c.outputTranscription.text.trim());
    if (c?.turnComplete) console.log(at(), "turnComplete");
    if (message.toolCall) {
      console.log(at(), "toolCall", JSON.stringify(message.toolCall.functionCalls.map((f: any) => [f.name, f.args])));
      live.send({ toolResponse: { functionResponses: message.toolCall.functionCalls.map((f: any) => ({ id: f.id, name: f.name, response: { ok: true }, ...(process.env.SCHEDULING ? { scheduling: process.env.SCHEDULING } : {}) })) } });
    }
  };
  for (const line of ["मेरी company real estate में है, leads का follow-up कैसे होगा?", "Can you speak in Marathi?", "Now speak with a British accent.", "अब वापस हिंदी में बोलिए।"]) {
    console.log(at(), "VISITOR", line);
    live.send({ realtimeInput: { text: line } });
    await new Promise((r) => setTimeout(r, 9000));
    if (live.closed) { console.log(live.closed); break; }
  }
  process.exit(0);
}
if (what === "barge") {
  const { visitorSpeech } = await import("./lib.ts");
  const live = await open(small({ inputAudioTranscription: {}, systemInstruction: { parts: [{ text: "You are Riya. When asked to explain, talk for about 25 seconds. If the visitor only makes a listening sound such as hmm, carry on from where you were." }] } }, "hi-IN"));
  let t0 = Date.now(); const at = (): string => `${((Date.now() - t0) / 1000).toFixed(2)}s`;
  let bytes = 0;
  live.raw = (message) => {
    const c = message.serverContent;
    for (const part of c?.modelTurn?.parts ?? []) if (part.inlineData) bytes += Buffer.from(part.inlineData.data, "base64").length;
    if (c?.inputTranscription?.text) console.log(at(), "heard", c.inputTranscription.text);
    for (const flag of ["interrupted", "generationComplete", "turnComplete"]) if (c?.[flag]) console.log(at(), flag, `audio so far ${(bytes / 48000).toFixed(1)} s`);
    if (message.voiceActivity) console.log(at(), JSON.stringify(message.voiceActivity));
  };
  const stream = async (pcm: Int16Array): Promise<void> => { for (let i = 0; i < pcm.length; i += 2400) { const piece = pcm.subarray(i, i + 2400); live.send({ realtimeInput: { audio: { data: Buffer.from(piece.buffer, piece.byteOffset, piece.byteLength).toString("base64"), mimeType: "audio/pcm;rate=24000" } } }); await new Promise((r) => setTimeout(r, 100)); } };
  const quiet = (s: number): Int16Array => new Int16Array(24000 * s);
  for (const [label, waitS, words] of [["talks over it early", 2, "एक मिनट रुकिए, price बताइए।"], ["talks after the generation has ended", 12, "एक मिनट रुकिए, price बताइए।"], ["only a listening sound", 2, "हम्म"]] as [string, number, string][]) {
    t0 = Date.now(); bytes = 0; console.log("──", label);
    live.send({ realtimeInput: { text: "Please explain how AI calling works." } });
    await stream(quiet(waitS)); console.log(at(), "visitor starts:", words);
    await stream(visitorSpeech(words, "Lekha")); console.log(at(), "visitor ends");
    await stream(quiet(9));
  }
  process.exit(0);
}
if (what === "swap") {
  // Close, then open at once with a token minted beforehand: how long is the gap, and is the old one gone in time?
  const mint = async (setup: Msg): Promise<string> => ((await (await fetch("https://generativelanguage.googleapis.com/v1beta/auth_tokens", { method: "POST", headers: { "x-goog-api-key": KEY, "Content-Type": "application/json" }, body: JSON.stringify({ uses: 1, expireTime: new Date(Date.now() + 300_000).toISOString(), newSessionExpireTime: new Date(Date.now() + 60_000).toISOString(), bidiGenerateContentSetup: setup }) })).json()) as { name: string }).name;
  const at = (token: string): string => `${HOST}.BidiGenerateContentConstrained?access_token=${encodeURIComponent(token)}`;
  let live = await open({ model: `models/${MODEL}` }, at(await mint(small({ sessionResumption: {} }))));
  await live.ask("My company is called Tiger Dental. Say ok.");
  for (const locale of ["en-GB", "hi-IN", "en-US"]) {
    await new Promise((r) => setTimeout(r, 1200));
    const handle = live.handle;
    const m0 = Date.now(); const token = await mint(small({ sessionResumption: { handle } }, locale)); const minted = Date.now() - m0;
    live.close(); const t0 = Date.now();
    for (let attempt = 1; attempt <= 6; attempt += 1) {
      try {
        live = await open({ model: `models/${MODEL}` }, at(token));
        console.log(`${locale}: token ${minted} ms, gap ${Date.now() - t0} ms, attempt ${attempt}, handle ${handle?.length} characters (${/^[A-Za-z0-9_-]+$/.test(handle ?? "") ? "letters, digits, - and _" : "other characters"}), says "${(await live.ask("What is my company called?")).said}"`);
        break;
      } catch (error) { console.log(`${locale}: attempt ${attempt} ${hide(String(error)).slice(0, 160)}`); await new Promise((r) => setTimeout(r, 250)); }
    }
  }
  process.exit(0);
}
if (what === "vad") {
  // Speech detection settings side by side: how soon talking over the reply is noticed, and how soon an answer starts.
  const { visitorSpeech } = await import("./lib.ts");
  const piece = Number(process.env.PIECE_MS ?? 40) * 24;
  const settings: Record<string, Msg | null> = {
    "Google's defaults": null,
    "start HIGH, prefix 20": { startOfSpeechSensitivity: "START_SENSITIVITY_HIGH", prefixPaddingMs: 20 },
    "start HIGH, prefix 100, silence 600": { startOfSpeechSensitivity: "START_SENSITIVITY_HIGH", prefixPaddingMs: 100, silenceDurationMs: 600 },
    "start HIGH, prefix 20, silence 500, end HIGH": { startOfSpeechSensitivity: "START_SENSITIVITY_HIGH", endOfSpeechSensitivity: "END_SENSITIVITY_HIGH", prefixPaddingMs: 20, silenceDurationMs: 500 },
  };
  // Where the sound really begins and ends in the recorded line.
  const edges = (pcm: Int16Array): [number, number] => { let a = pcm.findIndex((v) => Math.abs(v) > 600); let b = pcm.length - 1; while (b > 0 && Math.abs(pcm[b]!) <= 600) b -= 1; if (a < 0) a = 0; return [a / 24, b / 24]; };
  for (const [label, vad] of Object.entries(settings)) {
    const live = await open(small({ ...(vad ? { realtimeInputConfig: { automaticActivityDetection: vad } } : {}), inputAudioTranscription: {}, systemInstruction: { parts: [{ text: "You are Riya. When asked to explain, talk for about 25 seconds. Otherwise answer in one short sentence." }] } }, "hi-IN"));
    let cutAt = 0, answerAt = 0, waiting = false, spoken = false;
    live.raw = (message) => {
      const c = message.serverContent;
      if (c?.interrupted) { cutAt = Date.now(); waiting = true; return; }
      if (spoken && waiting && !answerAt && c?.modelTurn?.parts?.some((p: any) => p.inlineData)) answerAt = Date.now();
    };
    const stream = async (pcm: Int16Array): Promise<void> => { for (let i = 0; i < pcm.length; i += piece) { const part = pcm.subarray(i, i + piece); live.send({ realtimeInput: { audio: { data: Buffer.from(part.buffer, part.byteOffset, part.byteLength).toString("base64"), mimeType: "audio/pcm;rate=24000" } } }); await new Promise((r) => setTimeout(r, piece / 24 - 1)); } };
    const cuts: number[] = [], answers: number[] = [];
    for (const line of ["एक मिनट रुकिए, price बताइए।", "अच्छा ये बताइए, ये WhatsApp पर भी चलता है?", "Wait, does it work in English also?"]) {
      cutAt = 0; answerAt = 0; waiting = false; spoken = false;
      live.send({ realtimeInput: { text: "Please explain how AI calling works." } });
      await stream(new Int16Array(24000 * 3));
      const pcm = visitorSpeech(line, line.startsWith("W") ? "Rishi" : "Lekha"); const [from, to] = edges(pcm); const t0 = Date.now();
      await stream(pcm); const t1 = Date.now(); spoken = true;
      await stream(new Int16Array(24000 * 5));
      const scale = (t1 - t0) / (pcm.length / 24);
      if (cutAt) cuts.push(Math.round(cutAt - t0 - from * scale));
      if (answerAt) answers.push(Math.round(answerAt - t0 - to * scale));
    }
    console.log(`${label}: interruption noticed after ${cuts.join(", ")} ms; answer starts ${answers.join(", ")} ms after the last sound ${live.closed ?? ""}`);
    live.close();
  }
  process.exit(0);
}
setTimeout(() => process.exit(0), 300);
