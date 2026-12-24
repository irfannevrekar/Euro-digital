/** How long the cards are in view before the hint begins. */
const hintDelay = 500;

export const prefersStillness = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Tells each card how far it is from the front: --away goes from 0 to 1, so it can shrink towards the side it is on. */
export function showDistance(cards: HTMLElement[], at: number) {
  cards.forEach((card, index) => {
    card.style.setProperty("--away", String(Math.min(Math.abs(index - at), 1)));
    card.dataset.side = index < at ? "left" : "right";
  });
}

/** Which card, if any, is at this point on the screen. */
export function cardAt(cards: (Element | null)[], { clientX, clientY }: MouseEvent) {
  return cards.findIndex((card) => {
    const box = card?.getBoundingClientRect();
    return box && clientX >= box.left && clientX <= box.right && clientY >= box.top && clientY <= box.bottom;
  });
}

/** The first time the front card is in view, the row moves aside and springs back, to show that it slides. */
export function hintOnce(track: HTMLElement, row: HTMLElement, front: Element | null) {
  let hint: Animation | undefined;
  const inView = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      inView.disconnect();
      if (prefersStillness() || track.scrollLeft > 0) return;
      hint = row.animate(
        { translate: ["0", "-4.5rem", "0.375rem", "0"], offset: [0, 0.45, 0.85, 1], easing: ["cubic-bezier(0.3, 0, 0.2, 1)", "cubic-bezier(0.4, 0, 0.2, 1)", "ease-out"] },
        { duration: 1300, delay: hintDelay },
      );
    },
    { threshold: 0.75 },
  );
  if (front) inView.observe(front);

  const cancelIfWaiting = () => {
    const waiting = hint?.playState === "running" && Number(hint.currentTime) < hintDelay;
    if (waiting) hint?.cancel();
    return waiting;
  };

  return {
    /** A touch may be the start of a slide or just of a scroll, so a hint that was about to begin waits a little longer. */
    postpone: () => {
      if (cancelIfWaiting() && front) inView.observe(front);
    },
    /** Once someone slides by themselves, no hint is needed. One already under way finishes, so nothing jumps. */
    skip: () => {
      inView.disconnect();
      cancelIfWaiting();
    },
    stop: () => {
      inView.disconnect();
      hint?.cancel();
    },
  };
}
