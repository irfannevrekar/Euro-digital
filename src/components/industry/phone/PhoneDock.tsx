import { useInView } from "framer-motion";
import type { RefObject } from "react";
import { Link } from "react-router-dom";
import { openBookingModal } from "../../../constants/booking";
import { industryPaymentPath } from "../../../utils/industryQuote";
import DockBar from "../../phone/DockBar";
import { dockButton } from "../../phone/dockButton";

/**
 * The two buttons of an industry page.
 * It watches the page itself, so that showing and hiding it doesn't draw the whole page again in the middle of a scroll.
 */
function PhoneDock({ slug, story, closing }: { slug: string; story: RefObject<HTMLElement | null>; closing: RefObject<HTMLElement | null> }) {
  const reading = useInView(story, { margin: "0px 0px -40% 0px" });
  const atClosing = useInView(closing);
  const shown = reading && !atClosing;

  return (
    <DockBar shown={shown}>
      <button type="button" onClick={openBookingModal} className={`${dockButton} bg-cyan-400 text-slate-950`}>Book a demo</button>
      <Link to={industryPaymentPath(slug)} className={`${dockButton} bg-(--ind-navy) text-white`}>Buy Now</Link>
    </DockBar>
  );
}

export default PhoneDock;
