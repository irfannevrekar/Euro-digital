import { Keyboard, Languages, Mic, MicOff, PhoneOff, RotateCcw } from "lucide-react";
import { useEffect, useRef } from "react";
import { Book, BookLetters } from "./Book";
import { Cloche, ClocheLights } from "./Cloche";
import { Court, CourtColonnade } from "./Court";
import { defaultDemo, type DemoProfile } from "./config/demos";
import { Funnel, FunnelReach } from "./Funnel";
import { Globe, GlobeFlights } from "./Globe";
import { endText, micErrorText, micHint, stateLabel } from "./labels";
import { Parcel, ParcelBelt } from "./Parcel";
import { Pulse, PulseTrace } from "./Pulse";
import { Rise, RiseLine } from "./Rise";
import { Route, RouteLanes } from "./Route";
import { Shield, ShieldDome } from "./Shield";
import { Solar, SolarRays } from "./Solar";
import { Stack, StackStream } from "./Stack";
import { Tower } from "./Tower";
import { useAudioLevel } from "./use-audio-level";
import { useTilt } from "./use-tilt";
import { Vault, VaultLines } from "./Vault";
import { ActivityList, Composer, LevelBars, Transcript } from "./VoiceParts";
import { useVoice } from "./voice-context";

/**
 * The live demo on an industry page, where the visitor talks to the assistant. The scene in
 * the middle belongs to the industry (config/demos.ts): on the real-estate page a night
 * skyline with a small tower in 3D, on the healthcare page a cross in 3D over a heart-monitor
 * trace, on the consultancy page a row of rising columns, on the education page a book that
 * opens, on the banking page a vault door, on the software page three sheets of glass, on the
 * insurance page a shield, on the solar page a panel under a sun, on the digital marketing page a
 * funnel, on the ecommerce page a parcel, on the law firms page a courthouse, on the logistics page
 * a route on a map, on the restaurants page a serving dome, on the travel agencies page a globe. The card leans towards the pointer; starting a call assembles the centrepiece, which
 * then lights with the voice. When the stage scrolls out of view, or the visitor moves to
 * another page, the island at the top of the screen takes over.
 */
