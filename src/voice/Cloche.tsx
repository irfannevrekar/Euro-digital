import { useRef, type CSSProperties } from "react";
import { stateLabel } from "./labels";
import type { AgentState } from "./realtime/client";
import { useAudioLevel } from "./use-audio-level";

interface ClocheProps {
  state: AgentState;
  /** Live audio levels, read once per animation frame. */
  levels(): { mic: number; out: number };
  size?: number;
}

/** The dome is six arches standing through each other: that makes it round from every side. */
const ARCHES = [0, 1, 2, 3, 4, 5];
const WISPS = [0, 1, 2];

/**
 * The centrepiece of the live demo on the restaurants page: a serving dome over a plate in
 * real 3D (CSS transforms, no images, no library).
 *
 * Before a call it is a drawing: the dome stands on the plate, in outline. Starting a call
 * lifts it aside, and what was under it is the voice: a light on the plate that swells with
 * the real audio level, and steam that rises with it, blue while it listens to the visitor,
 * gold while the assistant speaks; while it thinks rings run out from the light.
 *
 * Same contract as the other centrepieces and the orb (data-state, data-testid, --level every
 * frame).
 */
export function Cloche({ state, levels, size = 148 }: ClocheProps) {
  const ref = useRef<HTMLDivElement>(null);
  useAudioLevel(ref, levels, "voice", state);
  const mode = state === "idle" || state === "ended" ? "plan" : "built";

  return (
    <div ref={ref} className="voice-cloche" data-state={state} data-mode={mode} data-testid="voice-orb" role="img" aria-label={`Voice assistant: ${stateLabel(state)}`} style={{ "--t": `${size}px` } as CSSProperties}>
      <span className="voice-cloche-halo" />
      <span className="voice-cloche-tilt">
        <span className="voice-cloche-plot">
          <span className="voice-cloche-ring" />
        </span>
        <span className="voice-cloche-plate" />
        <span className="voice-cloche-dish" />
        <span className="voice-cloche-steam">
          {WISPS.map((wisp) => (
            <span key={wisp} style={{ "--n": wisp } as CSSProperties} />
          ))}
        </span>
        <span className="voice-cloche-lift">
          <span className="voice-cloche-spin">
            <span className="voice-cloche-rim" />
            {ARCHES.map((arch) => (
              <span key={arch} className="voice-cloche-arch" style={{ "--i": arch } as CSSProperties} />
            ))}
            <span className="voice-cloche-knob" />
            <span className="voice-cloche-knob" data-turned="" />
          </span>
        </span>
      </span>
    </div>
  );
}

/** The backdrop of the restaurants scene: the lights of a dining room, out of focus. */
export function ClocheLights() {
  return (
    <span className="voice-bokeh" aria-hidden="true">
      <span />
      <span />
    </span>
  );
}
