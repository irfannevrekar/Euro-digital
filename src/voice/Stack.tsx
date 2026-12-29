import { useRef, type CSSProperties } from "react";
import { stateLabel } from "./labels";
import type { AgentState } from "./realtime/client";
import { useAudioLevel } from "./use-audio-level";

interface StackProps {
  state: AgentState;
  /** Live audio levels, read once per animation frame. */
  levels(): { mic: number; out: number };
  size?: number;
}

/** Three layers, the ground one first. Each carries four tiles, like the panes of an app. */
const LAYERS = [0, 1, 2];
const TILES = [0, 1, 2, 3];
const ROWS = [0, 1, 2, 3, 4];

/**
 * The centrepiece of the live demo on the software-company page: three sheets of glass, one
 * above the other, in real 3D (CSS transforms, no images, no library), turning slowly. The
 * layers of a product: data, logic, screen.
 *
 * Before a call they are a drawing: three outlines lying close together. Starting a call lifts
 * them apart. From then on they are the voice meter: the tiles light from the top layer down
 * and the layers breathe apart with the real audio level, blue while it listens to the
 * visitor, gold while the assistant speaks; while it thinks the tiles blink upwards.
 *
 * Same contract as the other centrepieces and the orb (data-state, data-testid, --level every
 * frame).
 */
export function Stack({ state, levels, size = 148 }: StackProps) {
  const ref = useRef<HTMLDivElement>(null);
  useAudioLevel(ref, levels, "voice", state);
  const mode = state === "idle" || state === "ended" ? "plan" : "built";

  return (
    <div ref={ref} className="voice-stack" data-state={state} data-mode={mode} data-testid="voice-orb" role="img" aria-label={`Voice assistant: ${stateLabel(state)}`} style={{ "--t": `${size}px` } as CSSProperties}>
      <span className="voice-stack-halo" />
      <span className="voice-stack-tilt">
        <span className="voice-stack-sway">
          <span className="voice-stack-plot">
            <span className="voice-stack-ring" />
          </span>
          <span className="voice-stack-beam" />
          {LAYERS.map((layer) => (
            <span key={layer} className="voice-stack-layer" style={{ "--i": layer } as CSSProperties}>
              <span className="voice-stack-sheet">
                {TILES.map((tile) => (
                  <span key={tile} className="voice-stack-tile" style={{ "--k": tile } as CSSProperties} />
                ))}
              </span>
            </span>
          ))}
        </span>
      </span>
    </div>
  );
}

/** The backdrop of the software scene: lines of a log, sliding past at different speeds. */
export function StackStream() {
  return (
    <span className="voice-stream" aria-hidden="true">
      {ROWS.map((row) => (
        <span key={row} style={{ "--i": row } as CSSProperties} />
      ))}
    </span>
  );
}
