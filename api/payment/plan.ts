import { createHash } from "node:crypto";
import { getPlan, isPlanId } from "../../src/data/plans.js";
import { quotePlan } from "../../src/utils/planQuote.js";
import { settleCodes, SOURCE, type CodeChecks } from "./_codes.js";
import { readCustomer } from "./_customer.js";
import { findLink } from "./_links.js";
import { currency as CURRENCY, endpoint, PaymentError, readBody, stripe, type RequestLike } from "./_stripe.js";


type Session = {
  id: string;
  url: string | null;
  currency: string | null;
  amount_subtotal: number | null;
  total_details?: { amount_discount?: number | null } | null;
};

export type PlanDeps = { settleCodes: typeof settleCodes; findLink: typeof findLink; stripe: typeof stripe; checks?: CodeChecks };

const live: PlanDeps = { settleCodes, findLink, stripe };

const siteUrl = ({ headers }: RequestLike) => {
  const host = String(headers?.host ?? "");
  return `${/^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? "http" : "https"}://${host}`;
};

/**
 * Opens the payment for a plan that the popup sends to its Stripe payment link: a plan paid once
 * (a website build), or a monthly plan while api/payment/checkout has no Stripe key to sell it with.
 * Subscriptions otherwise go through api/payment/checkout.
 *
 * The payment is the one the plan's Stripe payment link takes (same prices, same products, same
 * tax setting), with three things a link cannot carry: the checked discount, who referred the
 * customer, and the details that let the Partners platform record the sale and its reward points.
 *
 * If that payment cannot be opened for any reason and no discount is owed, the customer is sent
 * to the payment link itself, as before: a sale is never lost to this step.
 */
export async function openPlanPayment(request: RequestLike, deps: PlanDeps = live) {
  const body = readBody(request);
  if (!isPlanId(body.plan)) throw new PaymentError(422, "Choose a plan first.");
  const id = body.plan;
  const plan = getPlan(id).link;
  if (!plan) throw new PaymentError(422, "This plan has no payment link.");
  // What the link takes: the plan by the month, without the add-on.
  const quoteWith = (coupon?: Parameters<typeof quotePlan>[3]) => quotePlan(id, "monthly", false, coupon);

  // A look only, nothing is opened: is this plan's link in the Stripe account, and does Stripe
  // charge what the popup shows? Says nothing that the link's own page does not show.
  if (body.check === true) {
    const { items } = await deps.findLink(plan);
    const stripeSubtotal = items.reduce((sum, item) => sum + (item.price?.unit_amount ?? NaN) * (item.quantity ?? 1), 0);
    return {
      found: true,
      monthly: items.some((item) => item.price?.recurring),
      currency: items[0].price?.currency,
      priceMatches: stripeSubtotal === quoteWith().dueToday,
    };
  }

  const customer = readCustomer(body.customer);
  // Read while the codes are being settled, so the customer waits for one, not for both.
  const linked = deps.findLink(plan);
  linked.catch(() => undefined);
  const { coupon, metadata: partner } = await deps.settleCodes(customer, deps.checks, CURRENCY);
  const quote = quoteWith(coupon);

  if (coupon && !quote.couponApplies) {
    throw new PaymentError(422, "This plan is below the minimum for this coupon code.", "couponCode");
  }
  if (body.expectedToday !== quote.dueToday) {
    throw new PaymentError(409, "The price has changed since you opened this window. Please close it, open it again and check the total.");
  }

  try {
    const { link, items } = await linked;
    const monthly = items.some((item) => item.price?.recurring);
    const label = items.map((item) => item.description).filter(Boolean).join(" + ").slice(0, 160) || "Service plan";
    const orderId = createHash("sha256").update(`${String(body.orderId)}|${id}|${JSON.stringify(customer)}`).digest("hex");
    const page = typeof body.page === "string" && /^\/[\w\-/]{0,200}$/.test(body.page) ? body.page : "/";
    const after = link.after_completion?.type === "redirect" ? link.after_completion.redirect?.url : undefined;

    const metadata = {
      plan: label,
      full_name: customer.fullName,
      company: customer.company || undefined,
      mobile: customer.phone,
      referral_code: customer.referralCode || undefined,
      coupon_code: customer.couponCode || undefined,
      // How the Partners platform files the sale: under this website, with what was bought and,
      // from `partner`, the reseller to credit. Reward points follow from the recorded sale.
      email: customer.email,
      source: SOURCE,
      item_label: label,
      ...partner,
    };

    const session = await deps.stripe<Session>(
      "POST",
      "checkout/sessions",
      {
        mode: monthly ? "subscription" : "payment",
        client_reference_id: `ED-PLAN-${orderId.slice(0, 8).toUpperCase()}`,
        customer_email: customer.email,
        line_items: items.map((item) => ({ price: item.price!.id, quantity: item.quantity ?? 1 })),
        discounts: coupon && [{ promotion_code: coupon.id }],
        // The link's own settings, so the payment page asks for what the link asks for.
        automatic_tax: link.automatic_tax?.enabled ? { enabled: true } : undefined,
        billing_address_collection: link.billing_address_collection ?? undefined,
        phone_number_collection: link.phone_number_collection?.enabled ? { enabled: true } : undefined,
        tax_id_collection: link.tax_id_collection?.enabled ? { enabled: true } : undefined,
        payment_method_types: link.payment_method_types?.length ? link.payment_method_types : undefined,
        customer_creation: !monthly && link.customer_creation ? link.customer_creation : undefined,
        invoice_creation: !monthly && link.invoice_creation?.enabled ? { enabled: true } : undefined,
        metadata,
        subscription_data: monthly
          ? { metadata, trial_period_days: link.subscription_data?.trial_period_days ?? undefined }
          : undefined,
        success_url: after ?? `${siteUrl(request)}${page}?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${siteUrl(request)}${page}?cancelled=1&plan=${id}`,
      },
      // The same order sent twice gets the same payment page back, not a second one.
      `plan-${orderId}`,
    );

    // Never send anyone to pay a different amount from the one they were shown. A percentage
    // coupon may round each line, so it can differ by a cent per line. Tax, if any, is added by
    // Stripe on its page, as on the link.
    const stripeToday = (session.amount_subtotal ?? NaN) - (session.total_details?.amount_discount ?? 0);
    if (!session.url || session.currency !== CURRENCY || !(Math.abs(stripeToday - quote.dueToday) <= (coupon ? items.length : 0))) {
      await deps.stripe("POST", `checkout/sessions/${session.id}/expire`).catch(() => undefined);
      throw new Error(`Stripe's amount ${stripeToday} ${session.currency} differs from the popup's ${quote.dueToday} ${CURRENCY}`);
    }

    return { url: session.url };
  } catch (error) {
    console.error("Plan payment could not be opened:", error instanceof Error ? error.message : error);
    if (quote.discount > 0) {
      throw new PaymentError(503, "We couldn't apply your discount just now. Nothing was charged. Please try again in a moment.");
    }
    // No discount is owed: the payment link takes the same payment, only without the platform's details.
    return { url: `${plan}?prefilled_email=${encodeURIComponent(customer.email)}`, recorded: false };
  }
}

export default endpoint("POST", (request) => openPlanPayment(request));
