import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FocusEvent,
  type FormEvent,
  type InputHTMLAttributes,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useRegionPage } from "../context/RegionContext";
import { X } from "lucide-react";
import { openPaymentModal, PAYMENT_MODAL_EVENT, type PaymentRequest } from "../constants/payment";
import { getPlan, isPlanId, type Plan } from "../data/plans";
import { CURRENCY, describeRenewal, formatPrice, priceSubscription, type BillingCycle, type Coupon, type Quote } from "../utils/billing";
import type { Customer } from "../utils/checkoutCustomer";
import { readLinkCodes } from "../utils/linkCodes";
import { newOrderId, PaymentRequestError, postPayment } from "../utils/paymentApi";
import { quotePlan } from "../utils/planQuote";
import BillingToggle from "./billing/BillingToggle";
import OrderTotals from "./billing/OrderTotals";
import { setBillingCycle, useBillingCycle } from "./billing/useBillingCycle";
import { SubscriptionPrice } from "./billing/SubscriptionPrice";
import YearlyNotice from "./billing/YearlyNotice";
import { CheckBox, resultLinkClass } from "./checkout/CheckoutParts";
import PaymentResult from "./checkout/PaymentResult";
import Link from "./region/Link";

type FieldName = "email" | "name" | "company" | "mobile" | "referral" | "coupon";
type Notes = Partial<Record<FieldName, string>>;

/** Shown under a code from the first letter typed until the answer is in. */
const CHECKING = "Checking…";
/** How long after the last letter a code is looked up. */
const TYPING_PAUSE = 500;

/** What api/payment calls each field. */
const customerFields: Partial<Record<keyof Customer, FieldName>> = {
  email: "email",
  fullName: "name",
  company: "company",
  phone: "mobile",
  referralCode: "referral",
  couponCode: "coupon",
};

const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

/** The form as api/payment takes it. */
const readCustomer = (form: HTMLFormElement) => {
  const value = readForm(form);
  return Object.fromEntries(Object.entries(customerFields).map(([name, field]) => [name, value(field)])) as Customer;
};

const codesKey = ({ email, referralCode, couponCode }: Customer) => `${email}|${referralCode}|${couponCode}`.toUpperCase();
const checkingNotes = ({ referralCode, couponCode }: Customer): Notes => ({
  referral: referralCode ? CHECKING : undefined,
  coupon: couponCode ? CHECKING : undefined,
});

/** What the server says about the typed referral code and coupon code. */
type CodesAnswer = { coupon?: Coupon; referral?: { valid: boolean; message: string; moveToCoupon?: boolean } };

/** What came of it: go on or not, the discount, and the field to point at. */
type CodesResult = { ok: boolean; coupon?: Coupon; field?: FieldName };

function readForm(form: HTMLFormElement) {
  const data = new FormData(form);
  return (name: FieldName) => String(data.get(name) ?? "").trim();
}

function findErrors(form: HTMLFormElement): Notes {
  const value = readForm(form);
  const digits = value("mobile").replace(/\D/g, "").length;
  const errors: Notes = {};

  if (!isEmail(value("email"))) {
    errors.email = "Enter a valid email address.";
  }
  if (value("name").length < 2) {
    errors.name = "Enter your full name.";
  }
  if (digits < 7 || digits > 15) {
    errors.mobile =
      "Enter your mobile number with the country code, for example +971 50 123 4567.";
  }
  return errors;
}

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  name: FieldName;
  label: string;
  error?: string;
  note?: string;
  /** Good news under the field: who referred the customer, the coupon that was applied. */
  good?: string;
};

