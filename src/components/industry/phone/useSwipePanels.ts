import { useEffect, useRef, useState } from "react";
import { cardAt, hintOnce, prefersStillness, showDistance } from "./sliding";

/** Where the top of the tabs comes to rest when a tab is chosen: just below the site header. */
const openAt = 72;

/**
 * Panels side by side in a sideways-scrolling track, one in view at a time. The browser does the moving.
 * This keeps everything else in step with the finger:
 *
 * - --at on the tabs says which panel is in view (1.5 is halfway from the second to the third), so their highlight glides.
 * - --away on each panel says how far it is from the middle, from 0 to 1, so pictures shrink and words fade.
 * - The frame is always as tall as the panel in view, down to the end of its words.
 *
 * Swiping, or tapping the part of a neighbouring picture that shows, leaves the page where it is. Choosing a tab also
 * takes the page to the beginning of that panel.
 */
export function useSwipePanels() {
  const start = useRef<HTMLDivElement>(null);
  const tabs = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const openPanel = useRef<(index: number) => void>(() => {});
  /** The selected tab, which changes halfway through a swipe. */
  const [active, setActive] = useState(0);
  /** The panel that has come to rest. The others can't be reached by keyboard or screen reader. */
  const [resting, setResting] = useState(0);

  useEffect(() => {
    const startMark = start.current;
    const tabsBox = tabs.current;
    const frameBox = frame.current;
    const trackBox = track.current;
    const row = trackBox?.querySelector<HTMLElement>("[data-row]");
    if (!startMark || !tabsBox || !frameBox || !trackBox || !row) return;

    const panels = Array.from(row.querySelectorAll<HTMLElement>("[role=tabpanel]"));
    const words = panels.map((panel) => panel.lastElementChild as HTMLElement);
    const stops = Array.from(trackBox.querySelectorAll<HTMLElement>("[data-stop]"));
    let current = 0;
    let target: number | null = null;
    /** How far each panel is moved down. Zero, except for a short panel beside a much longer one. */
    let lowered = panels.map(() => 0);
    let touching = false;
    let timer = 0;

    const step = () => (stops.length > 1 ? stops[1].offsetLeft - stops[0].offsetLeft : 0);
    // There is no width while the phone layout is hidden, for instance just after turning the phone.
    const position = () => Math.min(Math.max(trackBox.scrollLeft / (step() || 1), 0), panels.length - 1);
    const motion = (): ScrollBehavior => (prefersStillness() ? "instant" : "smooth");
    const pastStart = () => Math.max(0, openAt - startMark.getBoundingClientRect().top);

    const heightOf = (index: number) => words[index].getBoundingClientRect().bottom - panels[index].getBoundingClientRect().top;

    const arrange = () => {
      const at = position();
      const bottomOf = (index: number) => heightOf(index) + lowered[index];
      const from = bottomOf(Math.floor(at));
      frameBox.style.height = `${from + (bottomOf(Math.ceil(at)) - from) * (at % 1)}px`;
      tabsBox.style.setProperty("--at", String(at));
      showDistance(panels, at);
    };

    const lower = (distances: number[]) => {
      lowered = distances;
      panels.forEach((panel, index) => {
        panel.style.translate = distances[index] ? `0 ${distances[index]}px` : "";
      });
    };

    const level = () => lower(panels.map(() => 0));

    // Beside the end of a long panel, a short one would already be out of sight. Lower it just enough to be seen.
    const keepInSight = () => {
      const top = trackBox.getBoundingClientRect().top;
      const lowest = Math.min(top + heightOf(current), window.innerHeight / 3);
      lower(
        panels.map((_, index) => {
          const missing = lowest - (top + heightOf(index));
          return index === current || missing < 48 ? 0 : missing;
        }),
      );
    };

    const arrive = (index: number) => {
      window.clearTimeout(timer);
      const moveUp = lowered[index];
      current = index;
      target = null;
      level();
      arrange();
      if (moveUp) window.scrollBy({ top: -moveUp, behavior: "instant" });
      setActive(index);
      setResting(index);
    };

    // For when the track stops short of a panel's exact position.
    const arriveSoon = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (!touching) arrive(Math.round(position()));
      }, 160);
    };

    const pictures = panels.map((panel) => panel.querySelector(".ind-swipe-art"));
    const hint = hintOnce(trackBox, row, pictures[0] ?? null);

    const handleScroll = () => {
      hint.skip();
      const at = position();
      const nearest = Math.round(at);
      if (target === null) {
        keepInSight();
        setActive(nearest);
      }
      arrange();
      if (Math.abs(at - nearest) < 0.004 && (target === null || target === nearest)) arrive(nearest);
      else arriveSoon();
    };

    const handleTouchStart = () => {
      hint.postpone();
      touching = true;
      target = null;
    };

    const handleTouchEnd = () => {
      touching = false;
      arriveSoon();
    };

    const slideTo = (index: number) => {
      if (index === current && target === null) return;
      hint.skip();
      target = index;
      setActive(index);
      trackBox.scrollTo({ left: index * step(), behavior: motion() });
    };

    const handleClick = (event: MouseEvent) => {
      const index = cardAt(pictures, event);
      if (index < 0 || index === current || target !== null) return;
      keepInSight();
      slideTo(index);
    };

    openPanel.current = (index) => {
      if (pastStart()) window.scrollBy({ top: -pastStart(), behavior: motion() });
      if (target !== null || index !== current) level();
      slideTo(index);
    };

    const sizes = new ResizeObserver(arrange);
    sizes.observe(frameBox);
    words.forEach((box) => sizes.observe(box));
    trackBox.addEventListener("scroll", handleScroll, { passive: true });
    trackBox.addEventListener("click", handleClick);
    trackBox.addEventListener("touchstart", handleTouchStart, { passive: true });
    trackBox.addEventListener("touchend", handleTouchEnd, { passive: true });
    trackBox.addEventListener("touchcancel", handleTouchEnd, { passive: true });

    return () => {
      window.clearTimeout(timer);
      hint.stop();
      sizes.disconnect();
      trackBox.removeEventListener("scroll", handleScroll);
      trackBox.removeEventListener("click", handleClick);
      trackBox.removeEventListener("touchstart", handleTouchStart);
      trackBox.removeEventListener("touchend", handleTouchEnd);
      trackBox.removeEventListener("touchcancel", handleTouchEnd);
      frameBox.style.height = "";
      tabsBox.style.removeProperty("--at");
      panels.forEach((panel) => panel.style.removeProperty("--away"));
      level();
    };
  }, []);

  return { start, tabs, frame, track, active, resting, openPanel };
}
