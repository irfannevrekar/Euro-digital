import { useCallback, type ComponentType } from "react";
import { Book } from "../Book";
import { Cloche } from "../Cloche";
import type { DemoProfile } from "../config/demos";
import { Court } from "../Court";
import { Funnel } from "../Funnel";
import { Globe } from "../Globe";
import { Parcel } from "../Parcel";
import { Pulse } from "../Pulse";
import type { AgentState } from "../realtime/client";
import { Rise } from "../Rise";
import { Route } from "../Route";
import { Shield } from "../Shield";
import { Solar } from "../Solar";
import { Stack } from "../Stack";
import { Tower } from "../Tower";
import { Vault } from "../Vault";

type Piece = ComponentType<{ state: AgentState; levels(): { mic: number; out: number }; size?: number }>;

const pieces: Record<DemoProfile["scene"], Piece> = { tower: Tower, pulse: Pulse, rise: Rise, book: Book, vault: Vault, stack: Stack, shield: Shield, solar: Solar, funnel: Funnel, parcel: Parcel, court: Court, route: Route, cloche: Cloche, globe: Globe };

/** The industry's own piece (a tower on the real-estate page, a cross on the healthcare page), held by the character. It lights up with the voice. */
export function Hologram({ scene, state, levels }: { scene: DemoProfile["scene"]; state: AgentState; levels(): { mic: number; out: number } }) {
  const Piece = pieces[scene];
  // The tower keeps its windows lit, the book its pages open and the sun and the cross shining; the voice adds to that.
  const always = scene === "tower" ? 0.75 : scene === "book" || scene === "solar" || scene === "pulse" ? 0.5 : 0;
  const lit = useCallback(() => {
    const { mic, out } = levels();
    return { mic: Math.max(always, mic), out: Math.max(always, out) };
  }, [levels, always]);
  return (
    <div className="jini-hologram" data-scene={scene} aria-hidden="true">
      {/* Shown built, not as a blueprint: at this size an outline alone cannot be read. */}
      <Piece state={state === "idle" || state === "ended" ? "listening" : state} levels={lit} size={132} />
    </div>
  );
}
