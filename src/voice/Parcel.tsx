import { useRef, type CSSProperties } from "react";
import { stateLabel } from "./labels";
import type { AgentState } from "./realtime/client";
import { useAudioLevel } from "./use-audio-level";

interface ParcelProps {
  state: AgentState;
  /** Live audio levels, read once per animation frame. */
  levels(): { mic: number; out: number };
  size?: number;
}

const SIDES = ["front", "right", "back", "left"] as const;
/** The label on each side: five bars, lit from the left. */
const BARS = [0, 1, 2, 3, 4];

/**
 * The centrepiece of the live demo on the ecommerce page: a parcel in real 3D (CSS transforms,
 * no images, no library), turning slowly on the ground.
 *
 * Before a call it is a drawing: an open box in outline, its two flaps standing up. Starting a
 * call closes the flaps and tapes them. From then on it is the voice meter: the bars of its
 * label light one after another and the tape glows with the real audio level, blue while it
 * listens to the visitor, gold while the assistant speaks; while it thinks a light runs along
 * the tape.
 *
 * Same contract as the other centrepieces and the orb (data-state, data-testid, --level every
 * frame).
 */
export function Parcel({ state, levels, size = 148 }: ParcelProps) {
  const ref = useRef<HTMLDivElement>(null);
  useAudioLevel(ref, levels, "voice", state);
  const mode = state === "idle" || state === "ended" ? "plan" : "built";

  return (
    <div ref={ref} className="voice-parcel" data-state={state} data-mode={mode} data-testid="voice-orb" role="img" aria-label={`Voice assistant: ${stateLabel(state)}`} style={{ "--t": `${size}px` } as CSSProperties}>
      <span className="voice-parcel-halo" />
      <span className="voice-parcel-tilt">
        <span className="voice-parcel-plot">
          <span className="voice-parcel-ring" />
        </span>
        <span className="voice-parcel-spin">
          <span className="voice-parcel-beat">
            {SIDES.map((side, index) => (
              <span key={side} className="voice-parcel-side" data-side={side} style={{ "--q": index } as CSSProperties}>
                {BARS.map((bar) => (
                  <span key={bar} className="voice-parcel-bar" style={{ "--b": bar } as CSSProperties} />
                ))}
              </span>
            ))}
            <span className="voice-parcel-flap" data-flap="left">
              <span />
            </span>
            <span className="voice-parcel-flap" data-flap="right">
              <span />
            </span>
            <span className="voice-parcel-tape" />
          </span>
        </span>
      </span>
    </div>
  );
}

/** The backdrop of the ecommerce scene: parcels moving along a belt, behind the box. */
export function ParcelBelt() {
  return (
    <span className="voice-belt" aria-hidden="true">
      <span />
    </span>
  );
}
