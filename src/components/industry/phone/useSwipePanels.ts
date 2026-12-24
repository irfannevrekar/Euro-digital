import { useEffect, useRef, useState } from "react";
import { cardAt, cardMoves, followTrack, hintOnce, prefersStillness } from "./sliding";

/** Where the top of the tabs comes to rest when a tab is chosen: just below the site header. */
const openAt = 72;

/**
 * Panels side by side in a sideways-scrolling track, one in view at a time. The browser does the moving.
 * This keeps everything else in step with the finger:
 *
 * - The tabs' highlight glides to the panel coming into view.
 * - Pictures shrink and words fade on their way out.
 * - The frame ends where the words of the panel in view end, and the sections below it move along.
 *
 * Sizes are measured beforehand, and the page is only laid out at the beginning and end of a slide, because doing either on
 * every frame makes phones stutter.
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
    const last = panels.length - 1;
    const words = panels.map((panel) => panel.lastElementChild as HTMLElement);
    const stops = Array.from(trackBox.querySelectorAll<HTMLElement>("[data-stop]"));

    // The highlight glides one way and its labels the other, so every letter it passes over stays in place.
    const highlight = tabsBox.querySelector<HTMLElement>(".ind-tabs-lit")!;
    const highlightedLabels = highlight.firstElementChild as HTMLElement;
    const glide = (distance: string): Keyframe[] => [{ transform: "translateX(0)" }, { transform: `translateX(calc(${distance}))` }];
    const cards = followTrack(trackBox, [
      ...cardMoves(panels),
      [highlight, glide(`${last} * (100% + var(--gap))`)],
      [highlightedLabels, glide(`${-last} * (100% + var(--gap)) / ${panels.length}`)],
    ]);
    /** The sections below the frame that can be seen, while they move along with a slide. */
    let below: HTMLElement[] = [];
    let belowMoves: ReturnType<typeof followTrack> | undefined;

    /** From one panel to the next. */
    let step = 0;
    /** How tall the frame is by itself: as tall as the longest panel. */
    let tallest = 0;
    /** From the top of each panel to the end of its words. */
    let heights = panels.map(() => 0);
    let current = 0;
    let target: number | null = null;
    /** How far each panel is moved down. Zero, except for a short panel beside a much longer one. */
    let lowered = panels.map(() => 0);
    /** Whether a slide has begun, and whether the last one has ended. A touch halfway begins a new one before that. */
    let sliding = false;
    let settled = true;
    let touching = false;
    let timer = 0;

    // There is no width while the phone layout is hidden, for instance just after turning the phone.
    const position = () => Math.min(Math.max(trackBox.scrollLeft / (step || 1), 0), last);
    const motion = (): ScrollBehavior => (prefersStillness() ? "instant" : "smooth");
    const pastStart = () => Math.max(0, openAt - startMark.getBoundingClientRect().top);

    // A margin instead of a height: that moves what is below without laying out the panels again.
    const endFrameAt = (height: number) => {
      frameBox.style.marginBottom = `${height - tallest}px`;
    };

    const measure = () => {
      step = stops.length > 1 ? stops[1].offsetLeft - stops[0].offsetLeft : 0;
      tallest = frameBox.offsetHeight;
      heights = panels.map((panel, index) => words[index].getBoundingClientRect().bottom - panel.getBoundingClientRect().top);
      cards.show(position() / (last || 1));
      if (settled) endFrameAt(heights[Math.round(position())]);
    };

    const lower = (distances: number[]) => {
      lowered = distances;
      panels.forEach((panel, index) => {
        panel.style.translate = distances[index] ? `0 ${distances[index]}px` : "";
      });
    };

    const level = () => lower(panels.map(() => 0));

    const releaseBelow = () => {
      belowMoves?.stop();
      belowMoves = undefined;
      below.forEach((section) => (section.style.transform = ""));
      below = [];
    };

    const begin = (keepInSight: boolean) => {
      sliding = true;
      settled = false;
      const top = trackBox.getBoundingClientRect().top;
      const screenEnd = window.innerHeight;

      // Beside the end of a long panel, a short one would already be out of sight. Lower it just enough to be seen.
      const lowest = Math.min(top + heights[current], screenEnd / 3);
      const missing = heights.map((height) => lowest - (top + height));
      lower(missing.map((distance, index) => (!keepInSight || index === current || distance < 48 ? 0 : distance)));

      // While the end of every panel is below the screen, nobody sees it move, so it can wait for the end of the slide.
      const ends = heights.map((height, index) => height + lowered[index]);
      const furthest = Math.max(...ends);
      const nearest = Math.min(...ends);
      releaseBelow();
      if (top + nearest > screenEnd) return;

      // Make room for the longest panel once, and let the sections below cover the part that isn't needed.
      let next = frameBox.closest("section")?.nextElementSibling;
      while (next instanceof HTMLElement && next.matches("section") && next.getBoundingClientRect().top < screenEnd + furthest - nearest) {
        below.push(next);
        next = next.nextElementSibling;
      }
      endFrameAt(furthest);
      const moveTo = (end: number) => `translateY(${end - furthest}px)`;
      belowMoves = followTrack(trackBox, below.map((section) => [section, ends.map((end) => ({ transform: moveTo(end) }))]));
      // The browser needs a frame before it takes over. Until then, this keeps them in place.
      const at = position();
      const from = ends[Math.floor(at)];
      below.forEach((section) => (section.style.transform = moveTo(from + (ends[Math.ceil(at)] - from) * (at % 1))));
      belowMoves.show(at / (last || 1));
    };

    const arrive = (index: number) => {
      window.clearTimeout(timer);
      const moveUp = lowered[index];
      current = index;
      target = null;
      sliding = false;
      settled = true;
      releaseBelow();
      level();
      endFrameAt(heights[index]);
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
      cards.show(at / (last || 1));
      if (settled && Math.abs(at - current) < 0.004) return;
      if (target === null) {
        if (!sliding) begin(true);
        setActive(nearest);
      }
      belowMoves?.show(at / (last || 1));
      if (Math.abs(at - nearest) < 0.004 && (target === null || target === nearest)) arrive(nearest);
      else arriveSoon();
    };

    const handleTouchStart = () => {
      hint.postpone();
      touching = true;
      target = null;
      sliding = false;
    };

    const handleTouchEnd = () => {
      touching = false;
      arriveSoon();
    };

    const slideTo = (index: number) => {
      hint.skip();
      target = index;
      setActive(index);
      trackBox.scrollTo({ left: index * step, behavior: motion() });
    };

    const handleClick = (event: MouseEvent) => {
      const index = cardAt(pictures, event);
      if (index < 0 || index === current || target !== null) return;
      begin(true);
      slideTo(index);
    };

    openPanel.current = (index) => {
      const moves = target !== null || index !== current;
      if (moves) begin(false);
      if (pastStart()) window.scrollBy({ top: -pastStart(), behavior: motion() });
      if (moves) slideTo(index);
    };

    measure();
    const sizes = new ResizeObserver(measure);
    [frameBox, ...words].forEach((box) => sizes.observe(box));
    trackBox.addEventListener("scroll", handleScroll, { passive: true });
    trackBox.addEventListener("click", handleClick);
    trackBox.addEventListener("touchstart", handleTouchStart, { passive: true });
    trackBox.addEventListener("touchend", handleTouchEnd, { passive: true });
    trackBox.addEventListener("touchcancel", handleTouchEnd, { passive: true });

    return () => {
      window.clearTimeout(timer);
      hint.stop();
      cards.stop();
      releaseBelow();
      sizes.disconnect();
      trackBox.removeEventListener("scroll", handleScroll);
      trackBox.removeEventListener("click", handleClick);
      trackBox.removeEventListener("touchstart", handleTouchStart);
      trackBox.removeEventListener("touchend", handleTouchEnd);
      trackBox.removeEventListener("touchcancel", handleTouchEnd);
      frameBox.style.marginBottom = "";
      level();
    };
  }, []);

  return { start, tabs, frame, track, active, resting, openPanel };
}
