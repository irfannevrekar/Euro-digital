import { formatCents, type Coupon, type Quote } from "../../utils/billing";

type OrderTotalsProps = {
  quote: Quote;
  coupon?: Coupon;
  setupLabel?: string;
  bundlePercent?: number;
  /** Shown in place of an amount while no VAT is added. */
  noVat?: string;
  /** False when nothing at all follows today's payment. */
  hasNextPayment?: boolean;
};

const green = "text-green-700";
const small = "text-[0.8125rem]";
const due = "border-t border-slate-200 pt-3 text-lg font-bold text-slate-900";

const row = (label: string, value: string, labelTone = "text-slate-500", valueTone = "text-slate-900", folds = false) => (
  <div key={label} className="contents" data-folds={folds || undefined}>
    <dt className={labelTone}>{label}</dt>
    <dd className={`whitespace-nowrap text-right tabular-nums ${valueTone}`}>{value}</dd>
  </div>
);

/** From the billing cycle down to today's total and the next payment, on the payment pages and in the popup. */
function OrderTotals({ quote, coupon, setupLabel = "One-time setup", bundlePercent, noVat = "Not charged", hasNextPayment = true }: OrderTotalsProps) {
  const { interval, vatPercent, discountedPayments } = quote;
  const isYearly = quote.cycle === "yearly";
  const couponLabel = `Coupon ${coupon?.code}${coupon?.percentOff ? ` (−${coupon.percentOff}%)` : ""}`;
  const later = (label: string, cents: number) =>
    row(label, `${formatCents(cents)} per ${interval}${vatPercent ? " incl. VAT" : ""}`, `${small} text-slate-500`, `${small} text-slate-900 max-[374px]:whitespace-normal`);

  return (
    <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 text-[0.9375rem]">
      {hasNextPayment && row("Billing", isYearly ? "Yearly" : "Monthly")}
      {quote.setup > 0 && row(setupLabel, formatCents(quote.setup))}
      {quote.regularSubscription > 0 && row(isYearly ? "12 months" : "First month", formatCents(quote.regularSubscription), undefined, undefined, true)}
      {quote.yearlySaving > 0 && row("1 month free", `−${formatCents(quote.yearlySaving)}`, green, green)}
      {quote.bundle > 0 && row(`All-three bundle (−${bundlePercent}%)`, `−${formatCents(quote.bundle)}`, green, green)}
      {quote.discount > 0 && row(couponLabel, `−${formatCents(quote.discount)}`, green, green)}
      {row(vatPercent ? `VAT (${vatPercent}%)` : "VAT", vatPercent ? formatCents(quote.vat) : noVat)}
      {row("Due today", formatCents(quote.dueToday), due, due)}
      {hasNextPayment && later(isYearly ? "Next payment, in 12 months" : "Next payment, in 1 month", quote.nextPayment)}
      {hasNextPayment && discountedPayments > 0 && Number.isFinite(discountedPayments) && later(`From ${interval} ${discountedPayments + 2}`, quote.laterPayment)}
    </dl>
  );
}

export default OrderTotals;
