import { ArrowLeft } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { useLocation } from "react-router-dom";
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
import Link from "../components/region/Link";
import { useCurrentRegion } from "../context/RegionContext";
import { industryPricing } from "../data/industryPricing";
import type { IndustryItem } from "../data/industries";
import { describeSaving, formatCents, type BillingCycle, type Coupon } from "../utils/billing";
import { findCustomerErrors, type Customer, type CustomerErrors } from "../utils/checkoutCustomer";
import { getPrices, quoteOrder, type Selection } from "../utils/industryQuote";
import { readLinkCodes } from "../utils/linkCodes";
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

/** What the server says about the typed referral code and coupon code. */
type CodesAnswer = { coupon?: Coupon; referral?: { valid: boolean; message: string; moveToCoupon?: boolean } };

type CodesResult = { ok: boolean; values: Customer; coupon?: Coupon; field?: keyof Customer };

const codesKey = ({ email, referralCode, couponCode }: Customer) => `${email}|${referralCode}|${couponCode}`.toUpperCase();

function IndustryCheckoutPage({ industry }: { industry: IndustryItem }) {
  // The ready-made page has no "?…" part, so it is read only once the page is live.
  const isLive = useSyncExternalStore(noUpdates, () => true, () => false);
  const { search } = useLocation();
  const region = useCurrentRegion();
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
  const [notes, setNotes] = useState<CustomerErrors>({});
  const [linkRead, setLinkRead] = useState(false);
  const [solutionError, setSolutionError] = useState<string>();
  const [formError, setFormError] = useState<string>();
  const [coupon, setCoupon] = useState<Coupon>();
  const [isSending, setIsSending] = useState(false);
  const sending = useRef(false);
  const orderId = useRef("");
  /** The email and codes the server was last asked about. */
  const checked = useRef("");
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
    if (name === "couponCode" || name === "referralCode") {
      // Either code changes what the other is worth, so both are checked again.
      checked.current = "";
      setCoupon(undefined);
      setNotes({});
      setErrors({ ...errors, couponCode: undefined, referralCode: undefined });
    } else if (errors[name]) {
      setErrors({ ...errors, [name]: findCustomerErrors(trimmed(next))[name] });
    }
  };

  /** The codes as they stand in the form right now: an answer for older ones is dropped. */
  const typedCodes = () =>
    `${form.current?.referralCode.value.trim()}|${form.current?.couponCode.value.trim()}`.toUpperCase();

  /** Asks the server who the referral code belongs to and what the codes take off. */
  const checkCodes = async (values: Customer): Promise<CodesResult> => {
    const { email, referralCode, couponCode } = values;
    const asked = `${referralCode}|${couponCode}`.toUpperCase();
    checked.current = codesKey(values);

    try {
      const found = await postPayment<CodesAnswer>("coupon", { email, referralCode, couponCode });
      // The codes may have been edited while the answer was on its way.
      if (typedCodes() !== asked) return { ok: false, values };

      // A coupon typed in the referral field belongs in the coupon field.
      if (found.referral?.moveToCoupon) {
        const moved = { ...values, referralCode: "", couponCode: referralCode };
        setCustomer((current) => ({ ...current, referralCode: "", couponCode: referralCode }));
        form.current!.referralCode.value = "";
        form.current!.couponCode.value = referralCode;
        return checkCodes(moved);
      }
      if (found.coupon && selection.solutions.length && !quoteOrder(industry, selection, found.coupon).couponApplies) {
        throw new PaymentRequestError("This order is below the minimum for this coupon code.");
      }

      const wrongReferral = found.referral && !found.referral.valid
        ? `${found.referral.message} Correct it, or clear the field to continue.`
        : undefined;
      setCoupon(found.coupon);
      setNotes({
        referralCode: found.referral?.valid ? found.referral.message : undefined,
        couponCode: couponCode && found.coupon ? `Coupon ${found.coupon.code} applied.` : undefined,
      });
      setErrors((current) => ({ ...current, couponCode: undefined, referralCode: wrongReferral }));
      return { ok: !wrongReferral, values, coupon: found.coupon, field: "referralCode" };
    } catch (error) {
      const field = (error as PaymentRequestError).field === "referralCode" ? "referralCode" : "couponCode";
      if (typedCodes() === asked) {
        setCoupon(undefined);
        setNotes({});
        setErrors((current) => ({ ...current, [field]: (error as Error).message }));
      }
      return { ok: false, values, field };
    }
  };

  // A partner's link fills the codes in: /payment/real-estate?ref=RES-10001&coupon=LAUNCH.
  if (isLive && !linkRead) {
    setLinkRead(true);
    const linked = readLinkCodes(search);
    if (linked.referralCode || linked.couponCode) setCustomer({ ...customer, ...linked });
  }
  useEffect(() => {
    if (!linkRead || sessionId) return;
    const values = trimmed({ ...emptyCustomer, ...readLinkCodes(window.location.search) });
    if (values.referralCode || values.couponCode) void checkCodes(values);
    // Only once, when the page has read its address.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linkRead]);

  const leaveField = (name: keyof Customer) => {
    const values = trimmed(customer);
    if (sending.current) return;
    const problems = findCustomerErrors(values);
    const isCode = name === "referralCode" || name === "couponCode";

    if (values[name] && (problems[name] || !isCode)) setErrors({ ...errors, [name]: problems[name] });
    // The codes are checked as soon as one is typed, and again when the email changes:
    // some coupons are made for one customer.
    if (
      (isCode || name === "email") &&
      (values.referralCode || values.couponCode) &&
      !problems.referralCode &&
      !problems.couponCode &&
      checked.current !== codesKey(values)
    ) {
      void checkCodes(values);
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

    let values = trimmed(customer);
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

    // The codes are checked again at the last moment, so the total sent is the one that will be charged.
    let discount: Coupon | undefined;
    if (values.couponCode || values.referralCode) {
      const result = await checkCodes(values);
      if (!result.ok) {
        finishSending();
        focusField(result.field ?? "couponCode");
        return;
      }
      ({ values, coupon: discount } = result);
    }

    orderId.current ||= newOrderId();

    try {
      const { url } = await postPayment<{ url: string }>("checkout", {
        orderId: orderId.current,
        industry: industry.slug,
        ...selection,
        customer: values,
        expectedTotal: quoteOrder(industry, selection, discount).dueToday,
        region: region.slug,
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
                    <CustomerFields customer={customer} errors={errors} notes={notes} onChange={changeField} onBlur={leaveField} />
                    <p className="mt-4 text-[0.8125rem] leading-[1.55] text-slate-500">
                      Card details are entered on Stripe&apos;s secure page. By continuing you agree to our{" "}
                      <Link to="/terms" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">Terms</Link> and{" "}
                      <Link to="/privacy" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">Privacy Policy</Link>.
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
