import { createHash } from "node:crypto";
import { getIndustryBySlug } from "../../src/data/industries.js";
import { getPlan, isPlanId } from "../../src/data/plans.js";
import { defaultRegion, getRegion, regionPath } from "../../src/data/regions.js";
import { formatCents, type BillingCycle, type Coupon, type Quote } from "../../src/utils/billing.js";
import { findSize, formatChatbots, getPrices, industryPaymentPath, isApproved, quoteOrder, type Selection } from "../../src/utils/industryQuote.js";
import { quotePlan } from "../../src/utils/planQuote.js";
import { settleCodes, SOURCE } from "./_codes.js";
import { readCustomer } from "./_customer.js";
import { currency, endpoint, findPrices, isLiveKey, PaymentError, readBody, stripe, type RequestLike } from "./_stripe.js";

type Session = { id: string; url: string | null; amount_total: number; total_details: { amount_tax: number } | null };

const siteUrl = ({ headers }: RequestLike) => {
  const host = String(headers?.host ?? "");
  return `${/^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? "http" : "https"}://${host}`;
};

/** Keeps valid positions once each and in page order, whatever the browser sent. */
function readPositions(value: unknown, count: number) {
  if (!Array.isArray(value)) return [];
  return Array.from({ length: count }, (_, index) => index + 1).filter((position) => value.includes(position));
}

type Order = {
  /** What was chosen. The same choices sent twice are one order. */
  choices: unknown;
  /** The letters its order number starts with. */
  initials: string;
  /** Where the customer comes back to, and the choices to show again after leaving Stripe unpaid. */
  page: string;
  chosen: string;
  /** What was bought, in one line, for the Partners platform's sales list. */
  label: string;
  quote: (coupon?: Coupon) => Quote;
  metadata: Record<string, string | undefined>;
};

/** Shown on Stripe's page by the button: what is charged once, and what is charged again. */
const describeOrder = ({ cycle, setup, yearlySaving, nextPayment }: Quote) =>
  [
    setup && "One-time fees are charged today only.",
    cycle === "yearly"
      ? `The recurring fee is billed annually: 12 months for the price of 11, so you save ${formatCents(yearlySaving)}.`
      : "The recurring fee is billed monthly.",
    `It renews automatically. The next payment is ${formatCents(nextPayment)}, plus VAT if due, in ${cycle === "yearly" ? "12 months" : "1 month"}.`,
  ]
    .filter(Boolean)
    .join(" ");

const readCycle = (body: Record<string, unknown>): BillingCycle => (body.cycle === "yearly" ? "yearly" : "monthly");

/** "Real Estate · Lead generation package + Omnichannel assistant + 2 add-ons", for the sales list. */
function itemLabel(industry: string, solutions: string[], addons: number) {
  return `${industry} · ${solutions.join(" + ")}${addons ? ` + ${addons} add-on${addons > 1 ? "s" : ""}` : ""}`.slice(0, 160);
}

const initialsOf = (words: string) => words.split(/[\s-]+/).map((word) => word[0]).join("").toUpperCase();

/** An order from one of the /payment/<industry> pages. */
function readIndustryOrder(body: Record<string, unknown>): Order {
  const industry = getIndustryBySlug(String(body.industry));
  if (!industry) throw new PaymentError(422, "Choose an industry first.");

  const selection: Selection = {
    solutions: readPositions(body.solutions, industry.solutions.length),
    addons: readPositions(body.addons, industry.addons.length),
    chatbots: Number(body.chatbots) || undefined,
    cycle: readCycle(body),
  };
  if (!selection.solutions.length) throw new PaymentError(422, "Choose at least one solution.", "solutions");

  if (isLiveKey() && !isApproved(selection)) {
    throw new PaymentError(503, "Online payment isn't switched on yet: these prices are still to be confirmed. Nothing was charged.");
  }

  const chatbots = selection.solutions
    .map((position) => findSize(getPrices(industry).solutions[position - 1].sizes, selection.chatbots).chatbots)
    .find(Boolean);

  return {
    choices: [industry.slug, selection],
    initials: initialsOf(industry.slug),
    page: industryPaymentPath(industry.slug),
    chosen: `solution=${selection.solutions.join()}&addon=${selection.addons.join()}${selection.chatbots ? `&chatbots=${selection.chatbots}` : ""}&billing=${selection.cycle}`,
    label: itemLabel(industry.title, selection.solutions.map((position) => industry.solutions[position - 1].title), selection.addons.length),
    quote: (coupon) => quoteOrder(industry, selection, coupon),
    metadata: {
      industry: industry.title,
      solutions: selection.solutions.map((position) => industry.solutions[position - 1].title).join(", ").slice(0, 500),
      addons: selection.addons.map((position) => industry.addons[position - 1].title).join(", ").slice(0, 500) || undefined,
      included: chatbots ? formatChatbots(chatbots) : undefined,
    },
  };
}

