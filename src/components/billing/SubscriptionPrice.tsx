import { formatPrice, priceSubscription, type BillingCycle } from "../../utils/billing";

type PriceProps = {
  /** The price of one month, in US dollars. */
  monthly: number;
  cycle: BillingCycle;
  className?: string;
};

/** The normal price of one month, crossed out. Only there when paying yearly makes it lower. */
export function RegularPrice({ monthly, cycle, className = "" }: PriceProps) {
  if (cycle === "monthly") return null;

  return (
    <span className="relative">
      <span className="sr-only">Regular price </span>
      <s className={`font-medium tracking-normal text-slate-600 ${className}`}>{formatPrice(monthly)}</s>{" "}
    </span>
  );
}

/**
 * What one month comes to, whichever way it is paid. The number fades in again when the billing changes.
 * In a narrow box the crossed-out price goes elsewhere: leave it out here and place a RegularPrice.
 */
export function SubscriptionPrice({ monthly, cycle, showRegular = true, className = "" }: PriceProps & { showRegular?: boolean }) {
  return (
    <span key={cycle} className={`inline-block transition duration-300 ease-out motion-reduce:transition-none starting:translate-y-1.5 starting:opacity-0 ${className}`}>
      {showRegular && <RegularPrice monthly={monthly} cycle={cycle} className="text-[max(0.5em,0.8125rem)]" />}
      {formatPrice(priceSubscription(monthly, cycle).perMonth)}
    </span>
  );
}

/** Under a price: what is really taken once a year, and the month that is free. Folded away for monthly. */
export function YearlySaving({ monthly, cycle, className = "" }: PriceProps) {
  const { price, saving } = priceSubscription(monthly, "yearly");
  const isYearly = cycle === "yearly";

  return (
    <span
      aria-hidden={!isYearly}
      className={`grid transition-[grid-template-rows,opacity,visibility] duration-300 ease-out motion-reduce:transition-none ${isYearly ? "grid-rows-[1fr]" : "invisible grid-rows-[0fr] opacity-0"}`}
    >
      <span className="block min-h-0 overflow-hidden">
        <span className={`block pt-1.5 text-sm leading-5 text-slate-600 ${className}`}>
          <span className="block font-bold text-slate-900">
            {formatPrice(price)} <span className="whitespace-nowrap">billed annually</span>
          </span>
          <span className="mt-1.5 inline-block whitespace-nowrap rounded-full bg-(--primary-cyan) px-2 text-xs font-bold leading-5 text-(--primary-navy-dark)">
            1 Month FREE
          </span>{" "}
          <span className="ml-0.5 whitespace-nowrap">You save {formatPrice(saving)}</span>
        </span>
      </span>
    </span>
  );
}
