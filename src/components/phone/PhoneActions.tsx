import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Link } from "react-router-dom";
import { openBookingModal } from "../../constants/booking";
import { usePhoneLayout } from "../industry/phone/usePhoneLayout";
import DockBar from "./DockBar";
import { dockButton } from "./dockButton";

type PhoneActionsProps = {
  /** The page's own words for its booking button. */
  booking: string;
  /** A second button. An address that starts with # slides to that part of the page. */
  second?: { label: string; to: string };
  /** Show the bar from the start, for pages whose first button is further down than the first screen. */
  atOnce?: boolean;
};

/** Parts of a page that bring their own buttons are marked with this, and the bar makes room for them. */
const ownButtons = "[data-own-buttons], footer";

/**
 * Phones: the page's main buttons in a bar at the bottom. Put it right after the opening part of the page: it appears once
 * that has scrolled away (or at once), and hides where the page offers the same buttons itself.
 */
function PhoneActions({ booking, second, atOnce = false }: PhoneActionsProps) {
  const start = useRef<HTMLSpanElement>(null);
  const isPhone = usePhoneLayout();
  const [started, setStarted] = useState(false);
  const [covering, setCovering] = useState(false);

  useEffect(() => {
    if (!isPhone || !start.current) return;
    const passed = new IntersectionObserver(([entry]) => setStarted(atOnce || (!entry.isIntersecting && entry.boundingClientRect.top < 0)));
    passed.observe(start.current);

    const near = new Set<Element>();
    const others = new IntersectionObserver((entries) => {
      entries.forEach(({ target, isIntersecting }) => (isIntersecting ? near.add(target) : near.delete(target)));
      setCovering(near.size > 0);
    });
    document.querySelectorAll(ownButtons).forEach((part) => others.observe(part));

    return () => {
      passed.disconnect();
      others.disconnect();
    };
  }, [isPhone, atOnce]);

  const slideDown = (event: MouseEvent) => {
    event.preventDefault();
    document.querySelector(second!.to)?.scrollIntoView();
  };

  const secondClass = `${dockButton} bg-(--primary-navy-dark) text-white`;

  return (
    <div className="md:hidden">
      <span ref={start} className="block h-px" aria-hidden="true" />
      <DockBar shown={started && !covering}>
        <button type="button" onClick={openBookingModal} className={`${dockButton} bg-cyan-400 text-slate-950`}>{booking}</button>
        {second?.to.startsWith("#") && <a href={second.to} onClick={slideDown} className={secondClass}>{second.label}</a>}
        {second?.to.startsWith("/") && <Link to={second.to} className={secondClass}>{second.label}</Link>}
      </DockBar>
    </div>
  );
}

export default PhoneActions;
