/**
 * When does a page tool make the model answer twice? The same question with the real token
 * setup (so the real instructions), the tools declared in different ways and the result sent
 * back in different ways.
 *
 *   node --env-file=.env.local --import tsx voice-bench/gemini-tools.ts [takes]
 */
import { gemini, geminiVoices, onThisCall } from "../src/voice/config/gemini.ts";
import { masterVoice } from "../src/voice/config/gemini-master.ts";
import { callTools } from "../src/voice/config/gemini-tools.ts";
import { defaultPreference } from "../src/voice/config/preference.ts";
import { buildSession } from "../src/voice/config/session.ts";

const takes = Number(process.argv[2] ?? 2);
const key = process.env.GEMINI_API_KEY!;
const manner = { opening: masterVoice("Riya", "female"), closing: onThisCall("Riya", geminiVoices[0]!, defaultPreference, true) };
const built = buildSession({ voiceId: "zara", pagePath: "/services/industry-specific/real-estate", greetingPick: 0, expressive: false, whatsapp: true, manner }).session;
const result = { ok: true, now_showing: { page: "real-estate", section: "solution-3", text: "Omnichannel assistant: answers on WhatsApp, Instagram and the website in under 5 seconds, 24 hours a day, and keeps one history for each buyer." } };
const questions = ["और ये WhatsApp पर भी काम करता है?", "Solutions dikhaiye.", "ये calling agent कैसे काम करता है?"];

async function ask(behavior: string | null, scheduling: string | null, question: string): Promise<string> {
  return new Promise((resolve) => {
    const socket = new WebSocket(`${gemini.serverWsUrl}?key=${encodeURIComponent(key)}`);
    const started = Date.now();
    let asked = 0;
    let turns = 0;
    const log: string[] = [];
    let words = "";
    const timer = setTimeout(() => finish("timeout"), 50_000);
    let idle: NodeJS.Timeout | null = null;
    const finish = (why: string): void => {
      clearTimeout(timer);
      if (idle) clearTimeout(idle);
      if (words) log.push(`"${words.trim()}"`);
      socket.onclose = null;
      socket.close();
      resolve(`${log.join(" ")}${why ? ` [${why.slice(0, 120)}]` : ""}`);
    };
    const note = (text: string): void => {
      if (words) log.push(`"${words.trim()}"`);
      words = "";
      log.push(`<${text} ${((Date.now() - asked) / 1000).toFixed(1)}s>`);
    };
    socket.onopen = () =>
      socket.send(
        JSON.stringify({
          setup: {
            model: `models/${gemini.model}`,
            generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: "sulafat" } }, languageCode: "hi-IN" } },
            systemInstruction: { parts: [{ text: built.instructions }] },
            tools: [{ functionDeclarations: [...built.tools.map((tool) => ({ name: tool.name, description: tool.description, parametersJsonSchema: tool.parameters, ...(behavior ? { behavior } : {}) })), ...callTools] }],
            outputAudioTranscription: {},
          },
        }),
      );
    socket.onclose = (event) => finish(`closed ${event.code} ${event.reason}`);
    socket.onmessage = (event) => {
      void (async () => {
        const message = JSON.parse(typeof event.data === "string" ? event.data : await (event.data as Blob).text()) as {
          setupComplete?: unknown;
          serverContent?: { outputTranscription?: { text?: string }; turnComplete?: boolean };
          toolCall?: { functionCalls: { id: string; name: string }[] };
        };
        if (message.setupComplete) {
          asked = Date.now();
          socket.send(JSON.stringify({ realtimeInput: { text: question } }));
        }
        words += message.serverContent?.outputTranscription?.text ?? "";
        if (message.serverContent?.outputTranscription?.text && idle) clearTimeout(idle);
        for (const call of message.toolCall?.functionCalls ?? []) {
          note(call.name);
          setTimeout(() => {
            note("result");
            socket.send(JSON.stringify({ toolResponse: { functionResponses: [{ id: call.id, name: call.name, response: result, ...(scheduling ? { scheduling } : {}) }] } }));
          }, 350);
        }
        if (message.serverContent?.turnComplete) {
          turns += 1;
          note(`turn ${turns} done`);
          if (idle) clearTimeout(idle);
          idle = setTimeout(() => finish(""), 4000);
        }
      })();
    };
    void started;
  });
}

const ways: [string | null, string | null][] = [[null, null], ["BLOCKING", null], ["NON_BLOCKING", "WHEN_IDLE"], ["NON_BLOCKING", "INTERRUPT"]];
for (const [behavior, scheduling] of ways)
  for (const question of questions)
    for (let take = 0; take < takes; take += 1) console.log(`${behavior ?? "as now"} ${scheduling ?? ""} | ${await ask(behavior, scheduling, question)}`.replace(/(AQ\.|AIza)[\w-]{16,}/g, "[hidden]"));
process.exit(0);
