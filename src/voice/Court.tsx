import { useRef, type CSSProperties } from "react";
import { stateLabel } from "./labels";
import type { AgentState } from "./realtime/client";
import { useAudioLevel } from "./use-audio-level";

interface CourtProps {
  state: AgentState;
  /** Live audio levels, read once per animation frame. */
  levels(): { mic: number; out: number };
  size?: number;
}

/** Four columns: where each stands (as a share of the size) and how far it is from the middle. */
const COLUMNS = [
  { x: -0.3, far: 1 },
  { x: -0.1, far: 0 },
  { x: 0.1, far: 0 },
  { x: 0.3, far: 1 },
];
const FACES = ["front", "back", "left", "right", "top"] as const;

/** A block of stone: five faces (the underside is never seen). */
function Slab({ name }: { name: string }) {
  return (
    <span className="voice-court-slab" data-slab={name}>
      {FACES.map((face) => (
        <span key={face} data-face={face} />
      ))}
    </span>
  );
}

/**
 * The centrepiece of the live demo on the law firms page: the front of a courthouse in real 3D
 * (CSS transforms, no images, no library), turning from side to side.
 *
 * Before a call it is a drawing: the steps in outline, the roof resting on them. Starting a
 * call raises the four columns and the roof with them. From then on it is the voice meter:
 * light rises in the columns, the middle two first, with the real audio level, blue while it
 * listens to the visitor, gold while the assistant speaks; while it thinks the columns light
 * one after another.
 *
 * Same contract as the other centrepieces and the orb (data-state, data-testid, --level every
 * frame).
 */
export function Court({ state, levels, size = 148 }: CourtProps) {
  const ref = useRef<HTMLDivElement>(null);
  useAudioLevel(ref, levels, "voice", state);
  const mode = state === "idle" || state === "ended" ? "plan" : "built";

  return (
    <div ref={ref} className="voice-court" data-state={state} data-mode={mode} data-testid="voice-orb" role="img" aria-label={`Voice assistant: ${stateLabel(state)}`} style={{ "--t": `${size}px` } as CSSProperties}>
      <span className="voice-court-halo" />
      <span className="voice-court-tilt">
        <span className="voice-court-plot">
          <span className="voice-court-ring" />
        </span>
        <span className="voice-court-sway">
          <Slab name="step" />
          <Slab name="floor" />
          <span className="voice-court-wall" />
          {COLUMNS.map((column, index) => (
            <span key={column.x} className="voice-court-column" style={{ "--x": column.x, "--k": column.far, "--c": index } as CSSProperties}>
              <span />
              <span />
            </span>
          ))}
          <span className="voice-court-roof">
            <Slab name="beam" />
            <svg className="voice-court-gable" data-side="back" viewBox="0 0 100 23" focusable="false" aria-hidden="true">
              <path d="M0 23 L50 1 L100 23 Z" />
            </svg>
            <span className="voice-court-pitch" data-side="left">
              <span />
            </span>
            <span className="voice-court-pitch" data-side="right">
              <span />
            </span>
            <svg className="voice-court-gable" data-side="front" viewBox="0 0 100 23" focusable="false" aria-hidden="true">
              <path d="M0 23 L50 1 L100 23 Z" />
              <circle className="voice-court-seal" cx="50" cy="15" r="4.5" />
            </svg>
          </span>
        </span>
      </span>
    </div>
  );
}

/** The backdrop of the law firms scene: a colonnade fading into the distance on both sides. */
export function CourtColonnade() {
  return <span className="voice-colonnade" aria-hidden="true" />;
}
