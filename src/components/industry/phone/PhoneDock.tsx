import { useInView } from "framer-motion";
import type { RefObject } from "react";
import { Link } from "react-router-dom";
import { openBookingModal } from "../../../constants/booking";
import { industryPaymentPath } from "../../../utils/industryQuote";

const button =
  "touch-feedback flex h-12 flex-1 cursor-pointer items-center justify-center whitespace-nowrap rounded-full px-3 text-sm! font-bold! focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-600 focus-visible:ring-offset-2";

/**
 * The page's two buttons, kept within reach of the thumb. It leaves the right corner free for the chat button.
 * It watches the page itself, so that showing and hiding it doesn't draw the whole page again in the middle of a scroll.
 */
function PhoneDock({ slug, story, closing }: { slug: string; story: RefObject<HTMLElement | null>; closing: RefObject<HTMLElement | null> }) {
  const reading = useInView(story, { margin: "0px 0px -40% 0px" });
  const atClosing = useInView(closing);
  const shown = reading && !atClosing;

  return (
    <div
      data-shown={shown}
      inert={!shown}
      className={`ind-dock fixed bottom-[calc(1rem+env(safe-area-inset-bottom,0px))] left-3 right-[6.25rem] z-40 flex max-w-sm gap-1.5 rounded-full bg-white p-1.5 shadow-[0_12px_36px_-8px_rgb(11_21_56/0.45)] ring-1 ring-slate-200 transition-[translate,visibility] duration-300 motion-reduce:transition-none ${shown ? "translate-y-0" : "invisible translate-y-[160%]"}`}
    >
      <button type="button" onClick={openBookingModal} className={`${button} bg-cyan-400 text-slate-950`}>Book a demo</button>
      <Link to={industryPaymentPath(slug)} className={`${button} bg-(--ind-navy) text-white`}>Buy Now</Link>
    </div>
  );
}

export default PhoneDock;
