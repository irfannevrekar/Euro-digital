import { useRef, type CSSProperties } from "react";
import { stateLabel } from "./labels";
import type { AgentState } from "./realtime/client";
import { useAudioLevel } from "./use-audio-level";

interface GlobeProps {
  state: AgentState;
  /** Live audio levels, read once per animation frame. */
  levels(): { mic: number; out: number };
  size?: number;
}

/** Six meridians, 30 degrees apart, and five parallels from 60 south (0) to 60 north. */
const MERIDIANS = [0, 1, 2, 3, 4, 5];
const PARALLELS = [0, 1, 2, 3, 4];

/**
 * The centrepiece of the live demo on the travel agencies page: a globe in real 3D (CSS
 * transforms, no images, no library), turning on a tilted axis, with a plane circling it.
 *
 * Before a call it is a drawing: a flat circle with its parallels, in outline. Starting a call
 * opens it into a globe and sends the plane round. From then on it is the voice meter: the
 * parallels light from the south up with the real audio level, blue while it listens to the
 * visitor, gold while the assistant speaks; while it thinks they blink one after another,
 * upwards.
 *
 * Same contract as the other centrepieces and the orb (data-state, data-testid, --level every
 * frame).
 */
export function Globe({ state, levels, size = 148 }: GlobeProps) {
  const ref = useRef<HTMLDivElement>(null);
  useAudioLevel(ref, levels, "voice", state);
  const mode = state === "idle" || state === "ended" ? "plan" : "built";

  return (
    <div ref={ref} className="voice-globe" data-state={state} data-mode={mode} data-testid="voice-orb" role="img" aria-label={`Voice assistant: ${stateLabel(state)}`} style={{ "--t": `${size}px` } as CSSProperties}>
      <span className="voice-globe-halo" />
      <span className="voice-globe-tilt">
        <span className="voice-globe-plot">
          <span className="voice-globe-ring" />
        </span>
        <span className="voice-globe-lift">
          <span className="voice-globe-axis">
            <span className="voice-globe-spin">
              {MERIDIANS.map((meridian) => (
                <span key={meridian} className="voice-globe-meridian" style={{ "--i": meridian } as CSSProperties} />
              ))}
              {PARALLELS.map((parallel) => (
                <span key={parallel} className="voice-globe-parallel" style={{ "--j": parallel } as CSSProperties} />
              ))}
            </span>
          </span>
          <span className="voice-globe-orbit">
            <span className="voice-globe-round">
              <span className="voice-globe-plane" />
            </span>
          </span>
        </span>
      </span>
    </div>
  );
}

/** The backdrop of the travel agencies scene: two flight paths across the sky, and a light on each. */
export function GlobeFlights() {
  return (
    <span className="voice-flight" aria-hidden="true">
      <svg viewBox="0 0 400 130" preserveAspectRatio="none" focusable="false">
        <path d="M-10 118 Q200 -46 410 96" />
        <path d="M-10 52 Q200 150 410 22" />
        <path className="voice-flight-light" pathLength={100} d="M-10 118 Q200 -46 410 96" />
        <path className="voice-flight-light" pathLength={100} d="M-10 52 Q200 150 410 22" />
      </svg>
    </span>
  );
}
