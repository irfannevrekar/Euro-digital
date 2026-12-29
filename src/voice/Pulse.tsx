import { useRef, type CSSProperties } from "react";
import { stateLabel } from "./labels";
import type { AgentState } from "./realtime/client";
import { useAudioLevel } from "./use-audio-level";

interface PulseProps {
  state: AgentState;
  /** Live audio levels, read once per animation frame. */
  levels(): { mic: number; out: number };
  size?: number;
}

/**
 * The three blocks of the cross: the upright and one arm on each side. They never overlap,
 * so the browser has no intersecting faces to sort, and the faces where an arm meets the
 * upright are left out.
 */
const BLOCKS: { part: string; faces: string[] }[] = [
  { part: "core", faces: ["f", "b", "l", "r", "t", "u"] },
  { part: "arm-l", faces: ["f", "b", "l", "t", "u"] },
  { part: "arm-r", faces: ["f", "b", "r", "t", "u"] },
];

/**
 * The centrepiece of the live demo on the healthcare page: a cross in real 3D (CSS
 * transforms, no images, no library) floating over a ring of light, swaying slowly.
 *
 * Before a call it is a drawing: the three blocks in outline, the arms pulled away from the
 * upright. Starting a call brings them together and turns the outline to glass. From then on
 * it is the voice meter: the glass fills with light and the cross swells a little with the
 * real audio level, cool while it listens to the visitor, green while the assistant speaks,
 * and the two orbits race while it thinks.
 *
 * The cross is mint, never red: a red cross on white is a protected emblem.
 *
 * Same contract as the tower and the orb (data-state, data-testid, --level every frame).
 */
export function Pulse({ state, levels, size = 148 }: PulseProps) {
  const ref = useRef<HTMLDivElement>(null);
  useAudioLevel(ref, levels, "voice", state);
  const mode = state === "idle" || state === "ended" ? "plan" : "built";

  return (
    <div ref={ref} className="voice-pulse" data-state={state} data-mode={mode} data-testid="voice-orb" role="img" aria-label={`Voice assistant: ${stateLabel(state)}`} style={{ "--t": `${size}px` } as CSSProperties}>
      <span className="voice-pulse-halo" />
      <span className="voice-pulse-tilt">
        <span className="voice-pulse-plot">
          <span className="voice-pulse-ring" />
        </span>
        <span className="voice-pulse-lift">
          <span className="voice-pulse-sway">
            <span className="voice-pulse-beat">
              {BLOCKS.map((block) => (
                <span key={block.part} className={`voice-cross-block voice-cross-${block.part}`}>
                  {block.faces.map((face) => (
                    <span key={face} className={`voice-cf voice-cf-${face}`} />
                  ))}
                </span>
              ))}
            </span>
            <span className="voice-pulse-orbit voice-pulse-orbit-a" />
            <span className="voice-pulse-orbit voice-pulse-orbit-b" />
          </span>
        </span>
      </span>
    </div>
  );
}

/** One heartbeat, 200 units wide, drawn with relative commands so it can be repeated. */
const BEAT = "h58 q6 -9 12 0 h14 l5 7 l8 -46 l9 62 l6 -23 h22 q10 -16 20 0 h46";

/**
 * The backdrop of the healthcare scene: a heart-monitor trace running across it. Its height
 * follows the voice (the card writes --level), so it lies almost flat before a call.
 */
export function PulseTrace() {
  return (
    <span className="voice-trace" aria-hidden="true">
      <svg viewBox="0 0 800 100" preserveAspectRatio="none" focusable="false">
        <path d={`M0 50 ${BEAT} ${BEAT} ${BEAT} ${BEAT}`} />
      </svg>
    </span>
  );
}
