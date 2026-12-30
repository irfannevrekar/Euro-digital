import { useEffect, useRef } from "react";
import type { MouthShape } from "./character/mouth";
import { stateLabel } from "./labels";
import type { AgentState } from "./realtime/client";
import { useAudioLevel } from "./use-audio-level";

interface JiniFaceProps {
  state: AgentState;
  /** Live audio levels, read once per animation frame. */
  levels(): { mic: number; out: number };
  /** The mouth of what the visitor hears right now. */
  mouth(): MouthShape;
}

/**
 * EuroJini's face in the island: three pictures of the 3D character in one strip
 * (`public/eurojini/face.webp`: at rest, speaking, eyes shut), so no 3D has to run here. He
 * blinks now and then, and his mouth opens with the sound of his voice.
 */
export function JiniFace({ state, levels, mouth }: JiniFaceProps) {
  const ref = useRef<HTMLDivElement>(null);
  const speakingRef = useRef<HTMLSpanElement>(null);
  useAudioLevel(ref, levels, "voice", state);

  useEffect(() => {
    const picture = speakingRef.current;
    if (state !== "speaking" || !picture) return;
    let frame = 0;
    const tick = (): void => {
      picture.style.opacity = String(Math.min(1, Math.max(0, (mouth().open - 0.12) * 5)));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      picture.style.opacity = "0";
    };
  }, [state, mouth]);

  return (
    <div ref={ref} className="jini-face" data-state={state} data-testid="voice-orb" role="img" aria-label={`Voice assistant: ${stateLabel(state)}`}>
      <span />
      <span ref={speakingRef} className="jini-face-speaking" />
      <span className="jini-face-blink" />
    </div>
  );
}
