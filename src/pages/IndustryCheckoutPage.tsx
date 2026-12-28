import { ArrowLeft } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import Breadcrumbs from "../components/Breadcrumbs";
import AddonOptions from "../components/checkout/AddonOptions";
import AfterPayment from "../components/checkout/AfterPayment";
import BillingBar from "../components/billing/BillingBar";
import { resultLinkClass, StepCard } from "../components/checkout/CheckoutParts";
import CustomerFields from "../components/checkout/CustomerFields";
import IncludedCard from "../components/checkout/IncludedCard";
import OrderSummary from "../components/checkout/OrderSummary";
import PaymentResult from "../components/checkout/PaymentResult";
import PhoneTotal from "../components/checkout/PhoneTotal";
import SolutionOptions from "../components/checkout/SolutionOptions";
import { phoneTitle } from "../components/industry/phone/headingSize";
import { industryPricing } from "../data/industryPricing";
import type { IndustryItem } from "../data/industries";
import { describeSaving, formatCents, type BillingCycle, type Coupon } from "../utils/billing";
import { findCustomerErrors, type Customer, type CustomerErrors } from "../utils/checkoutCustomer";
import { getPrices, quoteOrder, type Selection } from "../utils/industryQuote";
import { newOrderId, PaymentRequestError, postPayment } from "../utils/paymentApi";

const emptyCustomer: Customer = { email: "", fullName: "", company: "", phone: "", referralCode: "", couponCode: "" };

const noUpdates = () => () => {};

/** Finds "?solution=1,3" in the page address: the choices to start with. */
function readPositions(value: string | null, count: number) {
  const wanted = (value ?? "").split(",").map(Number);
  return Array.from({ length: count }, (_, index) => index + 1).filter((position) => wanted.includes(position));
}

const toggle = (positions: number[], position: number) =>
  positions.includes(position) ? positions.filter((item) => item !== position) : [...positions, position].sort();

