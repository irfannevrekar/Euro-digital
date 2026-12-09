import { createContext, useContext } from "react";
import type { Region } from "../data/regions";

/** The region of the current /<section>/<page>/<region> route, or null on generic pages. */
export const RegionContext = createContext<Region | null>(null);

export function useCurrentRegion() {
  return useContext(RegionContext);
}
