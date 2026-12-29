import { useRef, type CSSProperties } from "react";
import { stateLabel } from "./labels";
import type { AgentState } from "./realtime/client";
import { useAudioLevel } from "./use-audio-level";

interface OrbProps {
  state: AgentState;
  /** Live audio levels, read once per animation frame. */
  levels(): { mic: number; out: number };
  size?: number;
  /** The soft light around the orb. Off inside the island, which has its own glow and clips its content. */
  glow?: boolean;
}

/**
 * The voice orb: a dark glass sphere with coloured light moving inside it. The light swells
 * with real audio, the visitor's microphone while listening and the assistant's voice while
 * speaking, and turns faster while the assistant is thinking.
 */
export function Orb({ state, levels, size = 96, glow = true }: OrbProps) {
  const ref = useRef<HTMLDivElement>(null);
  useAudioLevel(ref, levels, "voice", state);

  return (
    <div ref={ref} className="voice-orb" data-state={state} data-testid="voice-orb" role="img" aria-label={`Voice assistant: ${stateLabel(state)}`} style={{ "--orb-size": `${size}px` } as CSSProperties}>
      {glow && <span className="voice-orb-glow" />}
      <span className="voice-orb-sphere">
        <span className="voice-orb-blob voice-orb-blob-a" />
        <span className="voice-orb-blob voice-orb-blob-b" />
        <span className="voice-orb-blob voice-orb-blob-c" />
        <span className="voice-orb-blob voice-orb-blob-d" />
        <span className="voice-orb-shine" />
      </span>
    </div>
  );
}