function Field({ name, label, error, note, good, ...input }: FieldProps) {
  const id = `payment-${name}`;
  const message = error ?? good ?? note;

  return (
    <div className="grid min-w-0 content-start gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-slate-900">
        {label}
        {!input.required && <span className="font-normal text-slate-500"> (optional)</span>}
      </label>
      <input
        {...input}
        id={id}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={`${id}-note`}
        className="min-h-[2.875rem] w-full rounded-[0.625rem] bg-white px-3.5 py-2.5 text-base text-slate-900 ring-1 ring-inset ring-slate-300 transition-shadow placeholder:text-slate-400 outline-none! focus:ring-2 focus:ring-cyan-700 aria-invalid:ring-2 aria-invalid:ring-red-700"
      />
      <p
        id={`${id}-note`}
        aria-live="polite"
        className={`text-[0.8125rem] leading-[1.45] empty:hidden ${error ? "text-red-700" : good ? "font-medium text-green-700" : "text-slate-500"}`}
      >
        {message}
      </p>
    </div>
  );
}

type SummaryProps = {
  plan: Plan;
  cycle: BillingCycle;
  withAddon: boolean;
  onAddonChange: (withAddon: boolean) => void;
  quote: Quote;
  coupon?: Coupon;
};

function Summary({ plan, cycle, withAddon, onAddonChange, quote, coupon }: SummaryProps) {
  const { addon, monthly, setup, separateFee } = plan;
  const hasSubscription = Boolean(monthly) || withAddon;

  return (
    <>
      {addon && (
        <label className={`grid cursor-pointer grid-cols-[auto_1fr_auto] items-start gap-3 rounded-xl border-[1.5px] bg-white px-3.5 py-3 transition-colors motion-reduce:transition-none ${withAddon ? "border-cyan-700" : "border-slate-200 hover:border-slate-400"}`}>
          <CheckBox name="addon" checked={withAddon} onChange={() => onAddonChange(!withAddon)} labelledBy="payment-addon-name" describedBy="payment-addon-price" />
          <span id="payment-addon-name" className="text-sm font-semibold leading-snug text-slate-900">
            {addon.name}
            <span className="block font-normal text-slate-500">
              Optional recurring add-on{cycle === "yearly" && !withAddon && `, ${formatPrice(priceSubscription(addon.monthly, cycle).price)} billed annually`}
            </span>
          </span>
          <span id="payment-addon-price" className="text-right text-sm font-bold leading-snug text-slate-900">
            <SubscriptionPrice monthly={addon.monthly} cycle={cycle} />
            <span className="block font-normal text-slate-500">/month</span>
          </span>
        </label>
      )}
      {hasSubscription && (
        <div>
          <BillingToggle value={cycle} onChange={setBillingCycle} compact className="mt-3" />
          <YearlyNotice cycle={cycle} monthly={quote.month / 100} className="pt-2.5" />
        </div>
      )}
      <div className="mt-1">
        <OrderTotals quote={quote} coupon={coupon} setupLabel={setup?.label} hasNextPayment={hasSubscription} />
      </div>
      <div className="mt-1 grid gap-1 text-[0.8125rem] leading-normal text-slate-500">
        <p>{hasSubscription ? describeRenewal(quote, setup?.label) : "One-time payment. This card is not charged again."}</p>
        {separateFee && <p>{separateFee} is charged separately and is not part of this payment.</p>}
      </div>
    </>
  );
}

type PaymentDialogProps = {
  titleId: string;
  /** Changes when the popup should open again. */
  openFor: unknown;
  onClosed?: () => void;
  children: ReactNode;
};

const closeDialog = (event: MouseEvent) => event.currentTarget.closest("dialog")?.close();

