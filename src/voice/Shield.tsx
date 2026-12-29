import { useId, useRef, type CSSProperties } from "react";
import { stateLabel } from "./labels";
import type { AgentState } from "./realtime/client";
import { useAudioLevel } from "./use-audio-level";

interface ShieldProps {
  state: AgentState;
  /** Live audio levels, read once per animation frame. */
  levels(): { mic: number; out: number };
  size?: number;
}

/** The shield is a stack of thin plates: that gives it its thickness when it turns. */
const PLATES = [0, 1, 2, 3, 4, 5, 6];
const OUTLINE = "M50 3 L93 17 V58 C93 87 73 107 50 117 C27 107 7 87 7 58 V17 Z";
const INSET = "M50 20 L79 29.5 V58 C79 77 65.5 90.5 50 98 C34.5 90.5 21 77 21 58 V29.5 Z";

/**
 * The centrepiece of the live demo on the insurance page: a shield in real 3D (CSS transforms
 * on drawn plates, no images, no library), floating over the ground and turning from side to
 * side.
 *
 * Before a call it is a drawing: the plates stand apart, in outline. Starting a call closes
 * them into one solid shield. From then on it is the voice meter: its heart fills with light
 * and the whole shield swells with the real audio level, blue while it listens to the visitor,
 * gold while the assistant speaks; while it thinks a light runs round its rim.
 *
 * Same contract as the other centrepieces and the orb (data-state, data-testid, --level every
 * frame).
 */
export function Shield({ state, levels, size = 148 }: ShieldProps) {
  const ref = useRef<HTMLDivElement>(null);
  const glass = useId();
  useAudioLevel(ref, levels, "voice", state);
  const mode = state === "idle" || state === "ended" ? "plan" : "built";

  return (
    <div ref={ref} className="voice-shield" data-state={state} data-mode={mode} data-testid="voice-orb" role="img" aria-label={`Voice assistant: ${stateLabel(state)}`} style={{ "--t": `${size}px` } as CSSProperties}>
      <span className="voice-shield-halo" />
      <span className="voice-shield-tilt">
        <span className="voice-shield-plot">
          <span className="voice-shield-ring" />
        </span>
        <span className="voice-shield-lift">
          <span className="voice-shield-sway">
            <span className="voice-shield-beat">
              {PLATES.map((plate) => (
                <svg key={plate} className="voice-shield-plate" viewBox="0 0 100 120" style={{ "--i": plate } as CSSProperties} focusable="false" aria-hidden="true">
                  <path d={OUTLINE} />
                </svg>
              ))}
              <svg className="voice-shield-face" viewBox="0 0 100 120" focusable="false" aria-hidden="true">
                <defs>
                  <linearGradient id={glass} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="var(--glass-a)" />
                    <stop offset="1" stopColor="var(--glass-b)" />
                  </linearGradient>
                </defs>
                <path className="voice-shield-body" d={OUTLINE} fill={`url(#${glass})`} />
                <path className="voice-shield-heart" d={INSET} />
                <path className="voice-shield-tick" d="M35 59 L46 70 L66 46" />
                <path className="voice-shield-rim" d={OUTLINE} pathLength={100} />
              </svg>
            </span>
          </span>
        </span>
      </span>
    </div>
  );
}

/** The backdrop of the insurance scene: the arcs of a dome over the shield, and a light that travels along the outer one. */
export function ShieldDome() {
  return (
    <span className="voice-dome" aria-hidden="true">
      <svg viewBox="0 0 400 130" preserveAspectRatio="none" focusable="false">
        <path d="M24 130 A176 122 0 0 1 376 130" />
        <path d="M74 130 A126 88 0 0 1 326 130" />
        <path d="M124 130 A76 54 0 0 1 276 130" />
        <path className="voice-dome-light" pathLength={100} d="M24 130 A176 122 0 0 1 376 130" />
      </svg>
    </span>
  );
}
