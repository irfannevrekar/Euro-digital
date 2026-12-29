import { AlertCircle, ArrowUp, CalendarDays, Compass, Eye, Send, Sparkles } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import type { AgentState } from "./realtime/client";
import { useAudioLevel } from "./use-audio-level";
import type { Activity, Turn } from "./voice-context";

/** Pieces shared by the live demo card and the island. All of them sit on a near-black surface. */

const activityIcons = { compass: Compass, sparkles: Sparkles, calendar: CalendarDays, alert: AlertCircle, eye: Eye, send: Send } as const;

/** What was said, as lines of text: the assistant in white, the visitor dimmer and to the right. */
export function Transcript({ turns, personaName, className = "" }: { turns: Turn[]; personaName: string; className?: string }) {
  const list = useRef<HTMLDivElement>(null);
  const last = turns[turns.length - 1];

  // Keep the newest line in view by scrolling this list only. scrollIntoView would also
  // scroll the page, pulling the visitor away from the section the assistant just showed.
  useEffect(() => {
    const node = list.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [turns.length, last?.text]);

  return (
    <div ref={list} className={`voice-captions space-y-3 pt-7 ${className}`} data-testid="voice-transcript" role="log" aria-live="polite" aria-label={`Conversation with ${personaName}`}>
      {turns.map((turn) => (
        <p
          key={turn.id}
          data-turn={turn.id}
          data-testid={turn.role === "user" ? "voice-turn-user" : "voice-turn-agent"}
          className={`voice-enter ${
            turn.role === "user" ? "ml-auto max-w-[85%] text-right text-[13px] leading-5 text-[color:var(--v-dim)]" : "max-w-[94%] text-[15px] leading-6 text-[color:var(--v-text)]"
          } ${turn.final ? "" : "opacity-80"}`}
        >
          <span className="sr-only">{turn.role === "user" ? "You: " : `${personaName}: `}</span>
          {turn.text}
        </p>
      ))}
    </div>
  );
}

export function ActivityList({ activity }: { activity: Activity[] }) {
  if (activity.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-1.5" data-testid="voice-activity" aria-label="What the assistant did on the site">
      {activity.slice(-2).map((item) => {
        const Icon = activityIcons[item.icon];
        return (
          <li key={item.id} data-testid="voice-activity-item" className="voice-enter inline-flex max-w-full items-center gap-1.5 rounded-full bg-[color:var(--v-fill)] px-2.5 py-1 text-[11px] font-medium text-[color:var(--v-dim)]">
            <Icon className="h-3 w-3 shrink-0 text-cyan-300" aria-hidden="true" />
            <span className="truncate">{item.text}</span>
          </li>
        );
      })}
    </ul>
  );
}

export function Composer({ onSend, disabled, placeholder = "Type a message" }: { onSend(text: string): void; disabled?: boolean; placeholder?: string }) {
  const [text, setText] = useState("");
  const id = useId();
  const submit = (event: FormEvent): void => {
    event.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || disabled) return;
    onSend(trimmed);
    setText("");
  };
  return (
    <form onSubmit={submit} className="flex items-center gap-2 rounded-full bg-[color:var(--v-fill)] py-1 pl-4 pr-1 ring-1 ring-inset ring-white/10 transition-shadow focus-within:ring-cyan-300/60">
      <label className="sr-only" htmlFor={id}>
        Message to the assistant
      </label>
      <input
        id={id}
        data-testid="voice-input"
        value={text}
        onChange={(event) => setText(event.target.value)}
        disabled={disabled}
        placeholder={placeholder}
        autoComplete="off"
        enterKeyHint="send"
        maxLength={400}
        className="min-w-0 flex-1 bg-transparent py-2 text-base text-white outline-none placeholder:text-[color:var(--v-faint)] disabled:opacity-60 sm:text-sm"
      />
      <button
        type="submit"
        data-testid="voice-send"
        disabled={disabled || !text.trim()}
        aria-label="Send message"
        className="voice-press inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white text-black hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 disabled:cursor-not-allowed disabled:bg-white/15 disabled:text-white/40"
      >
        <ArrowUp className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
      </button>
    </form>
  );
}

/** Five small bars that move with the sound: the microphone ("mic") or whoever is talking ("voice"). */
export function LevelBars({ levels, source, state, className = "" }: { levels(): { mic: number; out: number }; source: "mic" | "voice"; state: AgentState; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useAudioLevel(ref, levels, source, state);
  return (
    <span ref={ref} className={`voice-bars ${className}`} data-tone={source === "voice" && state === "speaking" ? "voice" : "mic"} aria-hidden="true">
      <span />
      <span />
      <span />
      <span />
      <span />
    </span>
  );
}
