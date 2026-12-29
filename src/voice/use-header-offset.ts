import { useEffect, useState } from "react";

const GAP = 10;

/** The solution tabs of an industry page's phone layout (PhoneSolutions.tsx), which stay at the top while their section scrolls by. */
const STICKY_TABS = '.ind-tabs [role="tablist"]';

/**
 * Where the island sits, in pixels from the top of the window: just under the site header
 * while the header is showing, and at the very top once the header slides away on scroll.
 * On a phone, while an industry page's solution tabs are held at the top, it sits under them:
 * until 24 Dec 2026 it lay on top of the tabs and hid two of the three.
 */
export function useHeaderOffset(pathname: string): number {
  const [offset, setOffset] = useState(GAP);

  useEffect(() => {
    let frame = 0;
    let again = 0;
    let last = -1;
    const read = (settling = false): void => {
      const header = document.querySelector<HTMLElement>("header.fixed");
      const hidden = !header || header.className.includes("-translate-y-full");
      const underHeader = hidden ? 0 : header.offsetHeight;
      const tabs = document.querySelector<HTMLElement>(STICKY_TABS);
      const box = tabs?.getClientRects().length ? tabs.getBoundingClientRect() : null;
      // Held at the top = its upper edge is where the header ends (or at the very top), and it is still on screen.
      const held = box !== null && box.top <= underHeader + 2 && box.bottom > underHeader;
      const next = (held ? Math.round(box.bottom) : underHeader) + GAP;
      setOffset(next);
      // The tabs glide to their place and fold to a lower height over 200 ms, without a scroll to
      // report it: look once more after that, and again only while the place is still changing.
      // Also when they are near the top but not held yet: after a jump straight into the solutions
      // the header leaves first and the tabs follow it up, and until 25 Dec 2026 the island then
      // stayed where the tabs came to rest.
      const near = box !== null && box.bottom > 0 && box.top < underHeader + 160;
      window.clearTimeout(again);
      if (near && (!settling || next !== last)) again = window.setTimeout(() => read(true), 260);
      last = next;
    };
    const schedule = (): void => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => read());
    };
    schedule();
    // The header hides by changing its class a moment after the scroll, so watch that too.
    const header = document.querySelector<HTMLElement>("header.fixed");
    const observer = typeof MutationObserver === "undefined" || !header ? null : new MutationObserver(schedule);
    if (header) observer?.observe(header, { attributes: true, attributeFilter: ["class"] });
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(again);
      observer?.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [pathname]);

  return offset;
}
