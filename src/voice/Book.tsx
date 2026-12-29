import { useRef, type CSSProperties } from "react";
import { stateLabel } from "./labels";
import type { AgentState } from "./realtime/client";
import { useAudioLevel } from "./use-audio-level";

interface BookProps {
  state: AgentState;
  /** Live audio levels, read once per animation frame. */
  levels(): { mic: number; out: number };
  size?: number;
}

/**
 * The leaves between the covers. `open`: the angle of the leaf in the open book, in degrees
 * (0 lies flat to the right, 180 flat to the left). `swing`: how far the voice lifts it
 * towards upright at full level.
 */
const LEAVES = [
  { open: 9, swing: 14 },
  { open: 24, swing: 26 },
  { open: 43, swing: 30 },
  { open: 137, swing: -30 },
  { open: 156, swing: -26 },
  { open: 171, swing: -14 },
];

/**
 * The centrepiece of the live demo on the education page: a book in real 3D (CSS transforms,
 * no images, no library), lying on the ground and swaying slowly.
 *
 * Before a call it is a drawing of a closed book. Starting a call opens it, leaf by leaf. From
 * then on it is the voice meter: the leaves lift and light comes out of the fold with the real
 * audio level, blue while it listens to the visitor, gold while the assistant speaks; while it
 * thinks a light runs through the leaves.
 *
 * Same contract as the tower, the cross, the columns and the orb (data-state, data-testid,
 * --level every frame).
 */
export function Book({ state, levels, size = 148 }: BookProps) {
  const ref = useRef<HTMLDivElement>(null);
  useAudioLevel(ref, levels, "voice", state);
  const mode = state === "idle" || state === "ended" ? "plan" : "built";

  return (
    <div ref={ref} className="voice-book" data-state={state} data-mode={mode} data-testid="voice-orb" role="img" aria-label={`Voice assistant: ${stateLabel(state)}`} style={{ "--t": `${size}px` } as CSSProperties}>
      <span className="voice-book-halo" />
      <span className="voice-book-beam" />
      <span className="voice-book-tilt">
        <span className="voice-book-sway">
          <span className="voice-book-plot">
            <span className="voice-book-ring" />
          </span>
          <span className="voice-book-body">
            <span className="voice-book-cover voice-book-cover-back" />
            {LEAVES.map((leaf, index) => (
              <span key={leaf.open} className="voice-book-leaf" style={{ "--i": index, "--open": `${leaf.open}deg`, "--swing": `${leaf.swing}deg` } as CSSProperties} />
            ))}
            <span className="voice-book-cover voice-book-cover-front" />
          </span>
        </span>
      </span>
    </div>
  );
}

/** Letters from the scripts the visitors of this page read, and two signs. Decoration only. */
const LETTERS = ["अ", "A", "π", "ع", "क", "+", "B"];

/** The backdrop of the education scene: letters that rise out of the book and fade. */
export function BookLetters() {
  return (
    <span className="voice-letters" aria-hidden="true">
      {LETTERS.map((letter, index) => (
        <span key={letter} className="voice-letter" style={{ "--n": index, "--size": `${15 + (index % 3) * 4}px`, "--wait": `${((index * 3) % 7) * -1.2}s` } as CSSProperties}>
          {letter}
        </span>
      ))}
    </span>
  );
}
