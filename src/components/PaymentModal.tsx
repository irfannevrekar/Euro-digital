import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type FormEvent,
  type InputHTMLAttributes,
  type PointerEvent,
} from "react";
import { useLocation } from "react-router-dom";
import { X } from "lucide-react";
import { PAYMENT_MODAL_EVENT, type PaymentItem } from "../constants/payment";
import { stripeCharges, VAT_PERCENT, type StripeCharge } from "../data/stripeCharges";
import type { Coupon } from "../utils/industryQuote";
import { readLinkCodes } from "../utils/linkCodes";
import { quotePlan } from "../utils/planQuote";

type FieldName = "email" | "name" | "company" | "mobile" | "referral" | "coupon";
type Notes = Partial<Record<FieldName, string>>;

/** For a plan whose price is not in the popup's list: it goes straight to its Stripe link. */
const CODE_NOTE = "Codes can't be applied online yet.";
/** Shown under a code from the first letter typed until the answer is in. */
const CHECKING = "Checking…";
/** How long after the last letter a code is looked up. */
const TYPING_PAUSE = 500;

const money = (amount: number) =>
  `USD ${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** The form as the payment service takes it. */
function readForm(form: HTMLFormElement) {
  const data = new FormData(form);
  const value = (name: FieldName) => String(data.get(name) ?? "").trim();
  return {
    email: value("email"),
    fullName: value("name"),
    company: value("company"),
    phone: value("mobile"),
    referralCode: value("referral"),
    couponCode: value("coupon"),
  };
}

type Details = ReturnType<typeof readForm>;

/** The payment service's names for the fields, and the popup's. */
const fieldNames: Record<string, FieldName> = {
  email: "email",
  fullName: "name",
  company: "company",
  phone: "mobile",
  referralCode: "referral",
  couponCode: "coupon",
};

const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const codesKey = ({ email, referralCode, couponCode }: Details) => `${email}|${referralCode}|${couponCode}`.toUpperCase();
const checkingNotes = ({ referralCode, couponCode }: Details): Notes => ({
  referral: referralCode ? CHECKING : undefined,
  coupon: couponCode ? CHECKING : undefined,
});

/** What the service said about the codes: go on or not, the discount, and the field to point at. */
type CodesResult = { ok: boolean; coupon?: Coupon; field?: FieldName };

class RequestError extends Error {
  field?: string;
  /** Left out when the payment service could not be reached at all. */
  status?: number;
}

/**
 * A request that gets no answer (a weak or dropped connection) is sent once more before the
 * customer is told. Both requests are safe to repeat: one only looks codes up, the other carries
 * the order's own number, so an order is opened once however often it is sent.
 */
async function post<T>(path: string, body: unknown, wait = 10_000): Promise<T> {
  let response: Response | undefined;
  let result: (T & { error?: string; field?: string }) | undefined;

  for (let attempt = 0; attempt < 2 && !result; attempt++) {
    try {
      response = await fetch(`/api/payment/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(wait),
      });
      result = await response.json();
    } catch {
      // No answer, or not the service's own: tried again, then reported below.
    }
  }
  if (!response || !result) {
    throw new RequestError("We couldn't reach the payment service. Nothing was charged. Please check your connection and try again.");
  }

  if (!response.ok) {
    const error = new RequestError(result.error ?? "Something went wrong. Nothing was charged. Please try again.");
    error.field = result.field;
    error.status = response.status;
    throw error;
  }
  return result;
}

/** What the server says about the typed referral code and coupon code. */
type CodesAnswer = { coupon?: Coupon; referral?: { valid: boolean; message: string; moveToCoupon?: boolean } };

