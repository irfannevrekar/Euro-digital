import { CURRENCY, intervalOf, type BillingCycle, type Coupon, type OrderItem } from "../../src/utils/billing.js";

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

export async function stripe<T>(method: "GET" | "POST", path: string, params: Params = {}, idempotencyKey?: string) {
  const form = new URLSearchParams();
  encode(params, "", form);

  const response = await fetch(`https://api.stripe.com/v1/${path}${method === "GET" && form.size ? `?${form}` : ""}`, {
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

export const currency = CURRENCY.toLowerCase();

type StripeCoupon = {
  valid: boolean;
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
  coupon: StripeCoupon;
  restrictions?: { minimum_amount: number | null; minimum_amount_currency: string | null };
};

/** Coupon codes are the promotion codes set up in the Stripe account. */
export async function findCoupon(code: string): Promise<Coupon & { id: string }> {
  const { data } = await stripe<{ data: PromotionCode[] }>("GET", "promotion_codes", {
    code,
    active: true,
    limit: 1,
    expand: ["data.coupon.applies_to"],
  });
  const promotion = data[0];
  const coupon = promotion?.coupon;
  const minimum = promotion?.restrictions?.minimum_amount ?? undefined;

  if (!coupon?.valid) throw new PaymentError(422, "This coupon code isn't valid.", "couponCode");
  if (
    coupon.applies_to?.products?.length ||
    (coupon.amount_off && coupon.currency !== currency) ||
    (minimum && promotion.restrictions?.minimum_amount_currency !== currency)
  ) {
    throw new PaymentError(422, "This coupon code can't be used for these services.", "couponCode");
  }

  return {
    id: promotion.id,
    code: promotion.code,
    percentOff: coupon.percent_off ?? undefined,
    amountOff: coupon.amount_off ?? undefined,
    months: { once: 1, repeating: coupon.duration_in_months ?? 1, forever: undefined }[coupon.duration],
    minimum,
  };
}

type TaxRate = { id: string; percentage: number; country: string | null };

/** Uses the account's own UAE VAT rate, and adds it only if there is none yet. */
export async function findVatRate(percentage: number) {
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

type Price = { id: string; lookup_key: string };

/**
 * Every subscription has one product in Stripe, with a monthly and a yearly price of its own. They are
 * set up the first time they are sold and used again after that. The amount is part of the key, so a
 * new price here gets a new price in Stripe while running subscriptions keep the old one.
 */
export async function findPrices(subscriptions: OrderItem[], cycle: BillingCycle) {
  const keyOf = ({ id, amount }: OrderItem) => `eurodigital-${id}-${cycle}-${amount}-${currency}`;
  const productOf = ({ id }: OrderItem) => `eurodigital-${id}`;

  const { data } = await stripe<{ data: Price[] }>("GET", "prices", {
    lookup_keys: subscriptions.map(keyOf),
    active: true,
    limit: 100,
  });
  const prices = new Map(data.map((price) => [price.lookup_key, price.id]));
  const missing = subscriptions.filter((item) => !prices.has(keyOf(item)));

  if (missing.length) {
    const products = await stripe<{ data: { id: string }[] }>("GET", "products", { ids: missing.map(productOf), limit: 100 });
    const known = new Set(products.data.map((product) => product.id));

    await Promise.all(
      missing.map(async (item) => {
        const product = productOf(item);
        const key = keyOf(item);
        if (!known.has(product)) await stripe("POST", "products", { id: product, name: item.name }, `product-${product}`);
        const price = await stripe<Price>(
          "POST",
          "prices",
          {
            product,
            currency,
            unit_amount: item.amount,
            recurring: { interval: intervalOf(cycle) },
            nickname: cycle === "yearly" ? "Yearly: 12 months for the price of 11" : "Monthly",
            lookup_key: key,
            transfer_lookup_key: true,
          },
          `price-${key}`,
        );
        prices.set(key, price.id);
      }),
    );
  }

  return new Map(subscriptions.map((item) => [item.id, prices.get(keyOf(item))]));
}