export default function VoiceLiveCard({ demo = defaultDemo }: { demo?: DemoProfile }) {
  const voice = useVoice();
  const cardRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const { setCardVisible } = voice;

  // The glow around the stage follows the voice.
  useAudioLevel(wrapRef, voice.levels, "voice", voice.phase);

  useEffect(() => {
    const node = cardRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setCardVisible(Boolean(entry?.isIntersecting)), { threshold: 0.3 });
    observer.observe(node);
    return () => {
      observer.disconnect();
      setCardVisible(null);
    };
  }, [setCardVisible]);

  const idle = voice.phase === "idle";
  const ended = voice.phase === "ended";
  const live = !idle && !ended;
  const hint = live ? micHint(voice.micStatus, voice.micLabel, voice.muted) : null;
  // Less lean while a call is on: the visitor may be typing in the card.
  useTilt(wrapRef, live ? 2 : 5);

  return (
    <div ref={wrapRef} className="voice-stage-wrap min-w-0" data-voice-ui>
      <div className="voice-stage-bloom" aria-hidden="true" />

      <div ref={cardRef} data-agent-id="live-demo" data-testid="voice-card" data-demo={demo.slug} data-phase={voice.phase} className="voice-stage flex flex-col px-5 pb-3 pt-3.5 sm:px-8">
        <div className="voice-stage-edge" aria-hidden="true" />
        <div className="voice-stage-glare" aria-hidden="true" />

        <div className="relative z-10 flex items-center justify-between gap-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[color:var(--v-dim)]">{voice.personaName} · AI agent</p>
          <span className="inline-flex shrink-0 items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-[color:var(--v-dim)]">
            <span className="voice-live-dot" aria-hidden="true" />
            Live demo
          </span>
        </div>

        {demo.scene === "pulse" ? (
          <div className="voice-scene" data-scene="pulse">
            <PulseTrace />
            <Pulse state={voice.phase} levels={voice.levels} />
          </div>
        ) : demo.scene === "rise" ? (
          <div className="voice-scene" data-scene="rise">
            <RiseLine />
            <Rise state={voice.phase} levels={voice.levels} />
          </div>
        ) : demo.scene === "book" ? (
          <div className="voice-scene" data-scene="book">
            <BookLetters />
            <Book state={voice.phase} levels={voice.levels} />
          </div>
        ) : demo.scene === "vault" ? (
          <div className="voice-scene" data-scene="vault">
            <VaultLines />
            <Vault state={voice.phase} levels={voice.levels} />
          </div>
        ) : demo.scene === "stack" ? (
          <div className="voice-scene" data-scene="stack">
            <StackStream />
            <Stack state={voice.phase} levels={voice.levels} />
          </div>
        ) : demo.scene === "shield" ? (
          <div className="voice-scene" data-scene="shield">
            <ShieldDome />
            <Shield state={voice.phase} levels={voice.levels} />
          </div>
        ) : demo.scene === "solar" ? (
          <div className="voice-scene" data-scene="solar">
            <SolarRays />
            <Solar state={voice.phase} levels={voice.levels} />
          </div>
        ) : demo.scene === "funnel" ? (
          <div className="voice-scene" data-scene="funnel">
            <FunnelReach />
            <Funnel state={voice.phase} levels={voice.levels} />
          </div>
        ) : demo.scene === "parcel" ? (
          <div className="voice-scene" data-scene="parcel">
            <ParcelBelt />
            <Parcel state={voice.phase} levels={voice.levels} />
          </div>
        ) : demo.scene === "court" ? (
          <div className="voice-scene" data-scene="court">
            <CourtColonnade />
            <Court state={voice.phase} levels={voice.levels} />
          </div>
        ) : demo.scene === "route" ? (
          <div className="voice-scene" data-scene="route">
            <RouteLanes />
            <Route state={voice.phase} levels={voice.levels} />
          </div>
        ) : demo.scene === "cloche" ? (
          <div className="voice-scene" data-scene="cloche">
            <ClocheLights />
            <Cloche state={voice.phase} levels={voice.levels} />
          </div>
        ) : demo.scene === "globe" ? (
          <div className="voice-scene" data-scene="globe">
            <GlobeFlights />
            <Globe state={voice.phase} levels={voice.levels} />
          </div>
        ) : (
          <div className="voice-scene" data-scene="tower">
            <span className="voice-skyline voice-skyline-far" aria-hidden="true" />
            <span className="voice-skyline voice-skyline-near" aria-hidden="true" />
            <Tower state={voice.phase} levels={voice.levels} />
          </div>
        )}

        {idle && (
          <div className="voice-panel relative text-center">
            <div className="flex flex-col items-center gap-1.5 pt-1 sm:max-lg:flex-row sm:max-lg:justify-center sm:max-lg:gap-3">
              <h2 className="voice-title text-2xl font-semibold text-white">Talk to {voice.personaName}</h2>
              {/* The owner, 21 Dec 2026: visitors should see before they start that they can talk in their own language. */}
              <p data-testid="voice-multilingual" className="inline-flex items-center gap-1.5 rounded-full bg-cyan-400/10 px-2.5 py-0.5 text-[11px] leading-4 font-semibold text-cyan-200 ring-1 ring-inset ring-cyan-300/30">
                <Languages className="h-3 w-3" aria-hidden="true" />
                Multilingual · speaks your language
              </p>
            </div>
            <p className="mx-auto mt-1.5 max-w-[34rem] text-[13px] leading-[1.125rem] text-[color:var(--v-dim)]">
              Talk in any language you like: English, Hindi, Arabic and more. It answers in yours and shows you around this site while it talks.
            </p>

            <div className="mt-2.5 flex items-center justify-center gap-2">
              <button
                type="button"
                data-testid="voice-start"
                onClick={() => void voice.start()}
                className="voice-cta inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full bg-white px-4 text-base max-sm:flex-1 font-semibold text-black hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-2 focus-visible:ring-offset-black sm:min-w-52"
              >
                <Mic className="h-5 w-5" aria-hidden="true" />
                Start talking
              </button>
              <button
                type="button"
                data-testid="voice-start-typing"
                onClick={() => void voice.start({ textOnly: true })}
                className="voice-press inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 text-sm! font-medium! text-[color:var(--v-dim)] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
              >
                <Keyboard className="h-4 w-4" aria-hidden="true" />
                Type instead
              </button>
            </div>

            <div className="mt-3.5 grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap sm:justify-center">
              {demo.suggestions.map((suggestion) => (
                <button
                  key={suggestion.label}
                  type="button"
                  data-testid="voice-suggestion"
                  onClick={() => void voice.start({ firstMessage: suggestion.text })}
                  className="voice-press cursor-pointer rounded-full bg-[color:var(--v-fill)] px-3 py-1.5 text-xs! leading-4! font-medium! max-sm:min-h-10 max-sm:py-1 text-[color:var(--v-dim)] ring-1 ring-inset ring-white/10 hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
                >
                  {suggestion.label}
                </button>
              ))}
            </div>

            <div className="mt-2.5 flex items-center justify-center gap-x-2.5 gap-y-1 border-t border-[color:var(--v-line)] pt-2 text-[11px] text-[color:var(--v-faint)] max-sm:flex-wrap">
              <label className="inline-flex min-w-0 items-center gap-1.5">
                <span>Voice</span>
                <select
                  data-testid="voice-select"
                  value={voice.voiceId}
                  onChange={(event) => voice.setVoice(event.target.value)}
                  className="min-w-0 cursor-pointer rounded-full bg-[color:var(--v-fill)] px-2 py-1 text-[11px] font-medium text-white ring-1 ring-inset ring-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
                >
                  {voice.voiceChoices.map((option) => (
                    <option key={option.id} value={option.id} className="text-black">
                      {option.label} ({option.gender === "female" ? "woman" : "man"})
                    </option>
                  ))}
                </select>
              </label>
              <span className="shrink-0">Demo calls last up to 5 minutes</span>
            </div>
          </div>
        )}

        {!idle && (
          <div className="voice-panel relative flex min-h-0 flex-1 flex-col">
            <div className="flex flex-col items-center">
              <p className="inline-flex items-center gap-2.5 pt-1 text-sm font-medium text-[color:var(--v-dim)]" data-testid="voice-status" data-phase={voice.phase}>
                {stateLabel(voice.phase)}
                {live && <LevelBars levels={voice.levels} source="voice" state={voice.phase} />}
              </p>
            </div>

            {hint && (
              <p className="voice-enter mt-1 text-center text-xs leading-4 text-amber-200" data-testid="voice-mic-hint" data-mic={voice.micStatus}>
                {hint}
              </p>
            )}
            {voice.micError && <p className="mt-1 text-center text-xs leading-4 text-amber-200">{micErrorText(voice.micError)}</p>}
            {voice.error && (
              <p className="mt-1 text-center text-xs leading-4 text-rose-300" role="alert" data-testid="voice-error">
                {voice.error}
              </p>
            )}

            <Transcript turns={voice.turns} personaName={voice.personaName} className="min-h-0 flex-1" />

            <div className="mt-1.5 min-h-6">
              <ActivityList activity={voice.activity} />
            </div>

            {live && (
              <div className="mt-1.5 space-y-2">
                <Composer onSend={voice.sendText} disabled={voice.phase === "connecting"} placeholder={voice.textOnly ? "Type your question" : "Or type a message"} />
                <div className="flex items-center justify-between gap-3">
                  {!voice.textOnly ? (
                    <button
                      type="button"
                      onClick={voice.toggleMute}
                      aria-pressed={voice.muted}
                      data-testid="voice-mute"
                      className="voice-press inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full bg-[color:var(--v-fill)] px-4 text-[13px] font-medium text-white ring-1 ring-inset ring-white/10 hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
                    >
                      {voice.muted ? <MicOff className="h-4 w-4 text-rose-300" aria-hidden="true" /> : <Mic className="h-4 w-4" aria-hidden="true" />}
                      {voice.muted ? "Unmute" : "Mute"}
                      {!voice.muted && <LevelBars levels={voice.levels} source="mic" state={voice.phase} className="ml-0.5" />}
                    </button>
                  ) : (
                    <span className="text-xs text-[color:var(--v-faint)]">Typing mode</span>
                  )}
                  <button
                    type="button"
                    data-testid="voice-stop"
                    onClick={voice.stop}
                    className="voice-press inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full bg-[#ff453a] px-4 text-[13px] font-semibold text-white hover:bg-[#ff5d54] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 focus-visible:ring-offset-2 focus-visible:ring-offset-black"
                  >
                    <PhoneOff className="h-4 w-4" aria-hidden="true" />
                    End
                  </button>
                </div>
              </div>
            )}

            {ended && (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-[color:var(--v-line)] pt-2.5">
                <p className="text-[13px] leading-5 text-[color:var(--v-dim)]" data-testid="voice-ended">
                  {endText(voice.endReason)}
                </p>
                <button
                  type="button"
                  data-testid="voice-restart"
                  onClick={() => void voice.start({ textOnly: voice.textOnly && !voice.micError })}
                  className="voice-press inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full bg-white px-4 text-[13px] font-semibold text-black hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-2 focus-visible:ring-offset-black"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  Start again
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
