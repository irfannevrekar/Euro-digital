import { useRef, type CSSProperties } from "react";
import { stateLabel } from "./labels";
import type { AgentState } from "./realtime/client";
import { useAudioLevel } from "./use-audio-level";

interface FunnelProps {
  state: AgentState;
  /** Live audio levels, read once per animation frame. */
  levels(): { mic: number; out: number };
  size?: number;
}

/** Four hoops, the narrowest (0) on the ground. */
const HOOPS = [0, 1, 2, 3];
const DROPS = [0, 1, 2];

/**
 * The centrepiece of the live demo on the digital marketing page: a funnel in real 3D (CSS
 * transforms, no images, no library), made of four hoops that turn against each other.
 *
 * Before a call it is a drawing: the hoops lie on the ground inside each other, a target in
 * outline. Starting a call lifts them into a funnel, and leads begin to fall through it. From
 * then on it is the voice meter: the hoops light from the widest one down with the real audio
 * level, blue while it listens to the visitor, gold while the assistant speaks; while it thinks
 * they blink one after another, downwards.
 *
 * Same contract as the other centrepieces and the orb (data-state, data-testid, --level every
 * frame).
 */
export function Funnel({ state, levels, size = 148 }: FunnelProps) {
  const ref = useRef<HTMLDivElement>(null);
  useAudioLevel(ref, levels, "voice", state);
  const mode = state === "idle" || state === "ended" ? "plan" : "built";

  return (
    <div ref={ref} className="voice-funnel" data-state={state} data-mode={mode} data-testid="voice-orb" role="img" aria-label={`Voice assistant: ${stateLabel(state)}`} style={{ "--t": `${size}px` } as CSSProperties}>
      <span className="voice-funnel-halo" />
      <span className="voice-funnel-tilt">
        <span className="voice-funnel-plot">
          <span className="voice-funnel-ring" />
        </span>
        {HOOPS.map((hoop) => (
          <span key={hoop} className="voice-funnel-level" style={{ "--i": hoop } as CSSProperties}>
            <span className="voice-funnel-hoop" />
          </span>
        ))}
        {DROPS.map((drop) => (
          <span key={drop} className="voice-funnel-drop" style={{ "--n": drop } as CSSProperties} />
        ))}
      </span>
    </div>
  );
}

/** The backdrop of the digital marketing scene: an audience of dots drifting in from both sides. */
export function FunnelReach() {
  return (
    <span className="voice-reach" aria-hidden="true">
      <span />
      <span />
    </span>
  );
}