function findErrors(form: HTMLFormElement): Notes {
  const data = new FormData(form);
  const value = (name: FieldName) => String(data.get(name) ?? "").trim();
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

function Summary({ charge, coupon }: { charge?: StripeCharge; coupon?: Coupon }) {
  if (!charge) {
    return (
      <p className="leading-normal text-slate-500">
        The amount is shown on Stripe’s secure page before you pay.
      </p>
    );
  }

  // The quote is in cents before VAT.
  const quote = quotePlan(charge, coupon);
  const withVat = (cents: number) => (cents * (1 + VAT_PERCENT / 100)) / 100;
  const discountLabel = `${coupon?.label ?? `Coupon ${coupon?.code}`}${coupon?.percentOff ? ` (−${coupon.percentOff}%)` : ""}`;
  const rows = [
    ...charge.today.map((row) => [row.label, money(row.amount)]),
    ...(quote.discount > 0 ? [[discountLabel, `−${money(quote.discount / 100)}`, "text-green-700"]] : []),
    VAT_PERCENT > 0
      ? [`VAT (${VAT_PERCENT}%)`, money(withVat(quote.today) - quote.today / 100)]
      : ["VAT", "Added at checkout if due"],
  ];
  const vatNote = VAT_PERCENT > 0 ? ", VAT included" : "";
  const later =
    quote.monthly === undefined || quote.discountedMonthly === undefined
      ? "One payment today. This card is not charged again automatically."
      : quote.discountedMonths > 0 && Number.isFinite(quote.discountedMonths)
        ? `Then ${money(withVat(quote.discountedMonthly))} a month for ${quote.discountedMonths} more ${quote.discountedMonths === 1 ? "month" : "months"}, then ${money(withVat(quote.monthly))} every month${vatNote}, charged automatically to the same card.`
        : `Then ${money(withVat(quote.discountedMonths > 0 ? quote.discountedMonthly : quote.monthly))} every month${vatNote}, charged automatically to the same card.`;

  return (
    <>
      <dl className="grid gap-2">
        {rows.map(([label, value, tone]) => (
          <div key={label} className={`flex items-baseline justify-between gap-4 ${tone ?? "text-slate-700"}`}>
            <dt>{label}</dt>
            <dd className="shrink-0 tabular-nums">{value}</dd>
          </div>
        ))}
        <div className="mt-1.5 flex items-baseline justify-between gap-4 border-t border-slate-200 pt-3 text-[1.0625rem] font-bold text-[var(--primary-navy-dark)]">
          <dt>Due today</dt>
          <dd className="shrink-0 tabular-nums">{money(withVat(quote.today))}</dd>
        </div>
      </dl>
      <p className="mt-1 text-[0.8125rem] leading-normal text-slate-500">{later}</p>
    </>
  );
}

/** The payment popup. Any link to Stripe opens it through paymentLink() in constants/payment.ts. */
function PaymentModal() {
  const { pathname } = useLocation();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  /** The email and codes the server was last asked about. */
  const asked = useRef("");
  const orderId = useRef("");
  const pressedOutside = useRef(false);
  const opening = useRef(false);
  const failTimer = useRef(0);
  const typingTimer = useRef(0);
  /** The last answer about the codes, and what it was an answer to. */
  const answered = useRef<{ key: string; result: CodesResult } | null>(null);
  const [item, setItem] = useState<PaymentItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Notes>({});
  const [codeNotes, setCodeNotes] = useState<Notes>({});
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
      reset();
      setItem((event as CustomEvent<PaymentItem>).detail);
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

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!item || !dialog || dialog.open) return;

    // The page behind stays still. The padding takes the scrollbar's place, so nothing shifts.
    const page = document.documentElement;
    const scrollbar = window.innerWidth - page.clientWidth;
    const unlock = () => {
      page.style.overflow = "";
      document.body.style.paddingRight = "";
    };

    page.style.overflow = "hidden";
    document.body.style.paddingRight = `${scrollbar}px`;
    dialog.showModal();
    dialog.addEventListener("close", unlock, { once: true });
  }, [item]);

  useEffect(() => {
    const dialog = dialogRef.current;
    return () => dialog?.close();
  }, [pathname, item]);

  const charge = item && Object.prototype.hasOwnProperty.call(stripeCharges, item.checkoutUrl) ? stripeCharges[item.checkoutUrl] : undefined;

  /** Asks the server who the referral code belongs to and what the codes take off this plan. */
  const checkCodes = async (form: HTMLFormElement): Promise<CodesResult> => {
    window.clearTimeout(typingTimer.current);
    const values = readForm(form);
    if (!charge || (!values.referralCode && !values.couponCode)) {
      setChecking({});
      return { ok: true };
    }
    const key = codesKey(values);
    asked.current = key;
    setChecking(checkingNotes(values));

    try {
      const found = await post<CodesAnswer>("coupon", {
        email: isEmail(values.email) ? values.email : "",
        referralCode: values.referralCode,
        couponCode: values.couponCode,
        currency: "usd",
      });
      // The form may have been edited while the answer was on its way.
      if (codesKey(readForm(form)) !== key) return { ok: false };

      // A coupon typed in the referral field belongs in the coupon field.
      if (found.referral?.moveToCoupon) {
        (form.elements.namedItem("coupon") as HTMLInputElement).value = values.referralCode;
        (form.elements.namedItem("referral") as HTMLInputElement).value = "";
        return checkCodes(form);
      }
      if (found.coupon && !quotePlan(charge, found.coupon).couponApplies) {
        throw new RequestError("This plan is below the minimum for this coupon code.");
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
      const field = fieldNames[(error as RequestError).field ?? ""] === "referral" ? "referral" : "coupon";
      if (codesKey(readForm(form)) === key) {
        setChecking({});
        setCoupon(undefined);
        setGoodNotes({});
        setErrors((current) => ({ ...current, [field]: (error as Error).message }));
      }
      return { ok: false, field };
    }
  };

  // Each time the popup opens, the codes in it are checked for the plan now on show. The first
  // time, a partner's link has filled them in: /services/ai-agent-talk-time?ref=RES-10001.
  useEffect(() => {
    asked.current = "";
    answered.current = null;
    orderId.current = "";
    window.clearTimeout(typingTimer.current);
    setCoupon(undefined);
    setGoodNotes({});
    setCodeNotes({});
    setChecking({});
    if (item && formRef.current) void checkCodes(formRef.current);
    // Only when another plan is opened.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item]);

  if (!item) return null;

  const linked = readLinkCodes(window.location.search);
  const close = () => dialogRef.current?.close();

  const clearError = (event: FormEvent<HTMLFormElement>) => {
    const { name, value } = event.target as HTMLInputElement;
    setErrors((current) => ({ ...current, [name]: undefined }));
    if (name !== "referral" && name !== "coupon") return;

    if (!charge) {
      setCodeNotes((current) => ({ ...current, [name]: value.trim() ? CODE_NOTE : undefined }));
      return;
    }
    // Either code changes what the other is worth, so both are checked again: a moment after
    // the last letter, without waiting for the customer to leave the field.
    const form = event.currentTarget;
    asked.current = "";
    setCoupon(undefined);
    setGoodNotes({});
    setErrors((current) => ({ ...current, referral: undefined, coupon: undefined }));
    setChecking(checkingNotes(readForm(form)));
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
    if (asked.current !== codesKey(readForm(form))) void checkCodes(form);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (opening.current) return;

    const form = event.currentTarget;
    const found = findErrors(form);
    const firstWrong = Object.keys(found)[0];
    setErrors(found);
    setProblem("");
    if (firstWrong) {
      (form.elements.namedItem(firstWrong) as HTMLInputElement).focus();
      return;
    }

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
    const go = (url: string) => {
      failTimer.current = window.setTimeout(failed, 20000);
      window.location.assign(url);
    };
    const stop = (message: string, field?: FieldName) => {
      opening.current = false;
      setBusy(false);
      if (field) {
        setErrors((current) => ({ ...current, [field]: message }));
        (form.elements.namedItem(field) as HTMLInputElement).focus();
      } else {
        setProblem(message);
      }
    };

    // A plan whose price is not in the popup's list goes to its Stripe link, as it always has.
    if (!charge) {
      go(item.checkoutUrl);
      return;
    }

    // Codes already answered for are not asked about again: the payment service settles them
    // itself and refuses the order if the total it finds differs from the one shown here.
    window.clearTimeout(typingTimer.current);
    const codes = answered.current?.key === codesKey(readForm(form)) ? answered.current.result : await checkCodes(form);
    if (!codes.ok) {
      opening.current = false;
      setBusy(false);
      (form.elements.namedItem(codes.field ?? "coupon") as HTMLInputElement).focus();
      return;
    }
    const quote = quotePlan(charge, codes.coupon);

    // The same number goes with every try from this popup, so an order is only ever opened once.
    orderId.current ||= `${Date.now()}-${Math.random().toString(36).slice(2)}`;

    try {
      const { url } = await post<{ url: string }>(
        "plan",
        {
          orderId: orderId.current,
          plan: item.checkoutUrl,
          customer: readForm(form),
          expectedToday: quote.today,
          page: window.location.pathname,
        },
        15_000,
      );
      go(url);
    } catch (error) {
      const { message, field, status } = error as RequestError;
      const name = fieldNames[field ?? ""];
      if (name) {
        stop(message, name);
      } else if (quote.discount === 0 && (status === undefined || status === 502)) {
        // The payment service is away and no discount is owed: the plan's Stripe link takes the same payment.
        go(item.checkoutUrl);
      } else {
        stop(message);
      }
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="payment-title"
      onPointerDown={(event: PointerEvent) => {
        pressedOutside.current = event.target === dialogRef.current;
      }}
      onClick={(event) => {
        if (pressedOutside.current && event.target === dialogRef.current) close();
      }}
      className="m-auto max-h-[min(46rem,calc(100dvh-2rem))] w-[min(56rem,calc(100vw-2rem))] max-w-none translate-y-3 scale-[0.98] overflow-hidden rounded-[1.25rem] bg-white text-slate-900 opacity-0 shadow-[0_24px_64px_rgba(11,21,56,0.28),0_2px_8px_rgba(11,21,56,0.12)] transition-[opacity,translate,scale,overlay,display] transition-discrete duration-200 ease-out backdrop:bg-[#0b1538]/55 open:flex open:translate-y-0 open:scale-100 open:opacity-100 motion-reduce:transition-none starting:open:translate-y-3 starting:open:scale-[0.98] starting:open:opacity-0 max-sm:h-dvh max-sm:max-h-none max-sm:w-screen max-sm:rounded-none"
    >
      <form ref={formRef} noValidate onSubmit={submit} onInput={clearError} onBlur={leaveField} className="flex min-h-0 w-full flex-col">
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-200 px-5 pb-3.5 pt-4 sm:px-6 sm:pb-4 sm:pt-5">
          <div className="min-w-0">
            <p className="mb-0.5 text-xs font-bold uppercase tracking-[0.14em] text-blue-700">
              {item.category}
            </p>
            <h2
              id="payment-title"
              className="text-xl font-bold leading-tight tracking-[-0.01em] text-[var(--primary-navy-dark)] [overflow-wrap:anywhere]"
            >
              {item.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="Close"
            className="-mr-3 -mt-2 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>

        <div className="grid min-h-0 gap-6 overflow-y-auto overscroll-contain px-5 pb-5 pt-4 sm:px-6 sm:pb-6 sm:pt-5 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] md:items-start md:gap-8">
          <div className="grid min-w-0 gap-3.5">
            <Field name="email" label="Email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} maxLength={200} required error={errors.email} />
            <Field name="name" label="Full name" type="text" autoComplete="name" maxLength={120} required error={errors.name} />
            <Field name="company" label="Company" type="text" autoComplete="organization" maxLength={120} />
            <Field name="mobile" label="Mobile number" type="tel" inputMode="tel" autoComplete="tel" maxLength={40} placeholder="+971 50 123 4567" required error={errors.mobile} />
            <div className="grid gap-3.5 border-t border-slate-200 pt-3.5 min-[420px]:grid-cols-2">
              <Field name="referral" label="Referral code" type="text" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={40} defaultValue={linked.referralCode} error={errors.referral} good={goodNotes.referral} note={codeNotes.referral ?? checking.referral} />
              <Field name="coupon" label="Coupon code" type="text" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={40} defaultValue={linked.couponCode} error={errors.coupon} good={goodNotes.coupon} note={codeNotes.coupon ?? checking.coupon} />
            </div>
          </div>

          <section aria-label="Your payment" className="grid min-w-0 gap-3.5 md:sticky md:top-0">
            <div className="grid gap-2 rounded-[0.875rem] bg-slate-50 px-[1.125rem] py-4 text-[0.9375rem] ring-1 ring-inset ring-slate-200">
              <Summary charge={charge} coupon={coupon} />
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
              <a href="/terms" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                Terms
              </a>{" "}
              and{" "}
              <a href="/privacy" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                Privacy Policy
              </a>
              .
            </p>
          </section>
        </div>
      </form>
    </dialog>
  );
}

export default PaymentModal;
