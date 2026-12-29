import { useRef, type CSSProperties } from "react";
import { stateLabel } from "./labels";
import type { AgentState } from "./realtime/client";
import { useAudioLevel } from "./use-audio-level";

interface RiseProps {
  state: AgentState;
  /** Live audio levels, read once per animation frame. */
  levels(): { mic: number; out: number };
  size?: number;
}

/** Five columns, left to right. The faces: front, back, left, right, top. The foot is never seen. */
const COLUMNS = [0, 1, 2, 3, 4];
const FACES = ["f", "b", "l", "r", "t"];

/**
 * The centrepiece of the live demo on the consultancy page: five glass columns in real 3D
 * (CSS transforms, no images, no library), each taller than the one before, swaying slowly.
 *
 * Before a call they are a drawing: five low outlines, nearly the same height. Starting a call
 * raises them into a rising row. From then on they are the voice meter: they fill with light
 * and stretch with the real audio level, the middle ones the most, blue while it listens to
 * the visitor, gold while the assistant speaks; while it thinks a light climbs the row.
 *
 * Same contract as the tower, the cross and the orb (data-state, data-testid, --level every frame).
 */
export function Rise({ state, levels, size = 148 }: RiseProps) {
  const ref = useRef<HTMLDivElement>(null);
  useAudioLevel(ref, levels, "voice", state);
  const mode = state === "idle" || state === "ended" ? "plan" : "built";

  return (
    <div ref={ref} className="voice-rise" data-state={state} data-mode={mode} data-testid="voice-orb" role="img" aria-label={`Voice assistant: ${stateLabel(state)}`} style={{ "--t": `${size}px` } as CSSProperties}>
      <span className="voice-rise-halo" />
      <span className="voice-rise-tilt">
        <span className="voice-rise-sway">
          <span className="voice-rise-plot">
            <span className="voice-rise-ring" />
          </span>
          {COLUMNS.map((column) => (
            <span key={column} className="voice-rise-place" style={{ "--i": column } as CSSProperties}>
              <span className="voice-rise-column">
                {FACES.map((face) => (
                  <span key={face} className={`voice-rf voice-rf-${face}`} />
                ))}
              </span>
            </span>
          ))}
        </span>
      </span>
    </div>
  );
}

/**
 * The backdrop of the consultancy scene: a line that climbs from left to right behind the
 * columns, with a point of light travelling up it.
 */
export function RiseLine() {
  return (
    <span className="voice-climb" aria-hidden="true">
      <svg viewBox="0 0 400 120" preserveAspectRatio="none" focusable="false">
        <path className="voice-climb-line" d="M0 104 C50 100 70 84 110 86 S170 70 205 62 S265 52 300 34 S365 18 400 8" />
        <path className="voice-climb-light" pathLength={100} d="M0 104 C50 100 70 84 110 86 S170 70 205 62 S265 52 300 34 S365 18 400 8" />
      </svg>
    </span>
  );
}
