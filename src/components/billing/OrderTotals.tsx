import { formatCents, type Coupon, type Quote } from "../../utils/billing";

type OrderTotalsProps = {
  quote: Quote;
  coupon?: Coupon;
  setupLabel?: string;
  bundlePercent?: number;
  /** False when nothing at all follows today's payment. */
  hasNextPayment?: boolean;
};

const green = { className: "text-green-700!", labelTone: "" };

type RowOptions = { className?: string; labelTone?: string; folds?: boolean };

/** Each row divides its own width, so that a long value in one never breaks the label of another. */
const row = (label: string, value: string, { className = "", labelTone = "text-slate-500", folds }: RowOptions = {}) => (
  <div key={label} className={`flex items-baseline justify-between gap-4 text-slate-900 ${className}`} data-folds={folds}>
    <dt className={labelTone}>{label}</dt>
    <dd className="whitespace-nowrap text-right tabular-nums">{value}</dd>
  </div>
);

/** From the billing cycle down to today's total and the next payment, on the payment pages and in the popup.
    The amounts are before VAT, which Stripe adds. */
function OrderTotals({ quote, coupon, setupLabel = "One-time setup", bundlePercent, hasNextPayment = true }: OrderTotalsProps) {
  const { interval, discountedPayments } = quote;
  const isYearly = quote.cycle === "yearly";
  const couponLabel = `${coupon?.label ?? `Coupon ${coupon?.code}`}${coupon?.percentOff ? ` (−${coupon.percentOff}%)` : ""}`;
  const later = (label: string, cents: number) => row(label, `${formatCents(cents)} per ${interval}`, { className: "text-[0.8125rem]" });

  return (
    <dl className="grid gap-y-2 text-[0.9375rem]">
      {hasNextPayment && row("Billing", isYearly ? "Yearly (12 months)" : "Monthly")}
      {quote.setup > 0 && row(setupLabel, formatCents(quote.setup))}
      {quote.regularSubscription > 0 && row("Recurring fee", formatCents(quote.regularSubscription), { folds: true })}
      {quote.yearlySaving > 0 && row("1 month free", `−${formatCents(quote.yearlySaving)}`, green)}
      {quote.bundle > 0 && row(`All-three bundle (−${bundlePercent}%)`, `−${formatCents(quote.bundle)}`, green)}
      {quote.discount > 0 && row(couponLabel, `−${formatCents(quote.discount)}`, green)}
      {row("VAT", "Added at checkout if due")}
      {row("Due today", formatCents(quote.dueToday), { className: "border-t border-slate-200 pt-3 text-lg font-bold", labelTone: "" })}
      {hasNextPayment && later(isYearly ? "Next payment, in 12 months" : "Next payment, in 1 month", quote.nextPayment)}
      {hasNextPayment && discountedPayments > 0 && Number.isFinite(discountedPayments) && later(`From ${interval} ${discountedPayments + 2}`, quote.laterPayment)}
    </dl>
  );
}

export default OrderTotals;