/** The popup itself: opens over the page, keeps the page behind it still, and closes on a press outside it. */
function PaymentDialog({ titleId, openFor, onClosed, children }: PaymentDialogProps) {
  const { pathname } = useLocation();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedOutside = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || dialog.open) return;

    // The padding takes the scrollbar's place, so nothing shifts.
    const page = document.documentElement;
    const scrollbar = window.innerWidth - page.clientWidth;
    const unlock = () => {
      page.style.overflow = "";
      document.body.style.paddingRight = "";
    };
    const onClose = () => {
      if (!dialog.open) unlock();
    };

    page.style.overflow = "hidden";
    document.body.style.paddingRight = `${scrollbar}px`;
    dialog.showModal();
    dialog.addEventListener("close", onClose);
    return () => {
      dialog.removeEventListener("close", onClose);
      unlock();
    };
  }, [openFor]);

  useEffect(() => {
    const dialog = dialogRef.current;
    return () => dialog?.close();
  }, [pathname, openFor]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={() => !dialogRef.current?.open && onClosed?.()}
      onPointerDown={(event: PointerEvent) => {
        pressedOutside.current = event.target === dialogRef.current;
      }}
      onClick={(event) => {
        if (pressedOutside.current && event.target === dialogRef.current) closeDialog(event);
      }}
      className="m-auto max-h-[min(46rem,calc(100dvh-2rem))] w-[min(56rem,calc(100vw-2rem))] max-w-none translate-y-3 scale-[0.98] overflow-hidden rounded-[1.25rem] bg-white text-slate-900 opacity-0 shadow-[0_24px_64px_rgba(11,21,56,0.28),0_2px_8px_rgba(11,21,56,0.12)] transition-[opacity,translate,scale,overlay,display] transition-discrete duration-200 ease-out backdrop:bg-[#0b1538]/55 open:flex open:translate-y-0 open:scale-100 open:opacity-100 motion-reduce:transition-none starting:open:translate-y-3 starting:open:scale-[0.98] starting:open:opacity-0 max-sm:h-dvh max-sm:max-h-none max-sm:w-screen max-sm:rounded-none"
    >
      {children}
    </dialog>
  );
}

/** Shown when Stripe sends a customer back to the page of the plan they paid for. */
function PlanPaymentResult({ sessionId }: { sessionId: string }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();

  return (
    <PaymentDialog titleId="payment-result" openFor={sessionId} onClosed={() => navigate(pathname, { replace: true, preventScrollReset: true })}>
      <div id="payment-result" aria-label="Your payment" className="w-full overflow-y-auto p-5 sm:p-8">
        <PaymentResult sessionId={sessionId} title="EuroDigital" thanks="Thank you. Our team will contact you to get you started.">
          <button type="button" onClick={closeDialog} className={`${resultLinkClass} cursor-pointer`}>Back to the page</button>
          <Link to="/contact" className={resultLinkClass}>Contact our team</Link>
        </PaymentResult>
      </div>
    </PaymentDialog>
  );
}

const noUpdates = () => () => {};

