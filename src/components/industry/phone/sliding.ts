/** How long the cards are in view before the hint begins. */
const hintDelay = 500;

export const prefersStillness = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

type Move = [element: HTMLElement, keyframes: Keyframe[]];

/** Words are gone well before their card has left, so they never show cut off at the side. */
const wordsGone = 1 / 1.4;

/** The movement of one part of a card while the track goes from the first card to the last. Away is -1 on its left side, 0 in front and 1 on its right side. */
function whileSliding(index: number, last: number, style: (away: number) => Keyframe): Keyframe[] {
  const moments = [0, index - 1, index - wordsGone, index, index + wordsGone, index + 1, last].filter((at) => at >= 0 && at <= last);
  return [...new Set(moments)].sort((a, b) => a - b).map((at) => ({ offset: at / last, ...style(Math.min(Math.max(index - at, -1), 1)) }));
}

/** Pictures shrink a little towards the side they wait on, and words fade. */
export function cardMoves(cards: HTMLElement[]): Move[] {
  const last = cards.length - 1;
  const still = prefersStillness();
  if (last < 1) return [];
  return cards.flatMap((card, index) =>
    (Array.from(card.children) as HTMLElement[]).flatMap((part): Move[] => {
      if (!part.classList.contains("ind-swipe-art")) return [[part, whileSliding(index, last, (away) => ({ opacity: Math.max(0, 1 - Math.abs(away) / wordsGone) }))]];
      return still ? [] : [[part, whileSliding(index, last, (away) => ({ transform: `translateX(${-4 * away}%) scale(${1 - Math.abs(away) * 0.08})` }))]];
    }),
  );
}

/**
 * Whole cards shrink a little while they wait at the side. Their left edge stays put (see .ph-row in phone.css), and it is
 * `scale` rather than `transform`, which the cards' own styles for a finger or a mouse would override.
 */
export function wholeCardMoves(cards: HTMLElement[], stacked = 1): Move[] {
  const last = Math.ceil(cards.length / stacked) - 1;
  if (last < 1 || prefersStillness()) return [];
  return cards.map((card, index) => [card, whileSliding(Math.floor(index / stacked), last, (away) => ({ scale: 1 - Math.abs(away) * 0.08 }))]);
}

/**
 * Ties movements to a track, so they follow the finger. Where the browser can, it plays them itself, so they stay smooth
 * even while the page is busy. For older browsers, call show on every scroll: from 0 at the first card to 1 at the last.
 */
export function followTrack(track: HTMLElement, moves: Move[]) {
  // TypeScript does not know it yet, and Framer Motion declares it as something else.
  const ScrollTimeline = window.ScrollTimeline as unknown as (new (options: { source: Element; axis: "x" }) => AnimationTimeline) | undefined;
  const timeline = ScrollTimeline && new ScrollTimeline({ source: track, axis: "x" });
  const animations = moves.map(([element, keyframes]) => {
    if (timeline) return element.animate(keyframes, { fill: "both", timeline });
    const animation = element.animate(keyframes, { fill: "both", duration: 1000 });
    animation.pause();
    return animation;
  });

  return {
    show: (progress: number) => {
      if (!timeline) animations.forEach((animation) => (animation.currentTime = progress * 1000));
    },
    stop: () => animations.forEach((animation) => animation.cancel()),
  };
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
  let needed = true;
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
      if (needed && cancelIfWaiting() && front) inView.observe(front);
    },
    /** Once someone slides by themselves, no hint is needed. One already under way finishes, so nothing jumps. */
    skip: () => {
      if (!needed) return;
      needed = false;
      inView.disconnect();
      cancelIfWaiting();
    },
    stop: () => {
      inView.disconnect();
      hint?.cancel();
    },
  };
}
