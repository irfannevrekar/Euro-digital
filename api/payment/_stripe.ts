import { industryPricing } from "../../src/data/industryPricing.js";
import type { Coupon } from "../../src/utils/industryQuote.js";

export type RequestLike = {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
};

export type ResponseLike = {
  setHeader: (name: string, value: string) => void;
  status: (statusCode: number) => { json: (body: unknown) => void };
};

/** A problem the customer can be told about. Anything else is only logged. */
export class PaymentError extends Error {
  status: number;
  field?: string;

  constructor(status: number, message: string, field?: string) {
    super(message);
    this.status = status;
    this.field = field;
  }
}

/** Runs a handler and turns every failure into a safe JSON answer. */
export function endpoint(method: "GET" | "POST", run: (request: RequestLike) => Promise<unknown>) {
  return async (request: RequestLike, response: ResponseLike) => {
    response.setHeader("Allow", method);
    response.setHeader("Cache-Control", "no-store");

    if (request.method !== method) {
      response.status(405).json({ error: "Method not allowed." });
      return;
    }

    try {
      response.status(200).json(await run(request));
    } catch (error) {
      if (error instanceof PaymentError) {
        response.status(error.status).json({ error: error.message, field: error.field });
        return;
      }
      console.error("Payment request failed:", error instanceof Error ? error.message : error);
      response.status(502).json({ error: "We couldn't start the payment. Nothing was charged. Please try again." });
    }
  };
}

export function readBody(request: RequestLike): Record<string, unknown> {
  try {
    const body: unknown = typeof request.body === "string" ? JSON.parse(request.body) : request.body;
    if (body && typeof body === "object") return body as Record<string, unknown>;
  } catch {
    // Reported below.
  }
  throw new PaymentError(400, "Invalid request body.");
}

function stripeKey() {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) throw new PaymentError(503, "Online payment isn't switched on yet. Nothing was charged.");
  return key;
}

/** Test keys never move real money, so only other keys need approved prices. */
export const isLiveKey = () => !/^(sk|rk)_test_/.test(stripeKey());

type Params = { [key: string]: Params | Params[] | string | string[] | number | boolean | undefined };

function encode(value: Params[string], key: string, form: URLSearchParams) {
  if (value === undefined) return;
  if (typeof value !== "object") {
    form.append(key, String(value));
    return;
  }
  for (const [name, item] of Object.entries(value)) encode(item, key ? `${key}[${name}]` : name, form);
}

/** Stripe's address. STRIPE_API_BASE points it at a stand-in during local tests, and only at one on this machine. */
export function stripeBase() {
  const local = process.env.STRIPE_API_BASE?.trim().replace(/\/+$/, "");
  return local && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(local) ? local : "https://api.stripe.com";
}

export async function stripe<T>(method: "GET" | "POST", path: string, params: Params = {}, idempotencyKey?: string) {
  const form = new URLSearchParams();
  encode(params, "", form);

  const response = await fetch(`${stripeBase()}/v1/${path}${method === "GET" && form.size ? `?${form}` : ""}`, {
    method,
    headers: {
      Authorization: `Bearer ${stripeKey()}`,
      "Content-Type": "application/x-www-form-urlencoded",
      "Stripe-Version": "2024-06-20",
      ...(idempotencyKey && { "Idempotency-Key": idempotencyKey }),
    },
    body: method === "POST" ? form.toString() : undefined,
    signal: AbortSignal.timeout(15_000),
  });
  const result = (await response.json()) as T & { error?: { message?: string } };

  if (!response.ok) throw new Error(`Stripe answered ${response.status}: ${result.error?.message ?? "no details"}`);
  return result as T;
}

type StripeCoupon = {
  valid: boolean;
  metadata?: Record<string, string>;
  percent_off: number | null;
  amount_off: number | null;
  currency: string | null;
  duration: "once" | "repeating" | "forever";
  duration_in_months: number | null;
  applies_to?: { products?: string[] };
};