/** An order from the payment popup on the service and product pages. */
function readPlanOrder(body: Record<string, unknown>): Order {
  if (!isPlanId(body.plan)) throw new PaymentError(422, "Choose a plan first.");

  const id = body.plan;
  const cycle = readCycle(body);
  const { category, name, page, monthly, addon } = getPlan(id);
  const withAddon = Boolean(addon) && body.withAddon === true;
  if (!monthly && !withAddon) throw new PaymentError(422, "This plan is paid once and has no subscription.");

  return {
    choices: [id, cycle, withAddon],
    initials: initialsOf(category),
    page,
    chosen: `plan=${id}&billing=${cycle}${withAddon ? "&addon=1" : ""}`,
    label: `${category} · ${name}${withAddon && addon ? ` + ${addon.name}` : ""}`.slice(0, 160),
    quote: (coupon) => quotePlan(id, cycle, withAddon, coupon),
    metadata: { service: category, plan: name, addons: withAddon ? addon?.name : undefined },
  };
}

/**
 * A look at an order, for checking a deployment: is Stripe ready to take it? Opens no payment and
 * sets nothing up in Stripe. `prices` says how many of the order's subscriptions Stripe already has
 * a price for (the others are set up the first time they are sold); `tax` is Stripe Tax, which has
 * to be "active" or Stripe refuses every payment page from here.
 */
async function lookAtOrder(order: Order) {
  const quote = order.quote();
  const subscriptions = quote.lines.filter((line) => line.monthly);
  const reason = (error: unknown) => `not readable (${String((error as Error).message).slice(0, 120)})`;

  const [prices, tax] = await Promise.all([
    findPrices(subscriptions, quote.cycle, { lookOnly: true }).then(
      (found) => ({ needed: subscriptions.length, inStripe: [...found.values()].filter(Boolean).length }),
      (error) => ({ needed: subscriptions.length, inStripe: reason(error) }),
    ),
    stripe<{ status?: string }>("GET", "tax/settings").then((settings) => settings.status ?? "unknown", reason),
  ]);
  return { order: order.label, dueToday: quote.dueToday, nextPayment: quote.nextPayment, live: isLiveKey(), prices, tax };
}

/** Works out the price again from the shared price lists, then opens Stripe's own payment page. */
export default endpoint("POST", async (request) => {
  const body = readBody(request);
  const order = body.plan ? readPlanOrder(body) : readIndustryOrder(body);
  if (body.check === true) return lookAtOrder(order);
  const customer = readCustomer(body.customer);

  // The discount, and who referred the customer: checked with the Partners platform, as on the forms.
  const { coupon, metadata: partner } = await settleCodes(customer, undefined, currency);
  const quote = order.quote(coupon);
  const isYearly = quote.cycle === "yearly";

  if (coupon && !quote.couponApplies) {
    throw new PaymentError(422, "This order is below the minimum for this coupon code.", "couponCode");
  }
  if (body.expectedTotal !== quote.dueToday) {
    throw new PaymentError(409, "The price has changed since you opened this page. Please reload it and check the total.");
  }

  const prices = await findPrices(quote.lines.filter((line) => line.monthly), quote.cycle);
  const orderId = createHash("sha256").update(`${String(body.orderId)}|${JSON.stringify([order.choices, customer])}`).digest("hex");
  // Back to the page in the region the customer came from.
  const page = `${siteUrl(request)}${regionPath(getRegion(body.region) ?? defaultRegion, order.page)}`;

  const metadata = {
    ...order.metadata,
    billing_cycle: isYearly ? "Yearly" : "Monthly",
    yearly_discount: isYearly ? `1 month free (${formatCents(quote.yearlySaving)})` : undefined,
    next_payment: `${formatCents(quote.nextPayment)} plus VAT if due, in 1 ${quote.interval}`,
    full_name: customer.fullName,
    company: customer.company || undefined,
    mobile: customer.phone,
    referral_code: customer.referralCode || undefined,
    coupon_code: customer.couponCode || undefined,
    // How the Partners platform files the sale: under this website, with what was bought and,
    // from `partner`, the reseller to credit. Reward points follow from the recorded sale.
    email: customer.email,
    source: SOURCE,
    item_label: order.label,
    ...partner,
  };

  const session = await stripe<Session>(
    "POST",
    "checkout/sessions",
    {
      mode: "subscription",
      client_reference_id: `ED-${order.initials}-${orderId.slice(0, 8).toUpperCase()}`,
      customer_email: customer.email,
      line_items: quote.lines.map(({ id, name, amount, monthly }) => ({
        quantity: 1,
        ...(monthly ? { price: prices.get(id) } : { price_data: { currency, unit_amount: amount, tax_behavior: "exclusive", product_data: { name } } }),
      })),
      // Stripe Tax works out the VAT from the customer's address, on this and every later payment. It
      // has to be switched on in the Stripe account, or Stripe refuses to open the payment page.
      automatic_tax: { enabled: true },
      discounts: coupon && [{ promotion_code: coupon.id }],
      custom_text: { submit: { message: describeOrder(quote) } },
      metadata,
      subscription_data: { metadata },
      success_url: `${page}?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${page}?cancelled=1&${order.chosen}`,
    },
    // The same order sent twice gets the same payment page back, not a second one.
    `order-${orderId}`,
  );

  // Never send anyone to pay a different amount, before VAT, from the one they were shown. A
  // percentage coupon may round each line, so it can differ by a cent per line.
  const allowed = coupon ? quote.lines.length : 0;
  const total = session.amount_total - (session.total_details?.amount_tax ?? 0);
  if (!session.url || Math.abs(total - quote.dueToday) > allowed) {
    await stripe("POST", `checkout/sessions/${session.id}/expire`);
    throw new Error(`Stripe's total ${total} differs from ours ${quote.dueToday}`);
  }

  return { url: session.url };
});
