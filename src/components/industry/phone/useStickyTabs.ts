import { useEffect } from "react";
import type { RefObject } from "react";
import { prefersStillness } from "./sliding";

/**
 * For the box around the solution tabs, which stays in view while its section scrolls by. Two things keep that smooth:
 *
 * - The box keeps its height while the icons in it fold away. Otherwise rounding moves everything below by a hair, and the
 *   whole page is drawn again on every frame.
 * - It stays just below the site header, which hides while scrolling down and returns while scrolling up. The box takes its
 *   new place at once and only glides there on the screen, so the page is laid out once instead of on every frame.
 */
export function useStickyTabs(boxRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const box = boxRef.current;
    const header = document.querySelector("header");
    if (!box || !header) return;
    let glide: Animation | undefined;

    const holdHeight = () => {
      box.style.height = "";
      box.style.height = `${box.offsetHeight}px`;
    };

    const followHeader = () => {
      const top = header.classList.contains("-translate-y-full") ? "0px" : "";
      if (box.style.top === top) return;
      const before = box.getBoundingClientRect().top;
      glide?.cancel();
      box.style.top = top;
      const moved = before - box.getBoundingClientRect().top;
      if (!moved || prefersStillness()) return;
      glide = box.animate({ transform: [`translateY(${moved}px)`, "translateY(0)"] }, { duration: 200, easing: "cubic-bezier(0.4, 0, 0.2, 1)" });
    };

    followHeader();
    const headerChanges = new MutationObserver(followHeader);
    headerChanges.observe(header, { attributes: true, attributeFilter: ["class"] });
    // The labels decide how tall the tabs are, and folding the icons doesn't change them.
    const labelSizes = new ResizeObserver(holdHeight);
    box.querySelectorAll("[data-label]").forEach((label) => labelSizes.observe(label));

    return () => {
      headerChanges.disconnect();
      labelSizes.disconnect();
      glide?.cancel();
      box.style.top = "";
      box.style.height = "";
    };
  }, [boxRef]);
}
