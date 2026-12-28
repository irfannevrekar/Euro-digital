import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { BillingCycle } from "../../utils/billing";
import BillingToggle from "./BillingToggle";

type BillingBarProps = {
  value: BillingCycle;
  onChange: (cycle: BillingCycle) => void;
  /** In the middle, for sections with a centered heading. Otherwise the text sits beside the switch where it fits. */
  centered?: boolean;
  className?: string;
};

/** The Monthly / Yearly switch with one line about the free month. Both lines take the same room, so the cards below never move. */
function BillingBar({ value, onChange, centered = false, className = "" }: BillingBarProps) {
  const isStill = useReducedMotion();
  const isYearly = value === "yearly";

  return (
    <div className={`flex flex-wrap items-center gap-x-5 gap-y-3 ${centered ? "md:flex-col md:text-center" : ""} ${className}`}>
      <BillingToggle value={value} onChange={onChange} />
      <div className="grid text-[0.9375rem] leading-6 max-md:text-[clamp(0.75rem,3.4vw,0.875rem)] max-md:leading-5 max-[21.4rem]:min-h-10">
        <p className={`text-balance text-slate-600 [grid-area:1/1] ${isYearly ? "invisible" : ""}`}>
          Choose yearly and get 12 months <span className="max-md:hidden">of service </span>for the price of 11.
        </p>
        <div role="status" className="[grid-area:1/1]">
          <AnimatePresence initial={false}>
            {isYearly && (
              <motion.p
                key="unlocked"
                initial={isStill ? false : { transform: "scale(0.9)", opacity: 0 }}
                animate={{ transform: "scale(1)", opacity: 1 }}
                transition={{ type: "spring", stiffness: 420, damping: 18 }}
                className={`font-bold text-(--primary-navy) ${centered ? "max-md:origin-left" : "origin-left"}`}
              >
                <span aria-hidden="true">🎉 </span>
                Congratulations!{" "}
                <span className="whitespace-nowrap">
                  You&apos;ve unlocked <span className="text-cyan-700">1 month FREE!</span>
                </span>
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

export default BillingBar;
