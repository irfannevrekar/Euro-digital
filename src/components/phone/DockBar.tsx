import { useEffect, useState, type ReactNode } from "react";

/** How long the page has to be still before the bar comes up. */
const pause = 150;

/** True once something is wanted and the page has stopped scrolling. False again at once when it is no longer wanted. */
function useOnceStill(wanted: boolean) {
  const [still, setStill] = useState(false);

  useEffect(() => {
    if (!wanted) return;
    let timer = 0;
    const stop = () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", wait);
    };
    const wait = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        stop();
        setStill(true);
      }, pause);
    };
    window.addEventListener("scroll", wait, { passive: true });
    wait();
    return () => {
      stop();
      setStill(false);
    };
  }, [wanted]);

  return wanted && still;
}

/**
 * A bar at the bottom of a phone, within reach of the thumb. Only the payment pages have one, with what is due today.
 * It leaves the right corner free for the chat button.
 * A bar that moves while the page scrolls makes a phone skip frames, so it slides in when the page rests and leaves at once.
 * While it is out of sight, `inert` keeps it out of reach.
 */
function DockBar({ shown, children }: { shown: boolean; children: ReactNode }) {
  const up = useOnceStill(shown);

  return (
    <div
      data-shown={up}
      inert={!up}
      className={`ph-dock fixed bottom-[calc(1rem+env(safe-area-inset-bottom,0px))] left-3 right-[6.25rem] z-40 flex max-w-sm gap-1.5 rounded-full bg-white p-1.5 shadow-[0_12px_36px_-8px_rgb(11_21_56/0.45)] ring-1 ring-slate-200 will-change-[translate] md:hidden ${up ? "translate-y-0 transition-[translate] duration-300 motion-reduce:transition-none" : "translate-y-[200%]"}`}
    >
      {children}
    </div>
  );
}

export default DockBar;
