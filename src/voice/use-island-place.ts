import { spring } from "framer-motion";
import { useEffect, type RefObject } from "react";

const GAP = 10;

/** The solution tabs of an industry page's phone layout (PhoneSolutions.tsx), which stay at the top while their section scrolls by. */
const TABS = ".ind-tabs";

/** How much lower those tabs are once their icons have folded away. */
const FOLD = 28;

/** A finger never holds quite still: after a change of place, the page has to scroll this much further back to undo it. */
const SLACK = 24;

const matches = (query: string): boolean => window.matchMedia(query).matches;

/** How the island moves. On phones just like what it moves with: the tabs (useStickyTabs.ts) or the header (Header.tsx). */
function motionFor(besideTabs: boolean): string {
  if (matches("(prefers-reduced-motion: reduce)")) return "none";
  if (matches("(max-width: 767px)")) return `transform ${besideTabs ? 200 : 300}ms cubic-bezier(0.4, 0, 0.2, 1)`;
  return `transform ${spring({ keyframes: [0, 1], duration: 500, bounce: 0.22 }).toString()}`;
}

/**
 * Keeps the box around the island in its place: just under the site header while the header is showing, and at the very
 * top once the header slides away on scroll. On a phone, while an industry page's solution tabs are held at the top, it
 * sits under them, so they stay readable.
 *
 * Every change of place is one glide, and the browser plays it by itself, however busy the page is while it scrolls. For
 * that, the place is worked out from where the section begins and ends, which nothing animates. Until 2 Jan 2027 it was
 * measured from the tabs while they were gliding and folding themselves: the island shot up over them and came back each
 * time the header left, and ran after them at the end of the section.
 */
export function useIslandPlace(boxRef: RefObject<HTMLElement | null>, pathname: string): void {
  useEffect(() => {
    const box = boxRef.current;
    const header = document.querySelector<HTMLElement>("header.fixed");
    if (!box) return;
    let frame = 0;
    let place = -1;
    let besideTabs = false;

    const settle = (): void => {
      const headerHeight = header?.offsetHeight ?? 0;
      const underHeader = !header || header.classList.contains("-translate-y-full") ? 0 : headerHeight;
      const tabs = document.querySelector<HTMLElement>(TABS);
      const start = tabs?.previousElementSibling;
      const section = tabs?.parentElement;
      const wasBeside = besideTabs;
      besideTabs = false;
      if (tabs?.getClientRects().length && start && section) {
        // From just before the tabs reach the top until the last of them has left it.
        const arrived = start.getBoundingClientRect().bottom <= headerHeight + (wasBeside ? SLACK : 0);
        const gone = section.getBoundingClientRect().bottom <= FOLD + (wasBeside ? 0 : SLACK);
        besideTabs = arrived && !gone;
      }
      const next = underHeader + (besideTabs && tabs ? tabs.offsetHeight - FOLD : 0) + GAP;
      if (next === place) return;
      box.style.transition = place === -1 ? "none" : motionFor(besideTabs || wasBeside);
      box.style.transform = `translateY(${next}px)`;
      place = next;
    };
    const schedule = (): void => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(settle);
    };

    settle();
    // The header hides by changing its class. Following at once lets header, tabs and island set off together.
    const headerChanges = new MutationObserver(settle);
    if (header) headerChanges.observe(header, { attributes: true, attributeFilter: ["class"] });
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      headerChanges.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [boxRef, pathname]);
}
