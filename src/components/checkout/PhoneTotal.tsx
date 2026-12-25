import { useEffect, useState } from "react";
import { usePhoneLayout } from "../industry/phone/usePhoneLayout";
import DockBar from "../phone/DockBar";
import { dockButton } from "../phone/dockButton";

type PhoneTotalProps = {
  /** What is due today, as shown in the order summary. Nothing while no solution is chosen. */
  total?: string;
  /** The id of the order summary, which the bar leads to and makes room for. */
  summary: string;
};

/** Phones: the order summary is far below the choices, so its total follows along at the bottom of the screen. */
function PhoneTotal({ total, summary }: PhoneTotalProps) {
  const isPhone = usePhoneLayout();
  const [inView, setInView] = useState(false);
  const [passed, setPassed] = useState(false);

  useEffect(() => {
    const part = document.getElementById(summary);
    if (!isPhone || !part) return;
    const watch = new IntersectionObserver(([entry]) => {
      setInView(entry.isIntersecting);
      setPassed(entry.boundingClientRect.top < 0);
    });
    watch.observe(part);
    return () => watch.disconnect();
  }, [isPhone, summary]);

  return (
    <DockBar shown={Boolean(total) && !inView && !passed}>
      <p className="flex flex-1 flex-col justify-center pl-4 text-slate-900">
        <span className="text-xs leading-4 text-slate-500">Due today</span>
        <span className="text-base font-bold leading-5">{total}</span>
      </p>
      <button type="button" onClick={() => document.getElementById(summary)?.scrollIntoView()} className={`${dockButton} bg-cyan-400 text-slate-950`}>
        Order summary
      </button>
    </DockBar>
  );
}

export default PhoneTotal;
