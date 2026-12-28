import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useId } from "react";
import type { BillingCycle } from "../../utils/billing";

type BillingToggleProps = {
  value: BillingCycle;
  onChange: (cycle: BillingCycle) => void;
  /** Smaller, for the payment popup and the order summary. */
  compact?: boolean;
  className?: string;
};

const colours = ["var(--primary-cyan)", "var(--primary-navy-dark)", "var(--primary-blue)", "var(--primary-cyan-light)"];

/** Where each piece of confetti flies, seen from the middle of the switch. It stays within the narrowest phone. */
const confetti = Array.from({ length: 18 }, (_, index) => {
  const angle = (index / 18) * Math.PI * 2;
  const reach = 0.7 + ((index * 7) % 4) / 10;
  const x = Math.round(Math.cos(angle) * reach * 150);
  const y = Math.round(Math.sin(angle) * reach * 92);
  const turn = (index % 2 ? 1 : -1) * (120 + index * 20);
  return { landing: `translate(${x}px, ${y}px) rotate(${turn}deg)`, colour: colours[index % colours.length] };
});

/** Monthly or Yearly in one switch with two equal halves. The free month sits on the edge above Yearly. */
function BillingToggle({ value, onChange, compact = false, className = "" }: BillingToggleProps) {
  const name = useId();
  const isStill = useReducedMotion();
  const isYearly = value === "yearly";

  const option = (cycle: BillingCycle, label: string) => (
    <label
      className={`relative flex cursor-pointer items-center justify-center whitespace-nowrap rounded-full px-2 font-bold transition-colors duration-300 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-cyan-700 motion-reduce:transition-none ${compact ? "min-h-10 text-sm" : "min-h-11 text-base"} ${value === cycle ? "text-white" : "text-(--primary-navy) hover:text-cyan-700"}`}
    >
      <input type="radio" name={name} value={cycle} checked={value === cycle} onChange={() => onChange(cycle)} className="sr-only" />
      {label}
      {cycle === "yearly" && (
        <span className={`absolute left-1/2 -translate-x-1/2 rounded-full bg-(--primary-cyan) px-2.5 py-[0.3125rem] leading-none text-(--primary-navy-dark) ring-2 ring-white ${compact ? "-top-4 text-[0.6875rem]" : "-top-[1.0625rem] text-xs"}`}>
          Get 1 Month Free
        </span>
      )}
    </label>
  );

  return (
    <div className={`relative isolate w-full ${compact ? "" : "md:w-80"} ${className}`}>
      <AnimatePresence initial={false}>
        {isYearly && !isStill && (
          <motion.span key="confetti" aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 -z-10">
            {confetti.map(({ landing, colour }, index) => (
              <motion.span
                key={index}
                // One transform for the whole flight, which phones can run without the main thread.
                initial={{ transform: "translate(0px, 0px) rotate(0deg)", opacity: 1 }}
                animate={{ transform: landing, opacity: [1, 1, 0] }}
                transition={{ duration: 1.1, delay: 0.1, ease: "easeOut" }}
                className="absolute h-2 w-1 rounded-[1px]"
                style={{ backgroundColor: colour }}
              />
            ))}
          </motion.span>
        )}
      </AnimatePresence>
      <div role="radiogroup" aria-label="Billing" className="relative grid grid-cols-2 rounded-full bg-white p-1 shadow-[0_1px_3px_rgb(11_21_56/0.08)] ring-1 ring-slate-300">
        <span
          aria-hidden="true"
          className={`absolute inset-y-1 rounded-full bg-(--primary-navy-dark) transition-[left,right] duration-300 ease-out motion-reduce:transition-none ${isYearly ? "left-1/2 right-1" : "left-1 right-1/2"}`}
        />
        {option("monthly", "Monthly")}
        {option("yearly", "Yearly")}
      </div>
    </div>
  );
}

export default BillingToggle;
