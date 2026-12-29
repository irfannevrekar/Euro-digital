// The one place where subscription prices are worked out. The price cards, the payment popup, the
// payment pages and api/payment all use it, so what is shown and what Stripe takes always agree.

export type BillingCycle = "monthly" | "yearly";

export const CURRENCY = "USD";

/** A year of service costs eleven months: one month is free. */
const cycles = {
  monthly: { interval: "month", months: 1, monthsPaid: 1 },
  yearly: { interval: "year", months: 12, monthsPaid: 11 },
} as const;

export const intervalOf = (cycle: BillingCycle) => cycles[cycle].interval;

/** "$1,067", or "$88.92" when there are cents to show. */
export function formatCents(cents: number) {
  const digits = Math.round(cents) % 100 ? 2 : 0;
  return (cents / 100).toLocaleString("en-US", {
    style: "currency",
    currency: CURRENCY,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export const formatPrice = (amount: number) => formatCents(Math.round(amount * 100));

/** Everything there is to say about a subscription's price, from the price of one month. */
export function priceSubscription(monthly: number, cycle: BillingCycle) {
  const { months, monthsPaid } = cycles[cycle];
  return {
    /** Taken at each payment. */
    price: monthly * monthsPaid,
    /** What the same time costs when it is paid month by month. */
    regular: monthly * months,
    saving: monthly * (months - monthsPaid),
    perMonth: (monthly * monthsPaid) / months,
  };
}

/** "$97", or "up to $699" where the prices of one month differ: what choosing yearly saves on one of them. */
export function describeSaving(monthlyPrices: number[]) {
  const savings = monthlyPrices.map((monthly) => priceSubscription(monthly, "yearly").saving);
  const most = Math.max(...savings);
  return `${savings.every((saving) => saving === most) ? "" : "up to "}${formatPrice(most)}`;
}

/** What is charged once and what is charged again, in a sentence for below an order's total. */
export const describeRenewal = ({ setup, interval }: Pick<Quote, "setup" | "interval">, setupLabel = "One-time setup") =>
  `${setup ? `${setupLabel}: charged once. ` : ""}Recurring fee: renews automatically every ${interval} on the same card.`;

/** One thing in an order. Amounts are in cents, before VAT. */
export type OrderItem = {
  /** Names the item's product and prices in Stripe. */
  id: string;
  name: string;
  /** A one-time fee, or the price of one month. */
  amount: number;
  monthly: boolean;
  /** The price of one month before a bundle discount, where there is one. */
  regular?: number;
};

/** A discount code that Stripe has confirmed. Amounts are in cents. */
export type Coupon = {
  code: string;
  /** What the order summary calls it, when it is not a typed coupon ("Referral discount"). */
  label?: string;
  percentOff?: number;
  amountOff?: number;
  /** How many months it covers; left out when it never ends. */
  months?: number;
  minimum?: number;
};

type QuoteOptions = { cycle: BillingCycle; coupon?: Coupon };

const sum = <T>(items: T[], amount: (item: T) => number) => items.reduce((total, item) => total + amount(item), 0);

/** Works in cents so that no total picks up a rounding error. One-time fees are never discounted for paying yearly.
    All amounts are before VAT: Stripe works it out and adds it at checkout. */
export function quoteItems(items: OrderItem[], { cycle, coupon }: QuoteOptions) {
  const { months, monthsPaid, interval } = cycles[cycle];
  const lines = items.map((item) => ({ ...item, amount: item.monthly ? item.amount * monthsPaid : item.amount }));
  const recurring = items.filter((item) => item.monthly);
  const regularMonth = sum(recurring, (item) => item.regular ?? item.amount);
  const month = sum(recurring, (item) => item.amount);

  const setup = sum(items.filter((item) => !item.monthly), (item) => item.amount);
  const subscription = month * monthsPaid;

  const couponApplies = Boolean(coupon && setup + subscription >= (coupon.minimum ?? 0));
  const discountOn = (cents: number) => {
    if (!coupon || !couponApplies) return 0;
    return coupon.percentOff ? Math.round((cents * coupon.percentOff) / 100) : Math.min(coupon.amountOff ?? 0, cents);
  };

  const discount = discountOn(setup + subscription);
  /** Payments after today's that the coupon still covers. */
  const discountedPayments = couponApplies ? Math.ceil((coupon?.months ?? Infinity) / months) - 1 : 0;
  const nextPayment = discountedPayments > 0 ? subscription - discountOn(subscription) : subscription;

  return {
    cycle,
    interval,
    /** What Stripe is asked to take, line by line. */
    lines,
    setup,
    /** The first month, or all twelve months of the year, before any discount. */
    regularSubscription: regularMonth * months,
    yearlySaving: regularMonth * (months - monthsPaid),
    bundle: (regularMonth - month) * monthsPaid,
    /** The price of one month, after any bundle discount. */
    month,
    couponApplies,
    discount,
    dueToday: setup + subscription - discount,
    /** The payment one interval from now; `discountedPayments` later the price goes to `laterPayment`. */
    nextPayment,
    discountedPayments,
    laterPayment: subscription,
  };
}

export type Quote = ReturnType<typeof quoteItems>;
