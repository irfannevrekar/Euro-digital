import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";
import { VOICE_STORAGE_KEY, defaultVoiceId, personaFor, voiceOption, voices } from "./config/agent";
import { pageForPath, pageKind, pageMarker } from "./config/site-map";
import { pageNote, runTool, type ToolOutcome, type WhatsappAnswer } from "./navigation";
import { MicCapture, type MicError } from "./realtime/audio-in";
import { closedMouth } from "./character/mouth";
import { SpeakerOutput } from "./realtime/audio-out";
import { BargeDetector } from "./realtime/barge";
import { hedgedFetch } from "./realtime/hedged-fetch";
import { type AgentState, type ClientEvent, type EndReason, RealtimeClient, type ToolCall, type WebSocketLike } from "./realtime/client";
import { GeminiClient } from "./realtime/gemini-client";
import { engineFor, gemini, geminiVoice, geminiVoices } from "./config/gemini";
import { stripCues } from "./realtime/cues";
import { detectLanguage, stripDeliveryTags } from "./realtime/language";
import { Ringback } from "./realtime/ringback";
import type { GeminiCarry, SessionGrant, SessionMetrics } from "./realtime/types";
import { VoiceContext, type Activity, type Turn, type VoiceContextValue, type VoiceState as State } from "./voice-context";

/**
 * The voice assistant's engine, mounted once in the root layout so a conversation keeps
 * going while the visitor (or the assistant) moves between pages. The widgets on screen
 * (the live demo card and the floating dock) only read from this and call its actions.
 */

type Action =
  | { type: "starting"; textOnly: boolean }
  | { type: "phase"; phase: AgentState }
  | { type: "turn"; role: Turn["role"]; id: string; text: string; final: boolean; cut?: boolean }
  | { type: "activity"; icon: Activity["icon"]; text: string }
  | { type: "error"; message: string }
  | { type: "mic_error"; error: MicError }
  | { type: "mic"; status: State["micStatus"]; label?: string }
  | { type: "muted"; muted: boolean }
  | { type: "ended"; reason: EndReason }
  | { type: "reset" };

const initialState: State = { phase: "idle", turns: [], activity: [], error: null, micError: null, micStatus: "off", micLabel: "", endReason: null, textOnly: false, muted: false, startedAt: null };

let activitySeq = 0;

/**
 * Which instructions the assistant gets. ?v=lean on any page of the test site picks the short
 * ones for the rest of that browser tab (the address loses the ?v as the visitor moves between
 * pages, so it is remembered); ?v=full goes back.
 */
function promptVariant(): string | null {
  try {
    const asked = new URLSearchParams(window.location.search).get("v");
    if (asked === "lean") sessionStorage.setItem("voice-variant", "lean");
    else if (asked) sessionStorage.removeItem("voice-variant");
    return sessionStorage.getItem("voice-variant");
  } catch {
    return null;
  }
}

/**
 * Which service answers the call: Google's Gemini 4 Live (it listens, thinks and speaks itself)
 * on every address. `?engine=xai` on any page switches this browser tab to the earlier
 * engine, `?engine=gemini` back. Kept for the tab, because the assistant changes pages.
 * `?lang=en-IN` or `?lang=hi-IN` picks what the Gemini voice is conditioned on, and
 * `?voice=<id>` one of Google's voices from the menu (the voice comparison page links here so).
 */
function voiceEngine(): { engine: "gemini" | null; lang: string | null } {
  const query = new URLSearchParams(window.location.search);
  const asked = query.get("engine");
  const lang = query.get("lang");
  try {
    const { engine, keep } = engineFor(asked, sessionStorage.getItem("voice-engine"));
    if (keep) sessionStorage.setItem("voice-engine", keep);
    else sessionStorage.removeItem("voice-engine");
    if (lang === "hi" || lang === "hi-IN" || lang === "en-IN") sessionStorage.setItem("voice-lang", lang);
    else if (lang) sessionStorage.removeItem("voice-lang");
    return { engine, lang: sessionStorage.getItem("voice-lang") };
  } catch {
    // A browser that keeps nothing for the tab: the link alone decides.
    return { engine: engineFor(asked, null).engine, lang: null };
  }
}

