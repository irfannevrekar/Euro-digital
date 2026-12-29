import { useRef, type CSSProperties } from "react";
import { stateLabel } from "./labels";
import type { AgentState } from "./realtime/client";
import { useAudioLevel } from "./use-audio-level";

interface VaultProps {
  state: AgentState;
  /** Live audio levels, read once per animation frame. */
  levels(): { mic: number; out: number };
  size?: number;
}

/** The door is a stack of thin discs: that gives it its thickness when it stands open. */
const SLICES = [0, 1, 2, 3, 4, 5, 6, 7];
const LAMPS = Array.from({ length: 12 }, (_, index) => index);
const BOLTS = [0, 1, 2, 3, 4, 5, 6, 7];
const SPOKES = [0, 1, 2];

/**
 * The centrepiece of the live demo on the banking page: a round vault door in real 3D (CSS
 * transforms, no images, no library), swaying slowly.
 *
 * Before a call it is a drawing of a closed vault. Starting a call turns the wheel and swings
 * the door open. From then on it is the voice meter: light comes out of the vault, the lamps
 * around the frame light up and the door gives a little with the real audio level, blue while
 * it listens to the visitor, gold while the assistant speaks; while it thinks a light runs
 * around the frame.
 *
 * Same contract as the other centrepieces and the orb (data-state, data-testid, --level every
 * frame).
 */
export function Vault({ state, levels, size = 148 }: VaultProps) {
  const ref = useRef<HTMLDivElement>(null);
  useAudioLevel(ref, levels, "voice", state);
  const mode = state === "idle" || state === "ended" ? "plan" : "built";

  return (
    <div ref={ref} className="voice-vault" data-state={state} data-mode={mode} data-testid="voice-orb" role="img" aria-label={`Voice assistant: ${stateLabel(state)}`} style={{ "--t": `${size}px` } as CSSProperties}>
      <span className="voice-vault-halo" />
      <span className="voice-vault-sway">
        <span className="voice-vault-body">
          <span className="voice-vault-inside" />
          <span className="voice-vault-frame" />
          {LAMPS.map((lamp) => (
            <span key={lamp} className="voice-vault-lamp" style={{ "--i": lamp } as CSSProperties} />
          ))}
          <span className="voice-vault-door">
            {SLICES.map((slice) => (
              <span key={slice} className="voice-vault-slice" style={{ "--i": slice } as CSSProperties} />
            ))}
            <span className="voice-vault-back">
              {BOLTS.map((bolt) => (
                <span key={bolt} className="voice-vault-bolt" style={{ "--i": bolt } as CSSProperties} />
              ))}
            </span>
            <span className="voice-vault-front">
              <span className="voice-vault-wheel">
                {SPOKES.map((spoke) => (
                  <span key={spoke} className="voice-vault-spoke" style={{ "--i": spoke } as CSSProperties} />
                ))}
              </span>
            </span>
          </span>
        </span>
      </span>
    </div>
  );
}

/** One wave of the fine line pattern, shifted a little from the one before. */
function wave(line: number): string {
  const points: string[] = [];
  for (let x = 0; x <= 400; x += 10) {
    const swell = 12 + 26 * Math.sin((x / 400) * Math.PI);
    const y = 60 + swell * Math.sin(x / 32 + line * 0.42) * Math.cos(line * 0.3);
    points.push(`${x} ${y.toFixed(1)}`);
  }
  return `M${points.join(" L")}`;
}

const WAVES = [0, 1, 2, 3, 4, 5, 6, 7].map(wave);

/** The backdrop of the banking scene: fine interlaced lines, as on a banknote, and a light that runs along one. */
export function VaultLines() {
  return (
    <span className="voice-guilloche" aria-hidden="true">
      <svg viewBox="0 0 400 120" preserveAspectRatio="none" focusable="false">
        {WAVES.map((path) => (
          <path key={path} d={path} />
        ))}
        <path className="voice-guilloche-light" pathLength={100} d={WAVES[0]} />
      </svg>
    </span>
  );
}
