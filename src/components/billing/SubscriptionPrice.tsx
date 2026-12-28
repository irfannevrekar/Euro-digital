import type { ReactNode } from "react";
import { formatPrice, intervalOf, priceSubscription, type BillingCycle } from "../../utils/billing";
import { useBillingCycle } from "./useBillingCycle";

type PriceProps = {
  /** The price of one month, in US dollars. */
  monthly: number;
  /** Leave it out to follow the switch above a page's price cards. Then only the prices are drawn again, not the page. */
  cycle?: BillingCycle;
  className?: string;
};

function useCycle(given?: BillingCycle) {
  const chosen = useBillingCycle();
  return given ?? chosen;
}

/** Anything else on a page that depends on the switch above its price cards. */
export function ByBilling({ children }: { children: (cycle: BillingCycle) => ReactNode }) {
  return children(useBillingCycle());
}

/** The normal price of one month, crossed out. Only there when paying yearly makes it lower. */
export function RegularPrice({ monthly, cycle, className = "" }: PriceProps) {
  if (useCycle(cycle) === "monthly") return null;

  return (
    <span className="relative">
      <span className="sr-only">Regular price </span>
      <s className={`font-medium tracking-normal text-slate-600 ${className}`}>{formatPrice(monthly)}</s>{" "}
    </span>
  );
}

/**
 * What one month comes to, whichever way it is paid. The number fades in again when the billing changes (see glide.ts).
 * In a narrow box the crossed-out price goes elsewhere: leave it out here and place a RegularPrice.
 */
export function SubscriptionPrice({ monthly, cycle, showRegular = true, className = "" }: PriceProps & { showRegular?: boolean }) {
  const current = useCycle(cycle);

  return (
    <span data-fresh className={`inline-block ${className}`}>
      {showRegular && <RegularPrice monthly={monthly} cycle={current} className="text-[max(0.5em,0.8125rem)]" />}
      {formatPrice(priceSubscription(monthly, current).perMonth)}
    </span>
  );
}

/** Under every price that is charged again, so that nobody takes it for a one-time fee. */
export function RecurringNote({ className = "" }: { className?: string }) {
  return <span className={`block ${className}`}>Recurring, renews every {intervalOf(useBillingCycle())}</span>;
}

/** Under a price: what is really taken once a year, and the month that is free. Not there for monthly. */
export function YearlySaving({ monthly, cycle, className = "" }: PriceProps) {
  const { price, saving } = priceSubscription(monthly, "yearly");
  const isYearly = useCycle(cycle) === "yearly";

  return (
    <span data-folds className="block">
      <span data-fresh className={`pt-1.5 text-sm leading-5 text-slate-600 ${isYearly ? "block" : "hidden"} ${className}`}>
        <span className="block font-bold text-slate-900">
          {formatPrice(price)} <span className="whitespace-nowrap">billed annually</span>
        </span>
        <span className="mt-1.5 inline-block whitespace-nowrap rounded-full bg-(--primary-cyan) px-2 text-xs font-bold leading-5 text-(--primary-navy-dark)">
          1 Month FREE
        </span>{" "}
        <span className="ml-0.5 whitespace-nowrap">You save {formatPrice(saving)}</span>
      </span>
    </span>
  );
}
