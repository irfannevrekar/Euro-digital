import { useRef, type CSSProperties } from "react";
import { stateLabel } from "./labels";
import type { AgentState } from "./realtime/client";
import { useAudioLevel } from "./use-audio-level";

interface SolarProps {
  state: AgentState;
  /** Live audio levels, read once per animation frame. */
  levels(): { mic: number; out: number };
  size?: number;
}

/** Twelve cells: three rows of four, the top row first. */
const CELLS = Array.from({ length: 12 }, (_, index) => ({ row: Math.floor(index / 4), column: index % 4 }));
const LEGS = [-0.34, 0.34];

/**
 * The centrepiece of the live demo on the solar page: a solar panel in real 3D (CSS
 * transforms, no images, no library) under a sun, turning slowly.
 *
 * Before a call it is a drawing: the panel lies on the ground in outline and the sun is a
 * dashed circle. Starting a call raises the panel on its stand to face the sun. From then on
 * it is the voice meter: the cells light row by row from the bottom and the sun glows with the
 * real audio level, blue while it listens to the visitor, gold while the assistant speaks;
 * while it thinks a light sweeps across the cells.
 *
 * Same contract as the other centrepieces and the orb (data-state, data-testid, --level every
 * frame).
 */
export function Solar({ state, levels, size = 148 }: SolarProps) {
  const ref = useRef<HTMLDivElement>(null);
  useAudioLevel(ref, levels, "voice", state);
  const mode = state === "idle" || state === "ended" ? "plan" : "built";

  return (
    <div ref={ref} className="voice-solar" data-state={state} data-mode={mode} data-testid="voice-orb" role="img" aria-label={`Voice assistant: ${stateLabel(state)}`} style={{ "--t": `${size}px` } as CSSProperties}>
      <span className="voice-solar-halo" />
      <span className="voice-solar-sun" />
      <span className="voice-solar-tilt">
        <span className="voice-solar-sway">
          <span className="voice-solar-plot">
            <span className="voice-solar-ring" />
          </span>
          {LEGS.map((leg) => (
            <span key={leg} className="voice-solar-leg" style={{ "--x": leg } as CSSProperties} />
          ))}
          <span className="voice-solar-board">
            {CELLS.map((cell) => (
              <span key={`${cell.row}-${cell.column}`} className="voice-solar-cell" style={{ "--r": cell.row, "--c": cell.column } as CSSProperties} />
            ))}
          </span>
        </span>
      </span>
    </div>
  );
}

/** The backdrop of the solar scene: rays fanning out from where the sun stands. */
export function SolarRays() {
  return <span className="voice-rays" aria-hidden="true" />;
}
