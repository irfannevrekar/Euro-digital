import { ArrowRight, ArrowUp, ChevronDown, Keyboard, Languages, Mic, MicOff, PhoneOff, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Unbroken } from "../components/industry/StoryParts";
import { openBookingModal } from "../constants/booking";
import { EuroJini } from "./character/EuroJini";
import { Hologram } from "./character/Hologram";
import type { DemoProfile } from "./config/demos";
import { endText, micErrorText, micHint, stateLabel } from "./labels";
import { useAudioLevel } from "./use-audio-level";
import { ActivityList, Composer, LevelBars, Transcript } from "./VoiceParts";
import { useVoice } from "./voice-context";
import "./hero.css";

/**
 * The live demo in the top section of an industry page: EuroJini, an animated character, and
 * the conversation with it. The character speaks with its own mouth, in step with the sound of
 * the voice agent (see character/). Before a call, what the visitor can ask is shown as
 * messages ready to be sent to it; during a call the same place shows the conversation. When
 * this scrolls out of view, or the visitor moves to another page, the island at the top of the
 * screen takes over.
 *
 * Phones have a layout of their own (see hero.css): EuroJini, "Start talking" and "Type
 * instead" are on the first screen, and during a call everything from the character to "End" fits on one.
 */

/** A phone, upright or on its side. */
const PHONE = "(max-width: 47.99rem), (max-width: 74.99rem) and (max-height: 30rem)";

