import { createHash } from "node:crypto";
import { industryPricing } from "../../src/data/industryPricing.js";
import { getIndustryBySlug, type IndustryItem } from "../../src/data/industries.js";
import { findSize, formatChatbots, getPrices, industryPaymentPath, isApproved, quoteOrder, type Selection } from "../../src/utils/industryQuote.js";
import { settleCodes, SOURCE } from "./_codes.js";
import { readCustomer } from "./_customer.js";
import { endpoint, findVatRate, isLiveKey, PaymentError, readBody, stripe, type RequestLike } from "./_stripe.js";

type Session = { id: string; url: string | null; amount_total: number };

const siteUrl = ({ headers }: RequestLike) => {
  const host = String(headers?.host ?? "");
  return `${/^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? "http" : "https"}://${host}`;
};

/** Keeps valid positions once each and in page order, whatever the browser sent. */
function readPositions(value: unknown, count: number) {
  if (!Array.isArray(value)) return [];
  return Array.from({ length: count }, (_, index) => index + 1).filter((position) => value.includes(position));
}

const metadataTitles = (industry: IndustryItem, { solutions, addons }: Selection) => ({
  solutions: solutions.map((position) => industry.solutions[position - 1].title),
  addons: addons.length,
});

/** "Real Estate · Lead generation package + Omnichannel assistant + 2 add-ons", for the sales list. */
function itemLabel(industry: string, chosen: { solutions: string[]; addons: number }) {
  const addons = chosen.addons ? ` + ${chosen.addons} add-on${chosen.addons > 1 ? "s" : ""}` : "";
  return `${industry} · ${chosen.solutions.join(" + ")}${addons}`.slice(0, 160);
}

/** Works out the price again from the shared price list, then opens Stripe's own payment page. */
export default endpoint("POST", async (request) => {
  const body = readBody(request);
  const industry = getIndustryBySlug(String(body.industry));
  if (!industry) throw new PaymentError(422, "Choose an industry first.");

  const selection: Selection = {
    solutions: readPositions(body.solutions, industry.solutions.length),
    addons: readPositions(body.addons, industry.addons.length),
    chatbots: Number(body.chatbots) || undefined,
  };
  if (!selection.solutions.length) throw new PaymentError(422, "Choose at least one solution.", "solutions");

  const customer = readCustomer(body.customer);

  if (isLiveKey() && !isApproved(selection)) {
    throw new PaymentError(503, "Online payment isn't switched on yet: these prices are still to be confirmed. Nothing was charged.");
  }

  // The discount, and who referred the customer: checked with the Partners platform, as on the forms.
  const { coupon, metadata: partner } = await settleCodes(customer);
  const quote = quoteOrder(industry, selection, coupon);

  if (coupon && !quote.couponApplies) {
    throw new PaymentError(422, "This order is below the minimum for this coupon code.", "couponCode");
  }
  if (body.expectedTotal !== quote.dueToday) {
    throw new PaymentError(409, "The price has changed since you opened this page. Please reload it and check the total.");
  }

  const vatRate = await findVatRate();
  const orderId = createHash("sha256").update(`${String(body.orderId)}|${JSON.stringify([industry.slug, selection, customer])}`).digest("hex");
  const initials = industry.slug.split("-").map((word) => word[0]).join("").toUpperCase();
  const page = `${siteUrl(request)}${industryPaymentPath(industry.slug)}`;
  const chosen = `solution=${selection.solutions.join()}&addon=${selection.addons.join()}${selection.chatbots ? `&chatbots=${selection.chatbots}` : ""}`;
  const chatbots = selection.solutions
    .map((position) => findSize(getPrices(industry).solutions[position - 1].sizes, selection.chatbots).chatbots)
    .find(Boolean);

  const metadata = {
    industry: industry.title,
    solutions: selection.solutions.map((position) => industry.solutions[position - 1].title).join(", ").slice(0, 500),
    addons: selection.addons.map((position) => industry.addons[position - 1].title).join(", ").slice(0, 500) || undefined,
    included: chatbots && formatChatbots(chatbots),
    full_name: customer.fullName,
    company: customer.company || undefined,
    mobile: customer.phone,
    referral_code: customer.referralCode || undefined,
    coupon_code: customer.couponCode || undefined,
    // How the Partners platform files the sale: under this website, with what was bought and,
    // from `partner`, the reseller to credit. Reward points follow from the recorded sale.
    email: customer.email,
    source: SOURCE,
    item_label: itemLabel(industry.title, metadataTitles(industry, selection)),
    ...partner,
  };

  const session = await stripe<Session>(
    "POST",
    "checkout/sessions",
    {
      mode: "subscription",
      client_reference_id: `ED-${initials}-${orderId.slice(0, 8).toUpperCase()}`,
      customer_email: customer.email,
      line_items: quote.lines.map(({ name, amount, monthly }) => ({
        quantity: 1,
        price_data: {
          currency: industryPricing.currency.toLowerCase(),
          unit_amount: amount,
          product_data: { name },
          recurring: monthly ? { interval: "month" } : undefined,
        },
        tax_rates: [vatRate],
      })),
      discounts: coupon && [{ promotion_code: coupon.id }],
      metadata,
      subscription_data: { metadata },
      success_url: `${page}?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${page}?cancelled=1&${chosen}`,
    },
    // The same order sent twice gets the same payment page back, not a second one.
    `order-${orderId}`,
  );

  // Never send anyone to pay a different amount from the one they were shown. A
  // percentage coupon may round each line, so it can differ by a cent per line.
  const allowed = coupon ? quote.lines.length : 0;
  if (!session.url || Math.abs(session.amount_total - quote.dueToday) > allowed) {
    await stripe("POST", `checkout/sessions/${session.id}/expire`);
    throw new Error(`Stripe's total ${session.amount_total} differs from ours ${quote.dueToday}`);
  }

  return { url: session.url };
});
