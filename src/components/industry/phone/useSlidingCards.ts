import { useEffect, useRef } from "react";
import { cardAt, cardMoves, followTrack, hintOnce, prefersStillness } from "./sliding";

/** Equal cards side by side in a sideways-scrolling track. The browser does the moving; this adds the growing, the hint, tapping a neighbour and the arrow keys. */
export function useSlidingCards() {
  const track = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const trackBox = track.current;
    const row = trackBox?.firstElementChild as HTMLElement | null | undefined;
    if (!trackBox || !row) return;
    const cards = Array.from(row.children) as HTMLElement[];
    const last = cards.length - 1;
    const follow = followTrack(trackBox, cardMoves(cards));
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
      const index = cardAt(cards, event);
      if (index >= 0 && index !== Math.round(position())) slideTo(index);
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
  }, []);

  return track;
}
