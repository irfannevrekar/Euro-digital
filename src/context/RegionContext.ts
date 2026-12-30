import { createContext, useCallback, useContext } from "react";
import { defaultRegion, regionPath, type Region } from "../data/regions";

/** Which regional website is on screen, and the address of the page in it ("/contact" for /india/contact). */
export const RegionContext = createContext<{ region: Region; path: string }>({ region: defaultRegion, path: "/" });

export function useRegionPage() {
  return useContext(RegionContext);
}

export function useCurrentRegion() {
  return useContext(RegionContext).region;
}

/** Turns the address of a page ("/contact") into the one in the region on screen ("/india/contact"). */
export function useRegionPath() {
  const region = useCurrentRegion();
  return useCallback((path: string) => regionPath(region, path), [region]);
}
