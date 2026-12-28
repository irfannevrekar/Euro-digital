import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { formatPrice, priceSubscription, type BillingCycle } from "../../utils/billing";

type YearlyNoticeProps = {
  cycle: BillingCycle;
  /** The price of one month of everything chosen, in US dollars, to show what the free month comes to. */
  monthly: number;
  className?: string;
};

/** The free month in the payment popup and the order summary, for as long as yearly is chosen. */
function YearlyNotice({ cycle, monthly, className = "" }: YearlyNoticeProps) {
  const isStill = useReducedMotion();
  const { price, saving, perMonth } = priceSubscription(monthly, "yearly");

  return (
    <div role="status">
      <AnimatePresence initial={false}>
        {cycle === "yearly" && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: isStill ? 0 : 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className={`text-[0.8125rem] leading-5 text-slate-600 ${className}`}>
              <p className="font-bold tracking-tight text-(--primary-navy)">
                <span aria-hidden="true">🎉 </span>
                Congratulations!{" "}
                <span className="whitespace-nowrap">
                  You&apos;ve unlocked <span className="text-cyan-700">1 month FREE!</span>
                </span>
              </p>
              {monthly > 0 ? (
                <p>
                  <span className="sr-only">Regular price </span>
                  <s>{formatPrice(monthly)}</s> <span className="font-bold text-(--primary-navy)">{formatPrice(perMonth)} a month</span>
                  <span className="block">{formatPrice(price)} billed annually. You save {formatPrice(saving)}.</span>
                </p>
              ) : (
                <p>12 months of service for the price of 11, billed annually.</p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default YearlyNotice;
