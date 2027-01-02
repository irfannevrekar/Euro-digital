import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { ChevronDown, Compass, Mic, MicOff, PhoneOff, RotateCcw, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router";
import { demoFor } from "./config/demos";
import { pageForPath, pageKind } from "./config/site-map";
import { JiniFace } from "./JiniFace";
import { endText, micHint, stateLabel } from "./labels";
import { useAudioLevel } from "./use-audio-level";
import { useIslandPlace } from "./use-island-place";
import { ActivityList, Composer, LevelBars, Transcript } from "./VoiceParts";
import { useVoice } from "./voice-context";

const spring = { type: "spring", duration: 0.5, bounce: 0.22 } as const;

/** The words of `text` up to `share` of it (0 to 1) and a few more, ending on a whole word; never empty. */
function upTo(text: string, share: number): string {
  const end = Math.min(text.length, Math.round(text.length * share) + 24);
  if (end >= text.length) return text;
  const space = text.indexOf(" ", end);
  return space === -1 ? text : text.slice(0, space);
}

/**
 * The island: a black pill at the top of the window that carries the conversation while the
 * visitor scrolls or the assistant takes them to another page. While it is small it shows
 * what is being said right now, as two lines that follow the newest words, so the
 * conversation stays readable when the assistant has scrolled the page and the demo card is
 * out of view. Tap it and it grows into a small panel with the whole transcript and the
 * controls. On a page with a live demo it also shows before a call, as a way to start one
 * after the demo card has scrolled away.
 */
export default function VoiceIsland() {
  const voice = useVoice();
  const location = useLocation();
  const placeRef = useRef<HTMLDivElement>(null);
  useIslandPlace(placeRef, location.pathname);
  const islandRef = useRef<HTMLDivElement>(null);
  // The panel is opened per call, so a new call starts as the small pill.
  const [openFor, setOpenFor] = useState<number | null>(null);

  // The island's glow follows the voice.
  useAudioLevel(islandRef, voice.levels, "voice", voice.phase);

  const onDemoPage = demoFor(pageKind(pageForPath(location.pathname))) !== null;
  // The face is fetched ahead, so the island never opens with an empty place.
  useEffect(() => {
    if (onDemoPage) new Image().src = "/eurojini/face.webp";
  }, [onDemoPage]);
  const invite = !voice.active && onDemoPage && voice.cardVisible === false;
  const show = invite || (voice.active && voice.cardVisible !== true);
  const open = voice.active && openFor !== null && openFor === voice.startedAt;

  const ended = voice.phase === "ended";
  const live = voice.active && !ended;
  const lastTurn = voice.turns[voice.turns.length - 1];
  const lastActivity = voice.activity[voice.activity.length - 1];
  const micLine = voice.micStatus === "asking" ? "Allow the microphone to talk" : voice.micStatus === "quiet" && !voice.muted ? "Can't hear your microphone" : null;
  // What is being said, not what was done on the page: until 15 Dec 2026 a line such as
  // "Showing Solutions" replaced the assistant's words here for the rest of the call.
  const line = ended ? endText(voice.endReason) : (micLine ?? lastTurn?.text ?? stateLabel(voice.phase));
  const fromVisitor = !ended && !micLine && lastTurn?.role === "user";

  // A reply's text arrives seconds before its sound. The small island shows the words up to
  // where the voice is, so its two lines follow what is being said, not the end of the text.
  const followId = !open && live && !micLine && lastTurn?.role === "assistant" ? lastTurn.id : null;
  const { spokenShare } = voice;
  const [share, setShare] = useState<number | null>(null);
  useEffect(() => {
    if (!followId) return;
    const read = (): void => setShare(spokenShare(followId));
    read();
    const timer = setInterval(read, 200);
    return () => {
      clearInterval(timer);
      setShare(null);
    };
  }, [followId, spokenShare]);
  const caption = followId && share !== null && share < 1 ? upTo(line, share) : line;
  const hint = live ? micHint(voice.micStatus, voice.micLabel, voice.muted) : null;

  return (
    <MotionConfig reducedMotion="user">
      <div ref={placeRef} data-voice-ui className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex justify-center px-3 will-change-transform">
        <AnimatePresence>
          {show && (
            <motion.div key="island" initial={{ opacity: 0, scale: 0.84, y: -16 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9, y: -12, transition: { duration: 0.18 } }} transition={spring}>
              <motion.div
                ref={islandRef}
                layout
                transition={spring}
                style={{ borderRadius: 28 }}
                data-testid="voice-dock"
                data-phase={voice.phase}
                data-open={open}
                className={`voice-island pointer-events-auto overflow-hidden ${open ? "w-[min(25rem,calc(100vw-1.5rem))]" : invite ? "w-fit max-w-[min(23rem,calc(100vw-1.5rem))]" : "w-[min(24rem,calc(100vw-1.5rem))]"}`}
              >
                {invite ? (
                  <motion.button
                    layout="position"
                    type="button"
                    data-testid="voice-island-start"
                    onClick={() => void voice.start()}
                    className="voice-press flex min-h-[52px] cursor-pointer items-center gap-3 py-2 pl-2 pr-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cyan-300"
                    style={{ borderRadius: 28 }}
                  >
                    <JiniFace state="idle" levels={voice.levels} mouth={voice.mouth} />
                    <span className="min-w-0">
                      <span className="block text-[13px] font-semibold leading-4 text-white">Talk to {voice.personaName}</span>
                      <span className="block text-[11px] leading-4 text-[color:var(--v-dim)]">AI agent · talk in any language</span>
                    </span>
                    <span className="ml-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-black">
                      <Mic className="h-4 w-4" aria-hidden="true" />
                    </span>
                  </motion.button>
                ) : (
                  <motion.div layout="position" className={`flex min-h-[52px] items-center gap-3 ${open ? "px-3.5 pb-1 pt-3" : "py-2 pl-2 pr-3"}`}>
                    <JiniFace state={voice.phase} levels={voice.levels} mouth={voice.mouth} />
                    <button
                      type="button"
                      data-testid="voice-dock-toggle"
                      onClick={() => setOpenFor(open ? null : voice.startedAt)}
                      aria-expanded={open}
                      aria-label={open ? "Hide the conversation" : "Show the conversation"}
                      className="min-w-0 flex-1 cursor-pointer rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
                    >
                      <span className="flex items-center gap-1.5 text-[11px] font-semibold leading-4 text-[color:var(--v-dim)]">
                        <span className="shrink-0" data-testid="voice-dock-status" data-phase={voice.phase}>
                          {voice.personaName} · {stateLabel(voice.phase)}
                        </span>
                        {lastActivity && !ended && (
                          <span className="inline-flex min-w-0 items-center gap-1 font-medium" data-testid="voice-dock-activity">
                            <Compass className="h-3 w-3 shrink-0 text-cyan-300" aria-hidden="true" />
                            <span className="truncate">{lastActivity.text}</span>
                          </span>
                        )}
                        <ChevronDown className={`ml-auto h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${open ? "rotate-180" : ""}`} aria-hidden="true" />
                      </span>
                      {open ? (
                        <span className="block truncate text-[13px] font-medium leading-5 text-white" data-testid="voice-dock-line">
                          {line}
                        </span>
                      ) : (
                        // Two lines, held to the bottom: as a reply grows, its newest words stay in view.
                        <span className="flex max-h-10 flex-col justify-end overflow-hidden" data-testid="voice-dock-line">
                          <span className={`block text-[13px] font-medium leading-5 ${fromVisitor ? "text-[color:var(--v-dim)]" : "text-white"}`}>
                            {fromVisitor && <span className="sr-only">You: </span>}
                            {caption}
                          </span>
                        </span>
                      )}
                    </button>

                    {live && <LevelBars levels={voice.levels} source="voice" state={voice.phase} className="shrink-0" />}
                    {ended && (
                      <span className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void voice.start({ textOnly: voice.textOnly && !voice.micError })}
                          aria-label="Start a new call"
                          className="voice-press inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-white text-black hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
                        >
                          <RotateCcw className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          data-testid="voice-dock-close"
                          onClick={voice.dismiss}
                          aria-label="Close the assistant"
                          className="voice-press inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-white/10 hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </span>
                    )}
                  </motion.div>
                )}

                <AnimatePresence initial={false}>
                  {open && (
                    <motion.div key="panel" layout="position" initial={{ opacity: 0, filter: "blur(6px)" }} animate={{ opacity: 1, filter: "blur(0px)" }} exit={{ opacity: 0, transition: { duration: 0.1 } }} transition={{ duration: 0.24, delay: 0.08 }} className="px-4 pb-4">
                      {hint && <p className="text-[13px] leading-5 text-amber-200">{hint}</p>}
                      {voice.error && (
                        <p className="text-[13px] leading-5 text-rose-300" role="alert">
                          {voice.error}
                        </p>
                      )}
                      <Transcript turns={voice.turns} personaName={voice.personaName} className="max-h-56 min-h-20" />
                      <div className="mt-3">
                        <ActivityList activity={voice.activity} />
                      </div>
                      {live && (
                        <div className="mt-3 space-y-3">
                          <Composer onSend={voice.sendText} disabled={voice.phase === "connecting"} placeholder={voice.textOnly ? "Type your question" : "Or type a message"} />
                          <div className="flex items-center justify-between gap-3">
                            {!voice.textOnly ? (
                              <button
                                type="button"
                                onClick={voice.toggleMute}
                                aria-pressed={voice.muted}
                                className="voice-press inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full bg-white/10 px-4 text-[13px] font-medium text-white hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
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
                              data-testid="voice-dock-stop"
                              onClick={voice.stop}
                              className="voice-press inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full bg-[#ff453a] px-4 text-[13px] font-semibold text-white hover:bg-[#ff5d54] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
                            >
                              <PhoneOff className="h-4 w-4" aria-hidden="true" />
                              End
                            </button>
                          </div>
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