function IndustryCheckoutPage({ industry }: { industry: IndustryItem }) {
  // The ready-made page has no "?…" part, so it is read only once the page is live.
  const isLive = useSyncExternalStore(noUpdates, () => true, () => false);
  const { search } = useLocation();
  const params = new URLSearchParams(isLive ? search : "");
  const sessionId = params.get("session_id");

  const [picked, setPicked] = useState<Selection>();
  const firstSelection: Selection = {
    solutions: readPositions(params.get("solution"), industry.solutions.length),
    addons: readPositions(params.get("addon"), industry.addons.length),
    chatbots: Number(params.get("chatbots")) || undefined,
    cycle: params.get("billing") === "yearly" ? "yearly" : "monthly",
  };
  const selection = picked ?? firstSelection;

  const [customer, setCustomer] = useState(emptyCustomer);
  const [errors, setErrors] = useState<CustomerErrors>({});
  const [solutionError, setSolutionError] = useState<string>();
  const [formError, setFormError] = useState<string>();
  const [coupon, setCoupon] = useState<Coupon>();
  const [isSending, setIsSending] = useState(false);
  const sending = useRef(false);
  const orderId = useRef("");
  const form = useRef<HTMLFormElement>(null);

  const quote = quoteOrder(industry, selection, coupon);
  const saving = selection.solutions.length
    ? describeSaving([quote.month / 100])
    : `${describeSaving(getPrices(industry).solutions.flatMap(({ sizes }) => sizes.map(({ monthly }) => monthly)))} per solution`;

  const finishSending = () => {
    sending.current = false;
    setIsSending(false);
  };

  // Coming back from Stripe with the Back button shows this page exactly as it was left.
  useEffect(() => {
    const onShow = (event: PageTransitionEvent) => event.persisted && finishSending();
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  /** Starts from the latest choices, not from those on screen: of two quick taps, neither may undo the other. */
  const changeSelection = (change: (current: Selection) => Partial<Selection>) => {
    setPicked((current = firstSelection) => ({ ...current, ...change(current) }));
    setFormError(undefined);
  };

  const toggleSolution = (position: number) => {
    // A solution sold in sizes starts at its first size each time it is ticked.
    const hasSizes = getPrices(industry).solutions[position - 1].sizes.length > 1;
    changeSelection(({ solutions, chatbots }) => ({
      solutions: toggle(solutions, position),
      chatbots: hasSizes ? undefined : chatbots,
    }));
    setSolutionError(undefined);
  };

  /** Picking a size also chooses the solution it belongs to. */
  const pickSize = (position: number, chatbots?: number) => {
    changeSelection(({ solutions }) => ({ solutions: solutions.includes(position) ? solutions : toggle(solutions, position), chatbots }));
    setSolutionError(undefined);
  };

  const toggleAddon = (position: number) => changeSelection(({ addons }) => ({ addons: toggle(addons, position) }));

  const changeCycle = (cycle: BillingCycle) => changeSelection(() => ({ cycle }));

  const changeField = (name: keyof Customer, value: string) => {
    const next = { ...customer, [name]: value };
    setCustomer(next);
    setFormError(undefined);
    if (name === "couponCode") {
      setCoupon(undefined);
      setErrors({ ...errors, couponCode: undefined });
    } else if (errors[name]) {
      setErrors({ ...errors, [name]: findCustomerErrors(trimmed(next))[name] });
    }
  };

  /** Asks the server what the code is worth. Returns nothing if it can't be used. */
  const checkCoupon = async (code: string) => {
    try {
      const found = await postPayment<Coupon>("coupon", { couponCode: code });
      // The code may have been edited while the answer was on its way.
      if (form.current?.couponCode.value.trim() !== code) return undefined;
      if (!quoteOrder(industry, selection, found).couponApplies && selection.solutions.length) {
        throw new PaymentRequestError("This order is below the minimum for this coupon code.");
      }
      setCoupon(found);
      setErrors((current) => ({ ...current, couponCode: undefined }));
      return found;
    } catch (error) {
      if (form.current?.couponCode.value.trim() === code) {
        setErrors((current) => ({ ...current, couponCode: (error as Error).message }));
      }
      return undefined;
    }
  };

  const leaveField = (name: keyof Customer) => {
    const values = trimmed(customer);
    if (!values[name] || sending.current) return;
    const error = findCustomerErrors(values)[name];
    if (error || name !== "couponCode") {
      setErrors({ ...errors, [name]: error });
    } else if (!coupon) {
      void checkCoupon(values.couponCode);
    }
  };

  const focusField = (name: string) => {
    const field = form.current?.elements.namedItem(name);
    const input = field instanceof RadioNodeList ? (field[0] as HTMLInputElement) : (field as HTMLInputElement | null);
    input?.focus();
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (sending.current) return;

    const values = trimmed(customer);
    const problems = findCustomerErrors(values);
    const missingSolution = selection.solutions.length ? undefined : "Choose at least one solution.";
    setFormError(undefined);
    setErrors(problems);
    setSolutionError(missingSolution);

    const firstProblem = missingSolution ? "solution" : Object.keys(problems)[0];
    if (firstProblem) {
      focusField(firstProblem);
      return;
    }

    sending.current = true;
    setIsSending(true);

    let discount = coupon;
    if (values.couponCode && !discount) {
      discount = await checkCoupon(values.couponCode);
      if (!discount) {
        finishSending();
        focusField("couponCode");
        return;
      }
    }

    orderId.current ||= newOrderId();

    try {
      const { url } = await postPayment<{ url: string }>("checkout", {
        orderId: orderId.current,
        industry: industry.slug,
        ...selection,
        customer: values,
        expectedTotal: quoteOrder(industry, selection, discount).dueToday,
      });
      window.location.assign(url);
    } catch (error) {
      const { message, field } = error as PaymentRequestError;
      finishSending();
      if (field && field in values) {
        setErrors({ [field]: message });
        focusField(field);
      } else {
        setFormError(message);
      }
    }
  };

  return (
    <div className="bg-white text-slate-900">
      {!(industryPricing.approved.solutions && industryPricing.approved.addons) && (
        <p role="note" className="border-b border-amber-300 bg-amber-100 px-4 py-2.5 text-center text-sm text-amber-900">
          {industryPricing.approved.solutions ? "Add-on prices" : "Prices"} on this page are placeholders. They must be confirmed before payments are taken.
        </p>
      )}

      <section className="relative overflow-hidden bg-(--primary-navy-dark) pb-16 pt-8 text-white max-md:pb-8 max-md:pt-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-[10%] -top-[40%] h-[38rem] w-[38rem] rounded-full bg-[radial-gradient(circle,rgba(34,211,238,0.18),transparent_65%)]"
        />
        <div className="ph-gutter relative mx-auto max-w-7xl px-6 md:px-12">
          <div className="mb-10 max-md:mb-5 flex flex-wrap items-center justify-between gap-3">
            <Breadcrumbs
              items={[
                { label: "Home", to: "/" },
                { label: "Services", to: "/services" },
                { label: "Industry-Specific AI", to: "/services/industry-specific" },
                { label: industry.title },
              ]}
              tone="light"
              compact
            />
            <Link to="/services/industry-specific" className="inline-flex items-center gap-1.5 rounded text-sm font-semibold text-slate-300 hover:text-white">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              All industries
            </Link>
          </div>
          <p className="mb-5 max-md:mb-3 inline-flex rounded-full border border-cyan-400/30 bg-cyan-400/10 px-4 py-1.5 text-xs font-bold uppercase tracking-[0.18em] text-cyan-300">
            Pricing
          </p>
          <h1 style={phoneTitle(`AI Solutions for ${industry.title}`)} className="ph-title text-[2rem] font-bold leading-[1.15] text-white sm:text-4xl sm:leading-[1.15] md:text-5xl md:leading-[1.15]">
            AI Solutions for {industry.title}
          </h1>
        </div>
      </section>

      <section aria-label="Checkout" className="bg-slate-50 pb-16 pt-12 max-md:pb-12 max-md:pt-6 md:pb-20 md:pt-16">
        <div className="mx-auto max-w-7xl px-6 max-md:px-4 md:px-12">
          {sessionId ? (
            <PaymentResult
              sessionId={sessionId}
              title={`${industry.title} AI solutions`}
              thanks="Thank you. Our team will contact you within one business day to start the discovery call."
            >
              <Link to="/services/industry-specific" className={resultLinkClass}>Back to all industries</Link>
              <Link to="/contact" className={resultLinkClass}>Contact our team</Link>
            </PaymentResult>
          ) : (
            <form ref={form} onSubmit={submit} noValidate>
              {params.has("cancelled") && (
                <p role="status" className="mb-6 rounded-2xl border border-slate-300 bg-white px-5 py-4 text-slate-700">
                  You left the payment page before paying. Nothing was charged, and your choices are still selected.
                </p>
              )}

              <div className="grid items-start gap-8 max-md:gap-4 lg:grid-cols-[minmax(0,1fr)_24rem]">
                <div className="grid min-w-0 gap-6 max-md:gap-4">
                  <BillingBar value={selection.cycle} onChange={changeCycle} saving={saving} />
                  <SolutionOptions industry={industry} selection={selection} onToggle={toggleSolution} onPickSize={pickSize} error={solutionError} />
                  <AddonOptions industry={industry} selected={selection.addons} cycle={selection.cycle} onToggle={toggleAddon} />
                  <StepCard step={3} title="Your details">
                    <CustomerFields customer={customer} errors={errors} onChange={changeField} onBlur={leaveField} />
                    <p className="mt-4 text-[0.8125rem] leading-[1.55] text-slate-500">
                      Card details are entered on Stripe&apos;s secure page. By continuing you agree to our{" "}
                      <a href="/terms" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">Terms</a> and{" "}
                      <a href="/privacy" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">Privacy Policy</a>.
                    </p>
                  </StepCard>
                </div>
                <aside aria-labelledby="order-summary-title" className="flex min-w-0 flex-col gap-5 self-stretch max-md:gap-4">
                  <IncludedCard />
                  <OrderSummary industry={industry} selection={selection} quote={quote} coupon={coupon} error={formError} isSending={isSending} onCycleChange={changeCycle} />
                </aside>
              </div>
              <PhoneTotal summary="order-summary" total={selection.solutions.length ? formatCents(quote.dueToday) : undefined} />
            </form>
          )}
        </div>
      </section>

      <AfterPayment industry={industry} />
    </div>
  );
}

function trimmed(customer: Customer) {
  return Object.fromEntries(Object.entries(customer).map(([name, value]) => [name, value.trim()])) as Customer;
}

export default IndustryCheckoutPage;