type PromotionCode = {
  id: string;
  code: string;
  created: number;
  metadata?: Record<string, string>;
  coupon: StripeCoupon;
  restrictions?: { minimum_amount: number | null; minimum_amount_currency: string | null };
};

/** A discount confirmed for this order, with the Stripe promotion code that applies it. */
export type AppliedCoupon = Coupon & { id: string };

/** How the Partners platform marks the coupons and promotion codes it makes in Stripe. */
const PARTNER_SOURCE = "eurodigital-partners";

/** How this website is named in a Stripe code's `form` metadata. */
const FORM_KEY = "website";

/** 14 Nov 2026, 00:00 India time: codes made in Stripe before then belong to older forms. */
const CODES_SINCE = Math.floor(Date.UTC(2026, 10, 13, 18, 30) / 1000);

export type StripeCode =
  /** Made directly in Stripe for this website: applied as it is. */
  | { kind: "own"; coupon: AppliedCoupon }
  /** Made by the Partners platform: the platform decides, together with the referral code. */
  | { kind: "partner" }
  /** Nothing usable under this text in Stripe. The platform may still know it. */
  | { kind: "none" };

/**
 * Looks a typed coupon code up in the Stripe account, the way the checkout forms do.
 *
 * The account is shared with the forms and holds their codes, some of them 100% off and some
 * without an end, which on a monthly payment would mean free for good. So a code made directly in
 * Stripe works here only when it (or its coupon) carries the metadata `form` = `website` or `all`.
 * A code made on the Partners platform is left to the platform. Everything else Stripe knows
 * about a code (expiry, redemption limit) Stripe enforces itself when the payment page is made.
 *
 * `currency` is what the order is charged in: a fixed amount off must be in that currency.
 */
export async function findStripeCode(code: string, currency = industryPricing.currency.toLowerCase()): Promise<StripeCode> {
  const { data } = await stripe<{ data: PromotionCode[] }>("GET", "promotion_codes", {
    code,
    active: true,
    limit: 1,
    expand: ["data.coupon.applies_to"],
  });
  const promotion = data[0];
  const coupon = promotion?.coupon;
  if (!promotion || !coupon) return { kind: "none" };

  if (promotion.metadata?.source === PARTNER_SOURCE || coupon.metadata?.source === PARTNER_SOURCE) return { kind: "partner" };

  const forms = String(promotion.metadata?.form || coupon.metadata?.form || "").toLowerCase().split(/[\s,;]+/);
  if (promotion.created < CODES_SINCE || !(forms.includes(FORM_KEY) || forms.includes("all"))) return { kind: "none" };

  const minimum = promotion.restrictions?.minimum_amount ?? undefined;
  if (!coupon.valid) throw new PaymentError(422, "This coupon code isn't valid.", "couponCode");
  if (
    coupon.applies_to?.products?.length ||
    (coupon.amount_off && coupon.currency !== currency) ||
    (minimum && promotion.restrictions?.minimum_amount_currency !== currency)
  ) {
    throw new PaymentError(422, "This coupon code can't be used for these services.", "couponCode");
  }

  return {
    kind: "own",
    coupon: {
      id: promotion.id,
      code: promotion.code,
      percentOff: coupon.percent_off ?? undefined,
      amountOff: coupon.amount_off ?? undefined,
      months: { once: 1, repeating: coupon.duration_in_months ?? 1, forever: undefined }[coupon.duration],
      minimum,
    },
  };
}

type TaxRate = { id: string; percentage: number; country: string | null };

/** Uses the account's own UAE VAT rate, and adds it only if there is none yet. */
export async function findVatRate() {
  const percentage = industryPricing.vatPercent;
  const { data } = await stripe<{ data: TaxRate[] }>("GET", "tax_rates", { active: true, inclusive: false, limit: 100 });
  const existing = data.find((rate) => rate.percentage === percentage && rate.country === "AE");
  if (existing) return existing.id;

  const created = await stripe<TaxRate>(
    "POST",
    "tax_rates",
    { display_name: "VAT", percentage, inclusive: false, country: "AE" },
    `eurodigital-vat-ae-${percentage}`,
  );
  return created.id;
}