/** "Book a demo" on phones; on wider screens it stands under the text of the page. */
function BookButton() {
  return (
    <button type="button" onClick={openBookingModal} className="jini-book md:hidden!">
      Book a demo
      <ArrowRight className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}

export default function VoiceHero({ demo }: { demo: DemoProfile }) {
  const voice = useVoice();
  const wrapRef = useRef<HTMLDivElement>(null);
  const chatRef = useRef<HTMLDivElement>(null);
  // Set when the visitor starts a call here, not from the island.
  const startedHere = useRef(false);
  const [choosing, setChoosing] = useState(false);
  // The message the visitor picked, shown as sent until the call has it.
  const [picked, setPicked] = useState<string | null>(null);
  const { setCardVisible, start } = voice;

  // The light behind the character follows the voice.
  useAudioLevel(wrapRef, voice.levels, "voice", voice.phase);

  useEffect(() => {
    const node = wrapRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setCardVisible(Boolean(entry?.isIntersecting)), { threshold: 0.3 });
    observer.observe(node);
    return () => {
      observer.disconnect();
      setCardVisible(null);
    };
  }, [setCardVisible]);

  const begin = useCallback(
    (options?: { textOnly?: boolean; firstMessage?: string }) => {
      startedHere.current = true;
      setPicked(options?.firstMessage ?? null);
      setChoosing(false);
      void start(options);
    },
    [start],
  );

  const idle = voice.phase === "idle";
  const ended = voice.phase === "ended";
  const live = !idle && !ended;

  // The button that started the call is gone: whoever uses a keyboard or a screen reader goes on
  // in the conversation. On phones the call is brought into view as a whole.
  useEffect(() => {
    if (!live || !startedHere.current) return;
    startedHere.current = false;
    chatRef.current?.focus({ preventScroll: true });
    if (!window.matchMedia(PHONE).matches) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    wrapRef.current?.scrollIntoView({ block: "end", behavior: calm ? "auto" : "smooth" });
  }, [live]);

  const hint = live ? micHint(voice.micStatus, voice.micLabel, voice.muted) : null;
  const sending = live && picked && !voice.turns.some((turn) => turn.role === "user") ? picked : null;

  return (
    <div ref={wrapRef} data-voice-ui data-agent-id="live-demo" data-testid="voice-card" data-demo={demo.slug} data-phase={voice.phase} className="jini-demo">
      <div className="jini-labels">
        <p className="max-md:hidden">{voice.personaName} · AI agent</p>
        {/* On two lines, clear of the character. */}
        <p className="md:hidden">
          {voice.personaName}
          <br />
          AI agent
        </p>
        <span className="inline-flex shrink-0 items-center gap-2">
          <span className="voice-live-dot" aria-hidden="true" />
          Live demo
        </span>
      </div>

      <div className="jini-stage">
        <span className="jini-light" aria-hidden="true" />
        <Hologram scene={demo.scene} state={voice.phase} levels={voice.levels} />
        <EuroJini name={voice.personaName} state={voice.phase} failed={ended && Boolean(voice.error)} attention={choosing} mouth={voice.mouth} levels={voice.levels} />
        {!idle && (
          <p className="jini-status voice-enter" data-testid="voice-status" data-phase={voice.phase}>
            {stateLabel(voice.phase)}
            {live && <LevelBars levels={voice.levels} source="voice" state={voice.phase} />}
          </p>
        )}
      </div>

      {/* For screen readers; while EuroJini speaks, its voice says enough. */}
      <p className="sr-only" role="status">
        {idle || voice.phase === "speaking" ? "" : stateLabel(voice.phase)}
      </p>

      <div ref={chatRef} className="jini-chat" tabIndex={-1} role="group" aria-label={`${idle ? "Start a conversation" : "Conversation"} with ${voice.personaName}`}>
        {idle && (
          <>
            <div className="jini-say jini-hello">
              <h2 className="text-xl font-bold leading-[1.625rem] text-[color:var(--primary-navy)]">Talk to {voice.personaName}</h2>
              {/* The owner, 21 Dec 2026: visitors should see before they start that they can talk in their own language. */}
              <p data-testid="voice-multilingual" className="mt-1 flex items-center gap-1.5 text-[13px] font-semibold leading-[1.125rem] text-[#0a639a]">
                <Languages className="h-4 w-4" aria-hidden="true" />
                Multilingual · speaks your language
              </p>
              {/* On laptops each sentence starts on its own line. */}
              <p className="mt-2 text-pretty text-[15px] leading-[1.375rem] text-slate-700 max-md:hidden">
                <span className="min-[75rem]:block">Talk in any language you like: English, Hindi, Arabic and more.</span> <span className="min-[75rem]:mt-1 min-[75rem]:block">It answers in yours and shows you around this site while it talks.</span>
              </p>
            </div>

            <div className="jini-messages" role="group" aria-label={`Messages you can send to ${voice.personaName}`} onPointerEnter={() => setChoosing(true)} onPointerLeave={() => setChoosing(false)} onFocus={() => setChoosing(true)} onBlur={() => setChoosing(false)}>
              {demo.suggestions.map((suggestion) => (
                <button key={suggestion.label} type="button" data-testid="voice-suggestion" onClick={() => begin({ firstMessage: suggestion.text })} className="jini-ask jini-message voice-press">
                  <span className="max-md:hidden">{suggestion.label}</span>
                  <span className="md:hidden">
                    <Unbroken text={suggestion.label} always />
                  </span>
                  <span className="jini-send" aria-hidden="true">
                    <ArrowUp className="h-3 w-3" strokeWidth={3} />
                  </span>
                </button>
              ))}
            </div>

            <div className="jini-actions mt-auto flex items-center gap-1.5">
              <button
                type="button"
                data-testid="voice-start"
                onClick={() => begin()}
                className="jini-start voice-cta inline-flex min-h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-white px-4 text-base! font-semibold! text-black hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b1538]"
              >
                <Mic className="h-5 w-5" aria-hidden="true" />
                Start talking
              </button>
              <button
                type="button"
                data-testid="voice-start-typing"
                onClick={() => begin({ textOnly: true })}
                className="jini-type voice-press inline-flex min-h-12 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 text-sm! font-medium! text-slate-300 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
              >
                <Keyboard className="h-4 w-4" aria-hidden="true" />
                Type instead
              </button>
              <BookButton />
            </div>

            <p className="jini-note md:hidden">Talk in any language you like: English, Hindi, Arabic and more. It answers in yours and shows you around this site while it talks.</p>

            <div className="jini-options flex flex-col items-start gap-1 text-[11px] leading-4 text-slate-400">
              <label className="jini-voice inline-flex min-w-0 max-w-full items-center gap-1.5">
                <span>Voice</span>
                <select
                  data-testid="voice-select"
                  value={voice.voiceId}
                  onChange={(event) => voice.setVoice(event.target.value)}
                  className="min-w-0 max-w-full cursor-pointer rounded-full bg-[color:var(--v-fill)] px-2 py-1 text-[11px] font-medium text-white ring-1 ring-inset ring-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
                >
                  {voice.voiceChoices.map((option) => (
                    <option key={option.id} value={option.id} className="text-black">
                      {option.label} ({option.gender === "female" ? "woman" : "man"})
                    </option>
                  ))}
                </select>
                <ChevronDown className="h-4 w-4 md:hidden" aria-hidden="true" />
              </label>
              <span className="jini-limit">Demo calls last up to 5 minutes</span>
            </div>
          </>
        )}

        {!idle && (
          <>
            {hint && (
              <p className="jini-hint voice-enter text-xs leading-4 text-amber-200" data-testid="voice-mic-hint" data-mic={voice.micStatus}>
                {hint}
              </p>
            )}
            {voice.micError && <p className="jini-hint text-xs leading-4 text-amber-200">{micErrorText(voice.micError)}</p>}
            {voice.error && (
              <p className="jini-hint text-xs leading-4 text-rose-300" role="alert" data-testid="voice-error">
                {voice.error}
              </p>
            )}

            <Transcript turns={voice.turns} personaName={voice.personaName} chat sending={sending} className="jini-transcript min-h-0 flex-1" />

            <ActivityList activity={voice.activity} />

            {live && (
              <>
                <Composer onSend={voice.sendText} disabled={voice.phase === "connecting"} placeholder={voice.textOnly ? "Type your question" : "Or type a message"} />
                <div className="flex items-center justify-between gap-3">
                  {!voice.textOnly ? (
                    <button
                      type="button"
                      onClick={voice.toggleMute}
                      aria-pressed={voice.muted}
                      data-testid="voice-mute"
                      className="jini-control voice-press inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full bg-[color:var(--v-fill)] px-4 text-[13px] font-medium text-white ring-1 ring-inset ring-white/10 hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
                    >
                      {voice.muted ? <MicOff className="h-4 w-4 text-rose-300" aria-hidden="true" /> : <Mic className="h-4 w-4" aria-hidden="true" />}
                      {voice.muted ? "Unmute" : "Mute"}
                      {!voice.muted && <LevelBars levels={voice.levels} source="mic" state={voice.phase} className="ml-0.5" />}
                    </button>
                  ) : (
                    <span className="text-xs text-slate-400">Typing mode</span>
                  )}
                  <button
                    type="button"
                    data-testid="voice-stop"
                    onClick={voice.stop}
                    className="jini-control jini-end voice-press inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full bg-[#ff453a] px-4 text-[13px] font-semibold text-white hover:bg-[#ff5d54] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b1538]"
                  >
                    <PhoneOff className="h-4 w-4" aria-hidden="true" />
                    End
                  </button>
                </div>
              </>
            )}

            {ended && (
              <div className="jini-after flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-[color:var(--v-line)] pt-3">
                <p className="text-[13px] leading-5 text-slate-300" data-testid="voice-ended">
                  {endText(voice.endReason)}
                </p>
                <button
                  type="button"
                  data-testid="voice-restart"
                  onClick={() => begin({ textOnly: voice.textOnly && !voice.micError })}
                  className="jini-again voice-press inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full bg-white px-4 text-[13px] font-semibold text-black hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b1538]"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  Start again
                </button>
                <BookButton />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
