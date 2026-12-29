import { useRef, type CSSProperties } from "react";
import { stateLabel } from "./labels";
import type { AgentState } from "./realtime/client";
import { useAudioLevel } from "./use-audio-level";

interface RouteProps {
  state: AgentState;
  /** Live audio levels, read once per animation frame. */
  levels(): { mic: number; out: number };
  size?: number;
}

/** The road across the map, from the depot (near, left) to the destination (far, right). */
const ROAD = "M12 64 C30 64 34 40 52 40 S74 20 96 18";
/** Five stops on it, the first at the depot. */
const STOPS = [
  [12, 64],
  [32, 52],
  [52, 40],
  [72.5, 29.75],
  [96, 18],
] as const;
const PIN = "M20 54 C20 54 4 34 4 20 A16 16 0 1 1 36 20 C36 34 20 54 20 54 Z";

/**
 * The centrepiece of the live demo on the logistics page: a map in real 3D (CSS transforms on
 * a drawn road, no images, no library), seen from above and turning a little, with a pin
 * standing on the destination.
 *
 * Before a call it is a drawing: the map and the road in outline, the pin hanging over it.
 * Starting a call sets the pin down and sends a light along the road. From then on it is the
 * voice meter: the stops light one after another from the depot with the real audio level,
 * blue while it listens to the visitor, gold while the assistant speaks; while it thinks the
 * light on the road runs faster.
 *
 * Same contract as the other centrepieces and the orb (data-state, data-testid, --level every
 * frame).
 */
export function Route({ state, levels, size = 148 }: RouteProps) {
  const ref = useRef<HTMLDivElement>(null);
  useAudioLevel(ref, levels, "voice", state);
  const mode = state === "idle" || state === "ended" ? "plan" : "built";

  return (
    <div ref={ref} className="voice-route" data-state={state} data-mode={mode} data-testid="voice-orb" role="img" aria-label={`Voice assistant: ${stateLabel(state)}`} style={{ "--t": `${size}px` } as CSSProperties}>
      <span className="voice-route-halo" />
      <span className="voice-route-tilt">
        <span className="voice-route-plot">
          <span className="voice-route-ring" />
        </span>
        <span className="voice-route-sway">
          <svg className="voice-route-map" viewBox="0 0 110 80" focusable="false" aria-hidden="true">
            <rect className="voice-route-sheet" x="0.5" y="0.5" width="109" height="79" rx="5" />
            <path className="voice-route-grid" d="M22 1V79M44 1V79M66 1V79M88 1V79M1 20H109M1 40H109M1 60H109" />
            <path className="voice-route-road" d={ROAD} />
            <path className="voice-route-light" d={ROAD} pathLength={100} />
            {STOPS.map(([x, y], index) => (
              <circle key={index} className="voice-route-stop" cx={x} cy={y} r={index === 0 ? 4 : 3} style={{ "--n": index } as CSSProperties} />
            ))}
          </svg>
          <span className="voice-route-pin">
            <span className="voice-route-bob">
              {[0, 1].map((blade) => (
                <svg key={blade} viewBox="0 0 40 56" focusable="false" aria-hidden="true">
                  <path className="voice-route-drop" d={PIN} />
                  <circle className="voice-route-eye" cx="20" cy="20" r="6.5" />
                </svg>
              ))}
            </span>
          </span>
        </span>
      </span>
    </div>
  );
}

/** The backdrop of the logistics scene: three lanes of traffic, as dashes moving one way. */
export function RouteLanes() {
  return (
    <span className="voice-lanes" aria-hidden="true">
      <span />
    </span>
  );
}