/**
 * How a reply is cut for the speech engine. Whole sentences is the default; adding ?cut=early
 * to the address brings back the earlier way (speech from the first three words) for that
 * tab, so the two can be compared by ear, and ?cut=whole goes back.
 */
function speechCut(): "early" | "whole" {
  try {
    const asked = new URLSearchParams(window.location.search).get("cut");
    if (asked === "early") sessionStorage.setItem("voice-cut", "early");
    else if (asked) sessionStorage.removeItem("voice-cut");
    return sessionStorage.getItem("voice-cut") === "early" ? "early" : "whole";
  } catch {
    return "whole";
  }
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "starting":
      return { ...initialState, phase: "connecting", textOnly: action.textOnly, startedAt: Date.now() };
    case "phase":
      return state.phase === "ended" ? state : { ...state, phase: action.phase };
    case "turn": {
      if (!action.text && !action.final) return state;
      const key = `${action.role}:${action.id}`;
      const index = state.turns.findIndex((turn) => turn.id === key);
      // A reply that was interrupted before any of it was heard was never said: it is not shown.
      if (action.cut && !action.text) return index === -1 ? state : { ...state, turns: state.turns.filter((turn) => turn.id !== key) };
      const turn: Turn = { id: key, role: action.role, text: action.text, final: action.final };
      if (index === -1) return action.text ? { ...state, turns: [...state.turns, turn] } : state;
      const turns = state.turns.slice();
      turns[index] = { ...turn, text: action.text || turns[index]!.text };
      return { ...state, turns };
    }
    case "activity":
      activitySeq += 1;
      return { ...state, activity: [...state.activity, { id: activitySeq, icon: action.icon, text: action.text }].slice(-6) };
    case "error":
      return { ...state, error: action.message };
    case "mic_error":
      return { ...state, micError: action.error, micStatus: "off", textOnly: true };
    case "mic":
      return state.phase === "ended" || state.phase === "idle" ? state : { ...state, micStatus: action.status, micLabel: action.label ?? state.micLabel };
    case "muted":
      return { ...state, muted: action.muted };
    case "ended":
      return { ...state, phase: "ended", endReason: action.reason, muted: false, micStatus: "off" };
    case "reset":
      return initialState;
  }
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? null;
}

/** What the Gemini engine adds to the end-of-call report: numbers and settings, never words. */
function geminiReport(numbers: NonNullable<SessionMetrics["gemini"]>, client: GeminiClient): Record<string, string | number | null> {
  return {
    model: client.setup?.model ?? null,
    voice_name: client.setup?.voice ?? null,
    locale: client.setup?.locale ?? null,
    tokens_total: numbers.tokens_total,
    languages_asked: numbers.languages_asked,
    languages_answered: numbers.languages_answered,
    transitions: numbers.transitions,
    transitions_failed: numbers.transitions_failed,
    transition_ms: median(numbers.transition_ms),
    resumed: numbers.resumed,
    retold: numbers.retold,
    buffered_ms: median(numbers.buffered_ms),
    buffered_max_ms: numbers.buffered_ms.length > 0 ? Math.max(...numbers.buffered_ms) : null,
    playback_errors: numbers.playback_errors,
    carried_on: numbers.carried_on,
  };
}

/** The voice picked for the Gemini engine, kept apart from the choice for the usual one. */
const GEMINI_VOICE_KEY = "ed_voice_gemini";

/** The mic level above which the visitor is taken to be speaking, and the quiet before it that makes it a new start. */
const VOICE_LEVEL = 0.1;
const VOICE_QUIET_MS = 350;

/** Sends a short technical report about the microphone to the server log. Never audio or words. */
function reportMic(stage: string, mic: MicCapture | null, extra: Record<string, string | number | boolean | null> = {}): void {
  const send = (permission: string): void => {
    const body = JSON.stringify({ stage, permission, ua: navigator.userAgent.slice(0, 180), ...(mic?.diagnostics() ?? {}), ...extra });
    void fetch("/api/voice/diag", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => undefined);
  };
  try {
    navigator.permissions
      .query({ name: "microphone" as PermissionName })
      .then((status) => send(status.state))
      .catch(() => send("unknown"));
  } catch {
    send("unknown");
  }
}

