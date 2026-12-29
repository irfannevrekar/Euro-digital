import { useRef, type CSSProperties } from "react";
import { stateLabel } from "./labels";
import type { AgentState } from "./realtime/client";
import { useAudioLevel } from "./use-audio-level";

interface TowerProps {
  state: AgentState;
  /** Live audio levels, read once per animation frame. */
  levels(): { mic: number; out: number };
  size?: number;
}

const FLOORS = [0, 1, 2, 3, 4, 5, 6];
const FACES = ["n", "e", "s", "w"] as const;

/**
 * The centrepiece of the live demo on the real-estate page: a small tower in real 3D (CSS
 * transforms, no images, no library), turning slowly on its plot.
 *
 * Before a call it is a blueprint: floors drawn in outline and pulled apart, as in an
 * architect's exploded drawing. Starting a call builds it: the floors close up from the
 * ground and the outline becomes glass. From then on it is the voice meter: its windows
 * light floor by floor with the real audio level, cool while it listens to the visitor,
 * warm while the assistant speaks, and a band of light climbs it while it thinks.
 *
 * Same contract as the orb it replaces here (data-state, data-testid, --level every frame).
 */
export function Tower({ state, levels, size = 148 }: TowerProps) {
  const ref = useRef<HTMLDivElement>(null);
  useAudioLevel(ref, levels, "voice", state);
  const mode = state === "idle" || state === "ended" ? "plan" : "built";

  return (
    <div ref={ref} className="voice-tower" data-state={state} data-mode={mode} data-testid="voice-orb" role="img" aria-label={`Voice assistant: ${stateLabel(state)}`} style={{ "--t": `${size}px` } as CSSProperties}>
      <span className="voice-tower-halo" />
      <span className="voice-tower-tilt">
        <span className="voice-tower-spin">
          <span className="voice-tower-plot">
            <span className="voice-tower-ring" />
          </span>
          {FLOORS.map((floor) => (
            <span key={floor} className="voice-floor" style={{ "--i": floor } as CSSProperties}>
              {FACES.map((face) => (
                <span key={face} className={`voice-face voice-face-${face}`} />
              ))}
              <span className="voice-slab" />
            </span>
          ))}
          <span className="voice-spire" />
          <span className="voice-spire voice-spire-cross" />
        </span>
      </span>
    </div>
  );
}
