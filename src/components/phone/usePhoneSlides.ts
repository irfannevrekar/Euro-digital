import { useEffect, useRef } from "react";
import { wholeCardMoves } from "../industry/phone/sliding";
import { usePhoneLayout } from "../industry/phone/usePhoneLayout";
import { slideCards } from "../industry/phone/useSlidingCards";

type Options = {
  /** How a screen reader announces the row. */
  label: string;
  /** Two cards on top of each other in every step of the row. */
  stacked?: boolean;
  /** Say which cards are shown if they can change, so the row starts again from the first one. */
  showing?: string;
};

/**
 * Turns a grid into a row of cards that slides under the finger, on phones only. The styles are .ph-track and .ph-row in
 * phone.css. Spread the result on the element around the grid; on wider screens it adds nothing.
 */
export function usePhoneSlides({ label, stacked = false, showing }: Options) {
  const track = useRef<HTMLDivElement>(null);
  const isPhone = usePhoneLayout();

  useEffect(() => {
    const trackBox = track.current;
    if (!trackBox || !isPhone) return;
    trackBox.scrollLeft = 0;
    return slideCards(trackBox, wholeCardMoves, stacked ? 2 : 1);
  }, [isPhone, stacked, showing]);

  return { track, region: isPhone ? { role: "region", "aria-label": label, tabIndex: 0 } : {} };
}
