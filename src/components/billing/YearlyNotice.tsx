import { describeSaving, formatPrice, priceSubscription, type BillingCycle } from "../../utils/billing";

type YearlyNoticeProps = {
  cycle: BillingCycle;
  /** The price of one month of everything chosen, in US dollars, to show what the free month comes to. */
  monthly: number;
  className?: string;
};

/** The free month in the payment popup and the order summary, for as long as yearly is chosen. */
function YearlyNotice({ cycle, monthly, className = "" }: YearlyNoticeProps) {
  const { price, perMonth } = priceSubscription(monthly, "yearly");

  return (
    <div role="status" data-folds>
      {cycle === "yearly" && (
        <div data-fresh className={`text-[0.8125rem] leading-5 text-slate-600 ${className}`}>
          <p className="font-bold tracking-tight text-(--primary-navy)">
            <span aria-hidden="true">🎉 </span>
            Congratulations!{" "}
            <span className="whitespace-nowrap">
              You&apos;ve unlocked <span className="text-cyan-700">1 month FREE!</span>
            </span>
          </p>
          {monthly > 0 ? (
            <>
              <p className="font-bold text-(--primary-navy)">
                You save <span className="text-cyan-700">{describeSaving([monthly])}.</span>
              </p>
              <p>
                <span className="sr-only">Regular price </span>
                <s>{formatPrice(monthly)}</s>{" "}
                <span className="whitespace-nowrap font-bold text-(--primary-navy)">{formatPrice(perMonth)} a month,</span>{" "}
                <span className="whitespace-nowrap">{formatPrice(price)} billed annually.</span>
              </p>
            </>
          ) : (
            <p>12 months of service for the price of 11, billed annually.</p>
          )}
        </div>
      )}
    </div>
  );
}

export default YearlyNotice;
