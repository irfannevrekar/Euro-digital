import { useSyncExternalStore } from "react";

/** The same width as Tailwind's `md`, so the script and the styles always switch together. */
const phone = "(width < 48rem)";

function subscribe(onChange: () => void) {
  const media = window.matchMedia(phone);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

/** Undefined in the prerendered page: both layouts are in the HTML then, and the styles show the right one. */
export function usePhoneLayout() {
  return useSyncExternalStore<boolean | undefined>(subscribe, () => window.matchMedia(phone).matches, () => undefined);
}