/** The payment popup. Any "Buy now" link opens it through usePaymentLink(). */
function PaymentModal() {
  const { pathname, search } = useLocation();
  const { region, path } = useRegionPage();
  const navigate = useNavigate();
  // The ready-made page has no "?…" part, so it is read only once the page is live.
  const isLive = useSyncExternalStore(noUpdates, () => true, () => false);
  const cycle = useBillingCycle();
  const opening = useRef(false);
  const failTimer = useRef(0);
  const orderId = useRef("");
  const formRef = useRef<HTMLFormElement>(null);
  /** The email and codes the server was last asked about. */
  const asked = useRef("");
  const typingTimer = useRef(0);
  /** The last answer about the codes, and what it was an answer to. */
  const answered = useRef<{ key: string; result: CodesResult } | null>(null);
  const [request, setRequest] = useState<PaymentRequest | null>(null);
  const [withAddon, setWithAddon] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Notes>({});
  const [goodNotes, setGoodNotes] = useState<Notes>({});
  const [checking, setChecking] = useState<Notes>({});
  const [coupon, setCoupon] = useState<Coupon>();
  const [problem, setProblem] = useState("");

  const reset = useCallback(() => {
    window.clearTimeout(failTimer.current);
    opening.current = false;
    setBusy(false);
    setErrors({});
    setProblem("");
  }, []);

  useEffect(() => {
    const open = (event: Event) => {
      const { detail } = event as CustomEvent<PaymentRequest>;
      reset();
      setRequest(detail);
      setWithAddon(detail.withAddon ?? false);
    };

    window.addEventListener(PAYMENT_MODAL_EVENT, open);
    // Back from Stripe with the browser's Back button: the popup must be usable again.
    window.addEventListener("pageshow", reset);
    return () => {
      window.removeEventListener(PAYMENT_MODAL_EVENT, open);
      window.removeEventListener("pageshow", reset);
      window.clearTimeout(failTimer.current);
      window.clearTimeout(typingTimer.current);
    };
  }, [reset]);

  /** Asks the server who the referral code belongs to and what the codes take off. */
  const checkCodes = async (form: HTMLFormElement): Promise<CodesResult> => {
    window.clearTimeout(typingTimer.current);
    const values = readCustomer(form);
    if (!values.referralCode && !values.couponCode) {
      setChecking({});
      return { ok: true };
    }
    const key = codesKey(values);
    asked.current = key;
    setChecking(checkingNotes(values));

    try {
      const found = await postPayment<CodesAnswer>("coupon", {
        email: isEmail(values.email) ? values.email : "",
        referralCode: values.referralCode,
        couponCode: values.couponCode,
        currency: CURRENCY.toLowerCase(),
      });
      // The form may have been edited while the answer was on its way.
      if (codesKey(readCustomer(form)) !== key) return { ok: false };

      // A coupon typed in the referral field belongs in the coupon field.
      if (found.referral?.moveToCoupon) {
        (form.elements.namedItem("coupon") as HTMLInputElement).value = values.referralCode;
        (form.elements.namedItem("referral") as HTMLInputElement).value = "";
        return checkCodes(form);
      }

      const wrongReferral = found.referral && !found.referral.valid
        ? `${found.referral.message} Correct it, or clear the field to continue.`
        : undefined;
      setCoupon(found.coupon);
      setGoodNotes({
        referral: found.referral?.valid ? found.referral.message : undefined,
        coupon: values.couponCode && found.coupon ? `Coupon ${found.coupon.code} applied.` : undefined,
      });
      setErrors((current) => ({ ...current, coupon: undefined, referral: wrongReferral }));
      setChecking({});
      const result: CodesResult = { ok: !wrongReferral, coupon: found.coupon, field: "referral" };
      answered.current = { key, result };
      return result;
    } catch (error) {
      const field = customerFields[(error as PaymentRequestError).field as keyof Customer] === "referral" ? "referral" : "coupon";
      if (codesKey(readCustomer(form)) === key) {
        setChecking({});
        setCoupon(undefined);
        setGoodNotes({});
        setErrors((current) => ({ ...current, [field]: (error as Error).message }));
      }
      return { ok: false, field };
    }
  };

  // Each time the popup opens, the codes in it are checked again. The first time, a partner's
  // link has filled them in: /services/ai-agent-talk-time?ref=RES-10001.
  useEffect(() => {
    asked.current = "";
    answered.current = null;
    orderId.current = "";
    window.clearTimeout(typingTimer.current);
    setCoupon(undefined);
    setGoodNotes({});
    setChecking({});
    if (request && formRef.current) void checkCodes(formRef.current);
    // Only when another plan is opened.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request]);

  // The page address names a plan: either a "Buy now" link was opened in a new tab, or the customer is
  // back from Stripe without paying and sees the same choices again.
  useEffect(() => {
    const params = new URLSearchParams(search);
    const plan = params.get("plan");
    if (!isPlanId(plan)) return;
    setBillingCycle(params.get("billing") === "yearly" ? "yearly" : "monthly");
    openPaymentModal({
      plan,
      withAddon: params.has("addon"),
      message: params.has("cancelled") ? "You left the payment page before paying. Nothing was charged." : undefined,
    });
    navigate(pathname, { replace: true, preventScrollReset: true });
  }, [search, pathname, navigate]);

  // The payment pages under /payment show the result themselves.
  const sessionId = isLive && !path.startsWith("/payment/") ? new URLSearchParams(search).get("session_id") : null;
  if (sessionId) return <PlanPaymentResult sessionId={sessionId} />;
  if (!request) return null;

  const plan = getPlan(request.plan);
  const hasSubscription = Boolean(plan.monthly) || withAddon;
  // A payment link knows only its plan by the month, without the add-on. Everything else is opened by
  // api/payment, which also takes over the monthly plans once it has a Stripe key.
  const link = !hasSubscription || (cycle === "monthly" && !withAddon && !__STRIPE_READY__) ? plan.link : undefined;
  const quote = quotePlan(request.plan, cycle, withAddon, coupon);
  const linked = readLinkCodes(search);

  const clearError = (event: FormEvent<HTMLFormElement>) => {
    const { name } = event.target as HTMLInputElement;
    setErrors((current) => ({ ...current, [name]: undefined }));
    if (name !== "referral" && name !== "coupon") return;

    // Either code changes what the other is worth, so both are checked again: a moment after
    // the last letter, without waiting for the customer to leave the field.
    const form = event.currentTarget;
    asked.current = "";
    answered.current = null;
    setCoupon(undefined);
    setGoodNotes({});
    setErrors((current) => ({ ...current, referral: undefined, coupon: undefined }));
    setChecking(checkingNotes(readCustomer(form)));
    window.clearTimeout(typingTimer.current);
    typingTimer.current = window.setTimeout(() => {
      if (!opening.current) void checkCodes(form);
    }, TYPING_PAUSE);
  };

  /** Leaving a code checks it at once. So does a changed email: some coupons are made for one customer. */
  const leaveField = (event: FocusEvent<HTMLFormElement>) => {
    const { name } = event.target as unknown as HTMLInputElement;
    const form = event.currentTarget;
    if (opening.current || !["referral", "coupon", "email"].includes(name)) return;
    if (asked.current !== codesKey(readCustomer(form))) void checkCodes(form);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (opening.current) return;

    const form = event.currentTarget;
    const showErrors = (found: Notes) => {
      const firstWrong = Object.keys(found)[0];
      setErrors(found);
      if (firstWrong) (form.elements.namedItem(firstWrong) as HTMLInputElement).focus();
      return Boolean(firstWrong);
    };
    setProblem("");
    if (showErrors(findErrors(form))) return;

    const failed = () => {
      reset();
      setProblem("The payment page could not be opened. Check your connection and try again.");
    };
    if (!navigator.onLine) {
      failed();
      return;
    }

    opening.current = true;
    setBusy(true);

    // Codes already answered for are not asked about again: api/payment settles them itself and
    // refuses the order if the total it finds differs from the one shown here.
    window.clearTimeout(typingTimer.current);
    const customer = readCustomer(form);
    const codes = answered.current?.key === codesKey(customer) ? answered.current.result : await checkCodes(form);
    if (!codes.ok) {
      opening.current = false;
      setBusy(false);
      (form.elements.namedItem(codes.field ?? "coupon") as HTMLInputElement).focus();
      return;
    }
    const total = quotePlan(request.plan, cycle, withAddon, codes.coupon);
    if (codes.coupon && !total.couponApplies) {
      reset();
      showErrors({ coupon: "This plan is below the minimum for this coupon code." });
      return;
    }

    // The same number goes with every try from this popup, so an order is only ever opened once.
    orderId.current ||= newOrderId();
    let url: string;
    try {
      // A plan that goes to its payment link is opened by api/payment/plan: the link's own payment,
      // with the discount and with who referred the customer. Everything else by api/payment/checkout.
      const answer = link
        ? await postPayment<{ url: string }>("plan", { orderId: orderId.current, plan: request.plan, customer, expectedToday: total.dueToday, page: pathname })
        : await postPayment<{ url: string }>("checkout", { orderId: orderId.current, plan: request.plan, cycle, withAddon, customer, expectedTotal: total.dueToday, region: region.slug });
      url = answer.url;
    } catch (error) {
      const { message, field, status } = error as PaymentRequestError;
      const wrong = customerFields[field as keyof Customer];
      if (link && !wrong && total.discount === 0 && (status === undefined || status === 502)) {
        // The payment service is away and no discount is owed: the plan's Stripe link takes the same payment.
        url = link;
      } else {
        reset();
        if (wrong) showErrors({ [wrong]: message });
        else setProblem(message);
        return;
      }
    }

    failTimer.current = window.setTimeout(failed, 20000);
    window.location.assign(url);
  };

  return (
    <PaymentDialog titleId="payment-title" openFor={request}>
      <form ref={formRef} noValidate onSubmit={submit} onInput={clearError} onBlur={leaveField} className="flex min-h-0 w-full flex-col">
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-200 px-5 pb-3.5 pt-4 sm:px-6 sm:pb-4 sm:pt-5">
          <div className="min-w-0">
            <p className="mb-0.5 text-xs font-bold uppercase tracking-[0.14em] text-blue-700">
              {plan.category}
            </p>
            <h2
              id="payment-title"
              className="text-xl font-bold leading-tight tracking-[-0.01em] text-[var(--primary-navy-dark)] [overflow-wrap:anywhere]"
            >
              {plan.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={closeDialog}
            aria-label="Close"
            className="-mr-3 -mt-2 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>

        <div className="grid min-h-0 gap-6 overflow-y-auto overscroll-contain px-5 pb-5 pt-4 sm:px-6 sm:pb-6 sm:pt-5 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] md:items-start md:gap-8">
          <div className="grid min-w-0 gap-3.5">
            {request.message && (
              <p role="status" className="rounded-[0.625rem] px-3.5 py-3 text-sm leading-normal text-slate-700 ring-1 ring-inset ring-slate-300">
                {request.message}
              </p>
            )}
            <Field name="email" label="Email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} maxLength={200} required error={errors.email} />
            <Field name="name" label="Full name" type="text" autoComplete="name" maxLength={120} required error={errors.name} />
            <Field name="company" label="Company" type="text" autoComplete="organization" maxLength={120} />
            <Field name="mobile" label="Mobile number" type="tel" inputMode="tel" autoComplete="tel" maxLength={40} placeholder="+971 50 123 4567" required error={errors.mobile} />
            <div className="grid gap-3.5 border-t border-slate-200 pt-3.5 min-[420px]:grid-cols-2">
              <Field name="referral" label="Referral code" type="text" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={40} defaultValue={linked.referralCode} error={errors.referral} good={goodNotes.referral} note={checking.referral} />
              <Field name="coupon" label="Coupon code" type="text" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={40} defaultValue={linked.couponCode} error={errors.coupon} good={goodNotes.coupon} note={checking.coupon} />
            </div>
          </div>

          <section aria-label="Your payment" className="grid min-w-0 gap-3.5 md:sticky md:top-0">
            <div className="grid gap-2 rounded-[0.875rem] bg-slate-50 px-[1.125rem] py-4 text-[0.9375rem] ring-1 ring-inset ring-slate-200">
              <Summary
                plan={plan}
                cycle={cycle}
                withAddon={withAddon}
                onAddonChange={setWithAddon}
                quote={quote}
                coupon={coupon}
              />
            </div>
            <p role="alert" className="rounded-[0.625rem] bg-red-50 px-3.5 py-3 text-sm leading-normal text-red-800 empty:hidden">
              {problem}
            </p>
            <button
              type="submit"
              disabled={busy}
              className="flex min-h-12 w-full cursor-pointer items-center justify-center rounded-xl bg-[var(--primary-cyan)] px-5 py-3 text-slate-950 shadow-[0_8px_18px_rgba(24,182,227,0.28)] transition-colors hover:bg-[var(--primary-cyan-light)] disabled:cursor-default disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none"
            >
              <span className="font-bold">{busy ? "Opening Stripe…" : "Continue to payment"}</span>
            </button>
            <p className="text-xs leading-normal text-slate-500">
              Card details are entered on Stripe’s secure page. By continuing you agree to our{" "}
              <Link to="/terms" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                Terms
              </Link>{" "}
              and{" "}
              <Link to="/privacy" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                Privacy Policy
              </Link>
              .
            </p>
          </section>
        </div>
      </form>
    </PaymentDialog>
  );
}

export default PaymentModal;
