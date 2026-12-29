import { LoaderCircle, Lock, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { industryPricing } from "../../data/industryPricing";
import type { IndustryItem } from "../../data/industries";
import { findSize, formatCents, formatChatbots, formatPrice, getPrices, type Coupon, type Quote, type Selection } from "../../utils/industryQuote";
import { Eyebrow } from "./CheckoutParts";

type OrderSummaryProps = {
  industry: IndustryItem;
  selection: Selection;
  quote: Quote;
  coupon?: Coupon;
  error?: string;
  isSending: boolean;
};

const line = (name: string, note: string, monthly: number) => (
  <div key={name} className="flex justify-between gap-4 text-[0.9375rem]">
    <p className="font-semibold text-slate-900">
      {name}
      <span className="mt-0.5 block text-[0.8125rem] font-normal text-slate-500">{note}</span>
    </p>
    <p className="whitespace-nowrap text-right text-slate-900">
      {formatPrice(monthly)}
      <span className="block text-[0.8125rem] text-slate-500">/month</span>
    </p>
  </div>
);

const row = (label: string, value: string, labelTone = "text-slate-500", valueTone = "text-slate-900") => (
  <div key={label} className="contents">
    <dt className={labelTone}>{label}</dt>
    <dd className={`whitespace-nowrap text-right ${valueTone}`}>{value}</dd>
  </div>
);

const monthlyRow = (label: string, cents: number) =>
  row(label, `${formatCents(cents)} per month incl. VAT`, "text-[0.8125rem] text-slate-500", "text-[0.8125rem] text-slate-900 max-[374px]:whitespace-normal");

function Totals({ quote, coupon }: { quote: Quote; coupon?: Coupon }) {
  const green = "text-green-700";
  const due = "border-t border-slate-200 pt-3 text-lg font-bold text-slate-900";
  const couponLabel = `${coupon?.label ?? `Coupon ${coupon?.code}`}${coupon?.percentOff ? ` (−${coupon.percentOff}%)` : ""}`;

  return (
    <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 text-[0.9375rem]">
      {row("One-time setup", formatCents(quote.setup))}
      {row("First month", formatCents(quote.solutionsMonthly + quote.addonsMonthly))}
      {quote.bundle > 0 && row(`All-three bundle (−${quote.bundlePercent}%)`, `−${formatCents(quote.bundle)}`, green, green)}
      {quote.discount > 0 && row(couponLabel, `−${formatCents(quote.discount)}`, green, green)}
      {row(`VAT (${industryPricing.vatPercent}%)`, formatCents(quote.vat))}
      {row("Due today", formatCents(quote.dueToday), due, due)}
      {monthlyRow("Then, from next month", quote.nextMonthly)}
      {quote.discountedMonths > 0 &&
        Number.isFinite(quote.discountedMonths) &&
        monthlyRow(`Then, from month ${quote.discountedMonths + 2}`, quote.laterMonthly)}
    </dl>
  );
}

function OrderSummary({ industry, selection, quote, coupon, error, isSending }: OrderSummaryProps) {
  const prices = getPrices(industry);
  const hasSolution = selection.solutions.length > 0;
  const ButtonIcon = isSending ? LoaderCircle : Lock;

  return (
    <div id="order-summary" className="rounded-3xl border border-slate-200 bg-white p-6 shadow-[0_1px_3px_rgba(0,0,0,0.06)] max-md:p-5 lg:sticky lg:top-[6.5rem]">
      <div className="flex items-center gap-3.5 border-b border-slate-200 pb-4">
        <img src={industry.image} alt="" width={56} height={56} className="h-14 w-14 shrink-0 rounded-[0.875rem] bg-slate-100 object-cover" />
        <div>
          <Eyebrow>{industry.title}</Eyebrow>
          <h2 id="order-summary-title" className="text-xl font-bold text-slate-900">Order summary</h2>
        </div>
      </div>

      <div aria-live="polite">
        <div className="grid gap-3 border-b border-slate-200 py-4">
          {hasSolution ? (
            <>
              {selection.solutions.map((position) => {
                const { setup, monthly, chatbots } = findSize(prices.solutions[position - 1].sizes, selection.chatbots);
                const note = `${chatbots ? `${formatChatbots(chatbots)} · ` : ""}Setup ${formatPrice(setup)} one-time`;
                return line(industry.solutions[position - 1].title, note, monthly);
              })}
              {selection.addons.map((position) => line(industry.addons[position - 1].title, "Add-on", prices.addons[position - 1]))}
            </>
          ) : (
            <p className="text-[0.9375rem] text-slate-500">Choose at least one solution to see your total.</p>
          )}
        </div>
        <div className="pb-2 pt-4">{hasSolution && <Totals quote={quote} coupon={coupon} />}</div>
      </div>

      {error && (
        <p role="alert" className="mt-1.5 text-sm font-medium leading-normal text-red-700">
          {error}{" "}
          <Link to="/contact" className="underline underline-offset-2">Contact our team</Link>
        </p>
      )}
      <button
        type="submit"
        disabled={isSending}
        className="mt-4 flex min-h-[3.25rem] w-full items-center justify-center gap-2 rounded-xl bg-(--primary-cyan) px-5 py-3.5 text-slate-950 shadow-[0_8px_18px_rgba(24,182,227,0.28)] transition enabled:hover:-translate-y-px enabled:hover:bg-(--primary-cyan-light) disabled:cursor-progress disabled:opacity-70 motion-reduce:transition-none"
      >
        <ButtonIcon className={`h-4 w-4 shrink-0 ${isSending ? "animate-spin motion-reduce:animate-none" : ""}`} aria-hidden="true" />
        <span className="font-bold">
          {isSending ? "Processing…" : hasSolution ? `Pay ${formatCents(quote.dueToday)}` : "Pay"}
        </span>
      </button>
      <p className="mt-3.5 flex gap-2 text-[0.8125rem] leading-normal text-slate-500">
        <ShieldCheck className="mt-[0.1rem] h-4 w-4 shrink-0 text-green-700" aria-hidden="true" />
        Prices exclude VAT until the total. You can change or add solutions later with your account manager.
      </p>
    </div>
  );
}

export default OrderSummary;