export function VoiceProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [voiceId, setVoiceId] = useState(defaultVoiceId);
  // The menu shows the voices of the engine that answers; known only in the browser.
  const [engine, setEngine] = useState<"gemini" | null>(null);
  const [cardVisible, setCardVisible] = useState<boolean | null>(null);
  const navigate = useNavigate();
  const location = useLocation();

  const clientRef = useRef<RealtimeClient | GeminiClient | null>(null);
  const engineRef = useRef<"gemini" | null>(null);
  const micRef = useRef<MicCapture | null>(null);
  const speakerRef = useRef<SpeakerOutput | null>(null);
  const ringRef = useRef<Ringback | null>(null);
  const micLevelRef = useRef(0);
  const mutedRef = useRef(false);
  const voiceRef = useRef(defaultVoiceId);
  const pathRef = useRef(location.pathname);
  // Where the call began: its demo, its greeting and its trade rules belong to that page.
  const callPathRef = useRef(location.pathname);
  const whatsappRef = useRef<SessionGrant["whatsapp"]>(null);
  const firstMessageRef = useRef<string | null>(null);
  const heardAgentRef = useRef(false);
  const toolNavigationRef = useRef(false);
  const restartRef = useRef<{ textOnly: boolean } | null>(null);
  const sentChunksRef = useRef(0);
  const userTurnsRef = useRef(0);
  // When the visitor last started to speak (by the microphone's level), for timing interruptions.
  const voiceOnsetRef = useRef<number | null>(null);
  const lastLoudRef = useRef(0);
  const interruptMsRef = useRef<number[]>([]);
  const endpointMsRef = useRef<number[]>([]);
  const bargeRef = useRef(new BargeDetector());
  const bargeAllowedRef = useRef(true);
  const lowerMsRef = useRef<number[]>([]);

  // The visitor's saved voice choice.
  useEffect(() => {
    if (voiceEngine().engine === "gemini") {
      setEngine("gemini");
      const linked = new URLSearchParams(window.location.search).get("voice");
      if (linked && geminiVoices.some((voice) => voice.id === linked)) window.localStorage.setItem(GEMINI_VOICE_KEY, linked);
      const chosen = window.localStorage.getItem(GEMINI_VOICE_KEY);
      // Nothing chosen: the server's default voice answers, which GEMINI_LIVE_VOICE may have changed.
      voiceRef.current = chosen ? geminiVoice(chosen).id : "";
      setVoiceId(geminiVoice(chosen).id);
      return;
    }
    const saved = window.localStorage.getItem(VOICE_STORAGE_KEY);
    if (saved) {
      const voice = voiceOption(saved).id;
      voiceRef.current = voice;
      setVoiceId(voice);
    }
  }, []);

  const teardown = useCallback(() => {
    ringRef.current?.stop();
    micRef.current?.stop();
    micRef.current = null;
    speakerRef.current?.close();
    speakerRef.current = null;
    clientRef.current = null;
    micLevelRef.current = 0;
    mutedRef.current = false;
  }, []);

  const handleEvent = useCallback(
    (event: ClientEvent) => {
      const client = clientRef.current;
      switch (event.type) {
        case "state":
          if (event.state === "speaking") {
            heardAgentRef.current = true;
            ringRef.current?.stop();
          }
          // A question picked from the suggestions is sent once the greeting has been spoken.
          if (event.state === "listening" && heardAgentRef.current && firstMessageRef.current) {
            const text = firstMessageRef.current;
            firstMessageRef.current = null;
            client?.sendText(text);
          }
          if (event.state !== "ended") dispatch({ type: "phase", phase: event.state });
          break;
        case "user_transcript":
          if (event.final && event.text) userTurnsRef.current += 1;
          dispatch({ type: "turn", role: "user", id: event.itemId, text: event.text, final: event.final });
          if (event.final && event.text) client?.noteLanguage(detectLanguage(event.text).id);
          break;
        case "assistant_transcript":
          dispatch({ type: "turn", role: "assistant", id: event.itemId, text: stripCues(stripDeliveryTags(event.text)), final: event.final, cut: event.cut });
          break;
        case "interrupted": {
          // From the visitor's first sound to the assistant falling silent.
          const onset = voiceOnsetRef.current;
          if (onset !== null && performance.now() - onset < 3000) interruptMsRef.current.push(Math.round(performance.now() - onset));
          voiceOnsetRef.current = null;
          // The voice was cut: full loudness again for the next reply.
          if (bargeRef.current.reset()) speakerRef.current?.lower(false, true);
          break;
        }
        case "turn_ended": {
          // From the visitor's last sound to the voice service deciding the turn is over.
          const quietFor = performance.now() - lastLoudRef.current;
          if (lastLoudRef.current > 0 && quietFor < 5000) endpointMsRef.current.push(Math.round(quietFor));
          break;
        }
        case "error":
          if (!event.recoverable) dispatch({ type: "error", message: event.message });
          break;
        case "ended": {
          // How the separate speech engine did, for the server log: numbers only.
          const speech = speakerRef.current?.speechStats();
          const net = speakerRef.current?.connectionStats();
          const gaps = speakerRef.current?.gaps();
          const toolMs = event.metrics.tools.map((tool) => tool.ms);
          // With the separate speech engine the answer is timed to the first sound that was played; without it, to the first audio from the voice service.
          const answerMs = speech && speech.turnToSoundMs.length > 0 ? speech.turnToSoundMs : event.metrics.time_to_first_audio_ms;
          const report = {
            engine: engineRef.current ?? "xai",
            turn_tokens: event.metrics.turn_tokens ?? null,
            variant: promptVariant() ?? "full",
            cut: speechCut(),
            demo: pageKind(pageForPath(pathRef.current)),
            speech_replies: speech?.replies ?? 0,
            speech_first_ms: median(speech?.firstSoundMs ?? []),
            speech_failures: speech?.failures ?? 0,
            speech_failure: speech?.lastFailure ?? null,
            speech_fallback: speech?.fallback ?? false,
            answer_ms: median(answerMs),
            answer_max_ms: answerMs.length > 0 ? Math.max(...answerMs) : null,
            first_text_ms: median(event.metrics.first_text_ms),
            recognition_ms: median(event.metrics.recognition_ms),
            endpoint_ms: median(endpointMsRef.current),
            endpoint_max_ms: endpointMsRef.current.length > 0 ? Math.max(...endpointMsRef.current) : null,
            tools: toolMs.length,
            tool_ms: median(toolMs),
            tool_max_ms: toolMs.length > 0 ? Math.max(...toolMs) : null,
            gaps: gaps?.count ?? 0,
            gap_max_ms: gaps?.maxMs ?? 0,
            interruptions: event.metrics.interruptions,
            interrupt_ms: median(interruptMsRef.current),
            lowered: lowerMsRef.current.length,
            lower_ms: median(lowerMsRef.current),
            idle_checkins: event.metrics.idle_checkins,
            reconnects: event.metrics.reconnects,
            net_ms: net?.medianMs ?? null,
            net_max_ms: net?.maxMs ?? null,
            net_lost: net?.lost ?? 0,
            net_resent: net?.hedges ?? 0,
            ...(event.metrics.gemini && clientRef.current instanceof GeminiClient ? geminiReport(event.metrics.gemini, clientRef.current) : {}),
          };
          // Numbers only. Kept on the page for the tests, and shown in the console with ?debug=voice.
          (window as unknown as { __voiceReport?: typeof report }).__voiceReport = report;
          if (/[?&]debug=voice\b/.test(window.location.search)) {
            console.table(report);
            // The conversation itself, for whoever is testing at this browser. It is not sent anywhere.
            if (engineRef.current === "gemini" && clientRef.current instanceof GeminiClient) console.log(clientRef.current.transcript().join("\n"));
          }
          if ((speech && speech.replies + speech.failures > 0) || event.metrics.first_text_ms.length > 0 || event.metrics.time_to_first_audio_ms.length > 0) reportMic("call_ended", null, report);
          teardown();
          dispatch({ type: "ended", reason: event.reason });
          break;
        }
        default:
          break;
      }
    },
    [teardown],
  );

  const executeTool = useCallback(
    async (call: ToolCall): Promise<string> => {
      toolNavigationRef.current = true;
      let outcome: ToolOutcome;
      try {
        const whatsapp = whatsappRef.current;
        outcome = await runTool(call.name, call.arguments, {
          go: (path) => void navigate(path),
          currentPath: () => pathRef.current,
          // The number goes to this site's own server, which hands it to the CRM. Nothing is kept in the page.
          ...(whatsapp && {
            sendWhatsapp: async (details): Promise<WhatsappAnswer> => {
              // Deliberately sent once, on one connection: a second copy could reach another
              // server instance and the message would go out twice.
              const response = await fetch(whatsapp.url, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ...details, pass: whatsapp.token, page: pathRef.current }),
                signal: AbortSignal.timeout(9000),
              });
              return (await response.json().catch(() => ({ ok: false, error: "send_failed" }))) as WhatsappAnswer;
            },
          }),
        });
      } catch {
        outcome = { ok: false, error: "tool_failed", hint: "Something went wrong on the page. Tell the visitor where to find it in the menu." };
      }
      // The route change this tool caused must not be reported back as the visitor moving by themselves.
      window.setTimeout(() => {
        toolNavigationRef.current = false;
      }, 400);
      if (outcome.activity?.text) dispatch({ type: "activity", icon: outcome.activity.icon, text: outcome.activity.text });
      else if (!outcome.ok) dispatch({ type: "activity", icon: "alert", text: "Could not open that" });
      const { activity: _activity, ...forModel } = outcome;
      void _activity;
      return JSON.stringify(forModel);
    },
    [navigate],
  );

  const start = useCallback<VoiceContextValue["start"]>(
    async (options = {}) => {
      if (clientRef.current) return;
      const textOnly = Boolean(options.textOnly);
      dispatch({ type: "starting", textOnly });
      firstMessageRef.current = options.firstMessage ?? null;
      heardAgentRef.current = false;
      sentChunksRef.current = 0;
      userTurnsRef.current = 0;
      voiceOnsetRef.current = null;
      lastLoudRef.current = 0;
      interruptMsRef.current = [];
      endpointMsRef.current = [];
      bargeRef.current.reset();
      lowerMsRef.current = [];
      bargeAllowedRef.current = new URLSearchParams(window.location.search).get("duck") !== "off";

      const { engine, lang } = voiceEngine();
      engineRef.current = engine;
      callPathRef.current = pathRef.current;
      const speaker = new SpeakerOutput();
      if (speechCut() === "early") speaker.sentenceWaitMs = 0;
      speakerRef.current = speaker;
      void speaker.unlock();
      if (!textOnly) {
        ringRef.current ??= new Ringback();
        ringRef.current.start();
      }

      const fetchGrant = async (sessionId: string | null, carry?: GeminiCarry): Promise<SessionGrant> => {
        // Sent a second way if the first has no answer: a dead connection must not leave the call "Connecting" for 20 s.
        const response = await hedgedFetch(
          "/api/voice/token",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ session_id: sessionId ?? undefined, voice: voiceRef.current, page_path: engine ? callPathRef.current : pathRef.current, variant: promptVariant() ?? undefined, engine: engine ?? undefined, lang: (engine && lang) || undefined, carry }),
          },
          { hedgeAfterMs: 2500, timeoutMs: 15_000 },
        );
        const data = (await response.json().catch(() => ({}))) as SessionGrant | { error?: { message?: string } };
        if (!response.ok || !("token" in data)) {
          throw new Error(("error" in data && data.error?.message) || "The voice assistant could not start. Please try again.");
        }
        // A typed conversation has no speech to detect, so the silence check-in is switched off.
        if (textOnly) delete data.session.turn_detection.idle_timeout_ms;
        whatsappRef.current = data.whatsapp ?? null;
        // No voice chosen: the menu shows the one the server picked.
        if (engine === "gemini" && !voiceRef.current && geminiVoices.some((voice) => voice.id === data.voice)) setVoiceId(data.voice);
        return data;
      };

      const client =
        engine === "gemini"
          ? new GeminiClient({
              fetchGrant,
              createSocket: (url) => new WebSocket(url) as unknown as WebSocketLike,
              sink: speaker,
              executeTool,
              onEvent: handleEvent,
              // The microphone's level is timed on the page's clock; the client counts in wall-clock time.
              whereNow: () => (pathRef.current === callPathRef.current ? null : pageNote(pathRef.current)),
              lastVoiceAt: () => (lastLoudRef.current > 0 ? Date.now() - (performance.now() - lastLoudRef.current) : null),
            })
          : new RealtimeClient({
              fetchGrant,
              createSocket: (url, protocols) => new WebSocket(url, protocols) as unknown as WebSocketLike,
              sink: speaker,
              executeTool,
              onEvent: handleEvent,
            });
      clientRef.current = client;
      if (textOnly) client.setIdleEnd(false);

      if (!textOnly) {
        const mic = new MicCapture({
          ...(engine === "gemini" && { pieceMs: gemini.micPieceMs }),
          // Nothing is sent while the call is still ringing or the visitor has muted.
          onChunk: (pcm) => {
            if (!ringRef.current?.ringing && !mutedRef.current) {
              clientRef.current?.sendAudio(pcm);
              sentChunksRef.current += 1;
            }
          },
          onLevel: (level) => {
            micLevelRef.current = mutedRef.current ? 0 : level;
            const now = performance.now();
            // The visitor seems to start speaking over the assistant: its voice drops at once,
            // and is cut when the voice service confirms (?duck=off switches this off).
            const speaker = speakerRef.current;
            if (speaker && bargeAllowedRef.current) {
              const barge = bargeRef.current;
              const onset = barge.onset();
              const act = barge.feed(mutedRef.current ? 0 : level, now, speaker.isPlaying());
              if (act === "lower") {
                speaker.lower(true);
                if (onset !== null) lowerMsRef.current.push(Math.round(now - onset));
              } else if (act === "restore") speaker.lower(false);
            }
            if (level < VOICE_LEVEL || mutedRef.current) return;
            if (now - lastLoudRef.current > VOICE_QUIET_MS) voiceOnsetRef.current = now;
            lastLoudRef.current = now;
          },
          onSignal: () => {
            if (micRef.current === mic) dispatch({ type: "mic", status: "on" });
          },
        });
        micRef.current = mic;
        dispatch({ type: "mic", status: "asking" });
        mic
          .start()
          .then(() => {
            if (micRef.current !== mic) return;
            dispatch({ type: "mic", status: "on", label: mic.label });
            reportMic("mic_started", mic);
            // A working microphone always sends some sound, even in a quiet room. Pure silence means
            // it is muted, blocked by the system, or the wrong input: say so instead of just waiting.
            window.setTimeout(() => {
              if (micRef.current !== mic) return;
              if (!mic.heardSignal) dispatch({ type: "mic", status: "quiet" });
              reportMic("mic_after_5s", mic, { ringing: Boolean(ringRef.current?.ringing), muted: mutedRef.current, chunks_sent: sentChunksRef.current });
            }, 5000);
            window.setTimeout(() => {
              if (micRef.current === mic) reportMic("mic_after_25s", mic, { ringing: Boolean(ringRef.current?.ringing), muted: mutedRef.current, chunks_sent: sentChunksRef.current, user_turns: userTurnsRef.current });
            }, 25000);
          })
          .catch((error: unknown) => {
            if (micRef.current !== mic) return;
            micRef.current = null;
            ringRef.current?.stop();
            // No microphone: the visitor types instead, so silence must not end the call.
            clientRef.current?.setIdleEnd(false);
            dispatch({ type: "mic_error", error: (typeof error === "string" ? error : "unavailable") as MicError });
            reportMic("mic_failed", mic, { error: typeof error === "string" ? error : "unavailable" });
          });
      }

      try {
        await client.start();
      } catch (error) {
        teardown();
        dispatch({ type: "error", message: error instanceof Error ? error.message : "The voice assistant could not start. Please try again." });
        dispatch({ type: "ended", reason: "error" });
      }
    },
    [executeTool, handleEvent, teardown],
  );

  const stop = useCallback(() => {
    if (clientRef.current) clientRef.current.stop("user");
    else dispatch({ type: "reset" });
  }, []);

  const dismiss = useCallback(() => {
    if (clientRef.current) clientRef.current.stop("user");
    dispatch({ type: "reset" });
  }, []);

  const sendText = useCallback((text: string) => {
    clientRef.current?.sendText(text);
  }, []);

  const toggleMute = useCallback(() => {
    mutedRef.current = !mutedRef.current;
    dispatch({ type: "muted", muted: mutedRef.current });
  }, []);

  const setVoice = useCallback(
    (next: string) => {
      const own = engine === "gemini";
      const voice = own ? geminiVoice(next).id : voiceOption(next).id;
      voiceRef.current = voice;
      setVoiceId(voice);
      window.localStorage.setItem(own ? GEMINI_VOICE_KEY : VOICE_STORAGE_KEY, voice);
      // A new voice needs a new call: end this one and start again the same way.
      if (clientRef.current) {
        restartRef.current = { textOnly: state.textOnly };
        clientRef.current.stop("user");
      }
    },
    [state.textOnly, engine],
  );

  useEffect(() => {
    if (state.phase === "ended" && restartRef.current) {
      const again = restartRef.current;
      restartRef.current = null;
      void start(again);
    }
  }, [state.phase, start]);

  // Tell the assistant when the visitor moves to another page by themselves.
  useEffect(() => {
    const previous = pathRef.current;
    pathRef.current = location.pathname;
    if (previous === location.pathname || !clientRef.current || toolNavigationRef.current) return;
    clientRef.current.note(pageNote(location.pathname));
    const page = pageForPath(location.pathname);
    dispatch({ type: "activity", icon: "eye", text: `You opened ${page?.title ?? location.pathname}` });
  }, [location.pathname]);

  // Browsers pause audio in a hidden tab; pick it up again when the visitor comes back.
  useEffect(() => {
    const onVisible = (): void => {
      if (document.visibilityState !== "visible") return;
      void micRef.current?.resume();
      void speakerRef.current?.unlock();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  useEffect(
    () => () => {
      clientRef.current?.stop("user");
      teardown();
    },
    [teardown],
  );

  const levels = useCallback(() => ({ mic: micLevelRef.current, out: speakerRef.current?.level() ?? 0 }), []);
  const mouth = useCallback(() => speakerRef.current?.mouth() ?? closedMouth, []);
  const spokenShare = useCallback((turnId: string) => speakerRef.current?.spokenShare(turnId.replace(/^assistant:/, "")) ?? null, []);

  const value = useMemo<VoiceContextValue>(
    () => ({
      ...state,
      personaName: personaFor(engine === "gemini" ? (geminiVoice(voiceId).gender === "female" ? "zara" : "raju") : voiceId).name,
      voiceId,
      voiceChoices: engine === "gemini" ? geminiVoices : voices,
      active: state.phase !== "idle",
      start,
      stop,
      dismiss,
      sendText,
      toggleMute,
      setVoice,
      levels,
      mouth,
      spokenShare,
      setCardVisible,
      cardVisible,
    }),
    [state, voiceId, engine, start, stop, dismiss, sendText, toggleMute, setVoice, levels, mouth, spokenShare, cardVisible],
  );

  const page = pageForPath(location.pathname);

  return (
    <VoiceContext.Provider value={value}>
      {/* Marks which site-map page is on screen. `display: contents` keeps the layout untouched. */}
      <div data-agent-id={page ? pageMarker(page.id) : undefined} data-agent-page={page?.id} style={{ display: "contents" }}>
        {children}
      </div>
    </VoiceContext.Provider>
  );
}
