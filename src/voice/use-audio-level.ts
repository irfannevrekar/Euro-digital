import { useEffect, type RefObject } from "react";
import type { AgentState } from "./realtime/client";

/**
 * Writes the live audio level (0 to 1) into the `--level` CSS variable of an element, once
 * per animation frame, so styles can follow the voice without React re-rendering.
 * "voice" follows whoever is talking: the assistant while it speaks, the visitor while it listens.
 */
export function useAudioLevel(ref: RefObject<HTMLElement | null>, levels: () => { mic: number; out: number }, source: "voice" | "mic", state: AgentState): void {
  useEffect(() => {
    let frame = 0;
    let smoothed = 0;
    const tick = (): void => {
      const { mic, out } = levels();
      const target = source === "mic" ? mic : state === "speaking" ? out : state === "listening" ? mic : 0;
      smoothed += (target - smoothed) * (target > smoothed ? 0.45 : 0.12);
      ref.current?.style.setProperty("--level", smoothed.toFixed(3));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [ref, levels, source, state]);
}
