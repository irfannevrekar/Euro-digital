import { LoaderCircle, Lock, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { industryPricing } from "../../data/industryPricing";
import type { IndustryItem } from "../../data/industries";
import { describeRenewal, formatCents, formatPrice, intervalOf, priceSubscription, type BillingCycle, type Coupon, type Quote } from "../../utils/billing";
import { findSize, formatChatbots, getPrices, type Selection } from "../../utils/industryQuote";
import BillingToggle from "../billing/BillingToggle";
import OrderTotals from "../billing/OrderTotals";
import YearlyNotice from "../billing/YearlyNotice";
import { Eyebrow } from "./CheckoutParts";

type OrderSummaryProps = {
  industry: IndustryItem;
  selection: Selection;
  quote: Quote;
  coupon?: Coupon;
  error?: string;
  isSending: boolean;
  onCycleChange: (cycle: BillingCycle) => void;
};

const line = (name: string, note: string, monthly: number, cycle: BillingCycle) => {
  const { price, regular } = priceSubscription(monthly, cycle);

  return (
    <div key={name} className="flex justify-between gap-4 text-[0.9375rem]">
      <p className="font-semibold text-slate-900">
        {name}
        <span className="mt-0.5 block text-[0.8125rem] font-normal text-slate-500">{note}</span>
      </p>
      <p className="whitespace-nowrap text-right text-slate-900">
        {regular > price && <s className="mr-1.5 text-[0.8125rem] text-slate-500">{formatPrice(regular)}</s>}
        {formatPrice(price)}
        <span className="block text-[0.8125rem] text-slate-500">/{intervalOf(cycle)}</span>
      </p>
    </div>
  );
};

function OrderSummary({ industry, selection, quote, coupon, error, isSending, onCycleChange }: OrderSummaryProps) {
  const prices = getPrices(industry);
  const { cycle } = selection;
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

      <BillingToggle value={cycle} onChange={onCycleChange} compact className="mt-7" />
      <YearlyNotice cycle={cycle} monthly={quote.month / 100} className="pt-3" />

      <div aria-live="polite">
        <div className="grid gap-3 border-b border-slate-200 py-4">
          {hasSolution ? (
            <>
              {selection.solutions.map((position) => {
                const { setup, monthly, chatbots } = findSize(prices.solutions[position - 1].sizes, selection.chatbots);
                const note = `${chatbots ? `${formatChatbots(chatbots)} · ` : ""}Setup ${formatPrice(setup)} one-time`;
                return line(industry.solutions[position - 1].title, note, monthly, cycle);
              })}
              {selection.addons.map((position) => line(industry.addons[position - 1].title, "Add-on", prices.addons[position - 1], cycle))}
            </>
          ) : (
            <p className="text-[0.9375rem] text-slate-500">Choose at least one solution to see your total.</p>
          )}
        </div>
        {hasSolution && (
          <div className="pb-2 pt-4">
            <OrderTotals quote={quote} coupon={coupon} bundlePercent={industryPricing.bundle.percent} />
            <p className="mt-2 text-[0.8125rem] leading-normal text-slate-500">{describeRenewal(quote)}</p>
          </div>
        )}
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
        Prices exclude VAT, which is added at checkout if due. You can change or add solutions later with your account manager.
      </p>
    </div>
  );
}

export default OrderSummary;
