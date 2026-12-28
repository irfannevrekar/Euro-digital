import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import type { BillingCycle } from "../../utils/billing";
import { glide } from "./glide";

type BillingToggleProps = {
  value: BillingCycle;
  onChange: (cycle: BillingCycle) => void;
  /** Smaller, for the payment popup and the order summary. */
  compact?: boolean;
  className?: string;
};

const colours = ["var(--primary-cyan)", "var(--primary-navy-dark)", "var(--primary-blue)", "var(--primary-cyan-light)"];

/** Where each piece of confetti lands, seen from the middle of the switch. It stays within the narrowest phone. */
const pieces = Array.from({ length: 18 }, (_, index) => {
  const angle = (index / 18) * Math.PI * 2;
  const reach = 0.7 + ((index * 7) % 4) / 10;
  const x = Math.round(Math.cos(angle) * reach * 150);
  const y = Math.round(Math.sin(angle) * reach * 92);
  const turn = (index % 2 ? 1 : -1) * (120 + index * 20);
  return { transform: `translate(${x}px, ${y}px) rotate(${turn}deg)`, backgroundColor: colours[index % colours.length] };
});

/**
 * The pieces fly in three bursts, so that a phone has three things to move instead of eighteen. They start and end
 * together: with a delay or different lengths the browser keeps the page busy on every frame.
 */
const bursts = [-50, 40, -25].map((turn, burst) => ({
  style: { "--burst-turn": `${turn}deg` } as CSSProperties,
  pieces: pieces.filter((_, index) => index % 3 === burst),
}));

/** Monthly or Yearly in one switch with two equal halves. The free month sits on the edge above Yearly. */
function BillingToggle({ value, onChange, compact = false, className = "" }: BillingToggleProps) {
  const name = useId();
  const group = useRef<HTMLDivElement>(null);
  const cancelChange = useRef(() => {});
  // The switch itself answers the tap at once. The prices follow after that has been drawn.
  const [picked, setPicked] = useState(value);
  const [known, setKnown] = useState(value);
  const [celebrations, setCelebrations] = useState(0);
  const isYearly = picked === "yearly";

  if (known !== value) {
    setKnown(value);
    setPicked(value);
  }

  useEffect(() => () => cancelChange.current(), []);

  const pick = (cycle: BillingCycle) => {
    setPicked(cycle);
    if (cycle === "yearly") setCelebrations((count) => count + 1);
    cancelChange.current();
    let timer = 0;
    const frame = requestAnimationFrame(() => {
      timer = window.setTimeout(() => group.current && glide(group.current, () => onChange(cycle)));
    });
    cancelChange.current = () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  };

  const option = (cycle: BillingCycle, label: string) => (
    <label
      className={`relative flex cursor-pointer items-center justify-center whitespace-nowrap rounded-full px-2 font-bold text-(--primary-navy) has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-cyan-700 ${compact ? "min-h-10 text-sm" : "min-h-11 text-base"} ${picked === cycle ? "" : "hover:text-cyan-700"}`}
    >
      <input type="radio" name={name} value={cycle} checked={picked === cycle} onChange={() => pick(cycle)} className="sr-only" />
      {label}
      {/* The same word in white, for on the dark side. Fading it in is lighter work than changing a colour. */}
      <span
        aria-hidden="true"
        className={`absolute inset-0 flex items-center justify-center text-white transition-opacity duration-200 motion-reduce:transition-none ${picked === cycle ? "" : "opacity-0"}`}
      >
        {label}
      </span>
      {cycle === "yearly" && (
        <span className={`absolute left-1/2 -translate-x-1/2 rounded-full bg-(--primary-cyan) px-2.5 py-[0.3125rem] leading-none text-(--primary-navy-dark) ring-2 ring-white ${compact ? "-top-4 text-[0.6875rem]" : "-top-[1.0625rem] text-xs"}`}>
          Get 1 Month Free
        </span>
      )}
    </label>
  );

  return (
    <div className={`relative isolate w-full ${compact ? "" : "md:w-80"} ${className}`}>
      {isYearly && celebrations > 0 && (
        <span key={celebrations} aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 -z-10 motion-reduce:hidden">
          {bursts.map((burst, index) => (
            <span key={index} className="absolute h-1 w-1 animate-[billing-burst_1s_ease-out] opacity-0" style={burst.style}>
              {burst.pieces.map((piece) => (
                <span key={piece.transform} className="absolute h-2 w-1 rounded-[1px]" style={piece} />
              ))}
            </span>
          ))}
        </span>
      )}
      <div ref={group} role="radiogroup" aria-label="Billing" className="relative grid grid-cols-2 rounded-full bg-white p-1 shadow-[0_1px_3px_rgb(11_21_56/0.08)] ring-1 ring-slate-300">
        <span
          aria-hidden="true"
          className={`absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-full bg-(--primary-navy-dark) transition-transform duration-300 ease-out will-change-transform motion-reduce:transition-none ${isYearly ? "translate-x-full" : ""}`}
        />
        {option("monthly", "Monthly")}
        {option("yearly", "Yearly")}
      </div>
    </div>
  );
}

export default BillingToggle;
