import type { AgentState } from "./realtime/client";

/** Short texts shown on the voice widgets. */

const LABELS: Record<AgentState, string> = {
  idle: "Ready",
  connecting: "Connecting",
  listening: "Listening",
  thinking: "Thinking",
  speaking: "Speaking",
  working: "Showing you",
  reconnecting: "Reconnecting",
  ended: "Call ended",
};

export function stateLabel(state: AgentState): string {
  return LABELS[state];
}

export function micErrorText(error: "denied" | "unavailable" | "unsupported"): string {
  if (error === "denied") return "Microphone access is blocked, so you can type instead. To talk, allow the microphone for this site and start again.";
  if (error === "unsupported") return "This browser cannot use the microphone here, so you can type instead.";
  return "No microphone was found, so you can type instead.";
}

export function endText(reason: string | null): string {
  if (reason === "time_limit") return "The time for this call is over. Please connect again after some time.";
  if (reason === "idle") return "The call ended because it went quiet.";
  if (reason === "connection_lost") return "The connection was lost.";
  if (reason === "error") return "The call could not continue.";
  return "Call ended.";
}

/** What to tell the visitor about the microphone, or null when there is nothing to say. */
export function micHint(status: "off" | "asking" | "on" | "quiet", label: string, muted: boolean): string | null {
  if (status === "asking") return "Allow the microphone in your browser to talk.";
  if (status === "quiet" && !muted) {
    return `No sound is coming from your microphone${label ? ` (${label})` : ""}. Check that it is not muted and is the right input in your system settings, or type below.`;
  }
  return null;
}
