import { createContext, useContext } from "react";
import type { MouthShape } from "./character/mouth";
import type { ToolOutcome } from "./navigation";
import type { MicError } from "./realtime/audio-in";
import type { AgentState, EndReason } from "./realtime/client";

/** What the voice widgets read and call. The engine behind it is in VoiceProvider.tsx. */

export interface Turn {
  id: string;
  role: "user" | "assistant";
  text: string;
  final: boolean;
}

export interface Activity {
  id: number;
  icon: NonNullable<ToolOutcome["activity"]>["icon"] | "eye";
  text: string;
}

export interface VoiceState {
  phase: AgentState;
  turns: Turn[];
  activity: Activity[];
  error: string | null;
  micError: MicError | null;
  /** off: not in use. asking: waiting for the browser's permission. on: capturing. quiet: capturing, but no sound has arrived at all. */
  micStatus: "off" | "asking" | "on" | "quiet";
  /** The microphone's name as the browser reports it. */
  micLabel: string;
  endReason: EndReason | null;
  textOnly: boolean;
  muted: boolean;
  startedAt: number | null;
}

export interface VoiceContextValue extends VoiceState {
  personaName: string;
  voiceId: string;
  /** The voices of the engine that answers calls in this tab. */
  voiceChoices: readonly { id: string; label: string; gender: "female" | "male" }[];
  /** True from the moment a call starts until the visitor closes the summary. */
  active: boolean;
  start(options?: { textOnly?: boolean; firstMessage?: string }): Promise<void>;
  stop(): void;
  dismiss(): void;
  sendText(text: string): void;
  toggleMute(): void;
  setVoice(voiceId: string): void;
  levels(): { mic: number; out: number };
  /** The shape of a mouth saying what the visitor hears at this moment, for the character. */
  mouth(): MouthShape;
  /** How far the voice is into the reply with this turn id, 0 to 1; null when that is not known. */
  spokenShare(turnId: string): number | null;
  /** The live demo card tells the dock whether it is on screen, so only one of them shows. */
  setCardVisible(visible: boolean | null): void;
  /** true/false while the live demo card is on this page; null on pages without it. */
  cardVisible: boolean | null;
}

export const VoiceContext = createContext<VoiceContextValue | null>(null);

export function useVoice(): VoiceContextValue {
  const value = useContext(VoiceContext);
  if (!value) throw new Error("useVoice must be used inside <VoiceProvider>");
  return value;
}
