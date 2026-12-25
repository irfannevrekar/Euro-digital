import { useEffect, useRef } from "react";
import { cardAt, cardMoves, followTrack, hintOnce, prefersStillness, type wholeCardMoves } from "./sliding";

/**
 * Equal cards side by side in a sideways-scrolling track. The browser does the moving; this adds the growing, the hint,
 * tapping a neighbour and the arrow keys. Cards can also be stacked, several to a step.
 */
export function slideCards(trackBox: HTMLElement, moves: typeof wholeCardMoves = cardMoves, stacked = 1) {
  const row = trackBox.firstElementChild as HTMLElement | null;
  if (!row) return;
  const all = Array.from(row.children) as HTMLElement[];
  const cards = all.filter((_, index) => index % stacked === 0);
  const last = cards.length - 1;
  const follow = followTrack(trackBox, moves(all, stacked));
  const hint = hintOnce(trackBox, row, cards[0] ?? null);
  /** From one card to the next. Measured when the cards change size, because measuring during a slide makes it stutter. */
  let step = 0;

  // There is no width while the phone layout is hidden, for instance just after turning the phone.
  const position = () => Math.min(Math.max(trackBox.scrollLeft / (step || 1), 0), last);
  const arrange = () => follow.show(position() / (last || 1));

  const measure = () => {
    step = cards.length > 1 ? cards[1].offsetLeft - cards[0].offsetLeft : 0;
    arrange();
  };

  const handleScroll = () => {
    hint.skip();
    arrange();
  };

  const slideTo = (index: number) => {
    trackBox.scrollTo({ left: index * step, behavior: prefersStillness() ? "instant" : "smooth" });
  };

  const handleClick = (event: MouseEvent) => {
    const index = Math.floor(cardAt(all, event) / stacked);
    if (index < 0 || index === Math.round(position())) return;
    // Stacked cards are links all over: the strip of a waiting one brings it to the front instead of opening its page.
    if (stacked > 1) event.preventDefault();
    slideTo(index);
  };

  const handleKeys = (event: KeyboardEvent) => {
    const at = Math.round(position());
    const next = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: last }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    slideTo(Math.min(Math.max(next, 0), last));
  };

  measure();
  const sizes = new ResizeObserver(measure);
  sizes.observe(row);
  trackBox.addEventListener("scroll", handleScroll, { passive: true });
  trackBox.addEventListener("click", handleClick);
  trackBox.addEventListener("keydown", handleKeys);
  trackBox.addEventListener("touchstart", hint.postpone, { passive: true });

  return () => {
    hint.stop();
    follow.stop();
    sizes.disconnect();
    trackBox.removeEventListener("scroll", handleScroll);
    trackBox.removeEventListener("click", handleClick);
    trackBox.removeEventListener("keydown", handleKeys);
    trackBox.removeEventListener("touchstart", hint.postpone);
  };
}

export function useSlidingCards() {
  const track = useRef<HTMLDivElement>(null);
  useEffect(() => (track.current ? slideCards(track.current) : undefined), []);
  return track;
}
