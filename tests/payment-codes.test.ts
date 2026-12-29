/* eslint-disable @typescript-eslint/no-explicit-any -- stand-ins for the platform and Stripe are loose on purpose */
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { checkCodes, settleCodes, type CodeChecks } from "../api/payment/_codes.ts";
import type { Attribution, CouponCheck, ReferralCheck } from "../api/payment/_partners.ts";
import { findStripeCode, PaymentError } from "../api/payment/_stripe.ts";

const noReferral: ReferralCheck = { state: "unavailable", reseller: "", discount: null, message: "", isCoupon: false };
const noCoupon: CouponCheck = { state: "unavailable", code: "", discount: null, message: "", field: "couponCode" };
const noAttribution: Attribution = { state: "none", metadata: {}, resellerName: "", method: "", discount: null, coupon: null, message: "", field: null };
const tenOff = { type: "PERCENT" as const, value: 10, currency: null, promotionCode: "EE10001", stripePromotionCodeId: "promo_referral" };
const credited: Attribution = { ...noAttribution, state: "attributed", metadata: { internal_product_id: "PROD-004", attribution_id: "ATTR-1", reseller_id: "RES-10001" }, resellerName: "Faisal Trading" };

/** The platform and Stripe, answering as told; `asked` keeps what they were asked. */
function standIn(over: Partial<CodeChecks> = {}) {
  const asked: any[] = [];
  const checks: CodeChecks = {
    partnersConfigured: () => true,
    findStripeCode: async () => ({ kind: "none" }),
    validateReferral: async () => noReferral,
    validateCoupon: async () => noCoupon,
    attributeReferral: async (input) => (asked.push(input), noAttribution),
    ...over,
  };
  return { checks, asked };
}
const codes = (referralCode = "", couponCode = "") => ({ email: "buyer@example.com", referralCode, couponCode });
const refusal = (status: number, field: string, text: RegExp) => (error: unknown) =>
  error instanceof PaymentError && error.status === status && error.field === field && text.test(error.message);

describe("paying: referral code and coupon", () => {
  it("no codes: the platform is still asked, so a returning customer's reseller is credited", async () => {
    const { checks, asked } = standIn({ attributeReferral: async (input) => (asked.push(input), credited) });
    const settled = await settleCodes(codes(), checks);
    assert.deepEqual(asked, [{ referralCode: "", couponCode: "", email: "buyer@example.com" }]);
    assert.equal(settled.coupon, undefined);
    assert.deepEqual(settled.metadata, { internal_product_id: "PROD-004", attribution_id: "ATTR-1", reseller_id: "RES-10001", reseller_name: "Faisal Trading" });
  });

  it("a referral code whose product gives referred customers a discount: applied, and labelled", async () => {
    const { checks } = standIn({ attributeReferral: async () => ({ ...credited, method: "DISCOUNT", discount: tenOff }) });
    const settled = await settleCodes(codes("res-10001"), checks);
    assert.deepEqual(settled.coupon, { code: "RES-10001", label: "Referral discount", percentOff: 10, months: 1, id: "promo_referral" });
    assert.equal(settled.metadata.referral_method, undefined);
  });

  it("the same discount is NOT applied when the customer typed no referral code (they were shown the full price)", async () => {
    const { checks } = standIn({ attributeReferral: async () => ({ ...credited, method: "DISCOUNT", discount: tenOff }) });
    const settled = await settleCodes(codes(), checks);
    assert.equal(settled.coupon, undefined);
    assert.equal(settled.metadata.referral_method, "commission_only");
    assert.equal(settled.metadata.reseller_id, "RES-10001");
  });

  it("an unknown referral code, or a platform that is away, never stops a payment", async () => {
    for (const state of ["none", "refused", "unavailable"] as const) {
      const { checks } = standIn({ attributeReferral: async () => ({ ...noAttribution, state, message: "This referral code was not recognised." }) });
      assert.deepEqual(await settleCodes(codes("NOPE"), checks), { coupon: undefined, metadata: {} });
    }
  });

  it("a partner's coupon with that partner's referral code: the coupon's discount is applied", async () => {
    const half = { type: "PERCENT" as const, value: 50, currency: null, stripePromotionCodeId: "promo_coupon" };
    const { checks, asked } = standIn({
      attributeReferral: async (input) => (asked.push(input), { ...credited, method: "DISCOUNT", discount: half, coupon: { valid: true, message: "", field: "couponCode" } }),
    });
    const settled = await settleCodes(codes("RES-10001", "faisal50"), checks);
    assert.equal(asked[0].couponCode, "faisal50");
    assert.deepEqual(settled.coupon, { code: "FAISAL50", label: undefined, percentOff: 50, months: 1, id: "promo_coupon" });
    assert.equal(settled.metadata.referral_method, undefined);
  });

  it("a free event code makes the first payment free, and only the first", async () => {
    const free = { type: "PERCENT" as const, value: 100, currency: null, stripePromotionCodeId: "promo_event" };
    const { checks } = standIn({
      attributeReferral: async () => ({ ...noAttribution, state: "attributed", metadata: { internal_product_id: "PROD-004", event_code: "EXPO" }, method: "DISCOUNT", discount: free, coupon: { valid: true, message: "", field: "couponCode" } }),
    });
    const settled = await settleCodes(codes("", "EXPO"), checks);
    assert.equal(settled.coupon?.percentOff, 100);
    assert.equal(settled.coupon?.months, 1);
    assert.equal(settled.metadata.event_code, "EXPO");
  });

  it("a partner's coupon with the wrong referral code is refused, saying which field to correct", async () => {
    const { checks } = standIn({
      attributeReferral: async () => ({ ...credited, coupon: { valid: false, message: "This coupon works only with the referral code of the reseller it was made for.", field: "referralCode" } }),
    });
    await assert.rejects(settleCodes(codes("RES-10002", "FAISAL50"), checks), refusal(422, "referralCode", /made for\. Correct the referral code or clear it, or clear the coupon field to continue at the full price\.$/));
  });

  it("a coupon the platform does not know is refused, never charged at full price in silence", async () => {
    const { checks } = standIn({ attributeReferral: async () => ({ ...noAttribution, state: "refused", message: "This coupon was not recognised.", field: "couponCode" }) });
    await assert.rejects(settleCodes(codes("", "NOPE"), checks), refusal(422, "couponCode", /not recognised\. Correct it, or clear the coupon field/));
  });

  it("a coupon that cannot be checked right now stops the payment with a way forward", async () => {
    const { checks } = standIn({ attributeReferral: async () => ({ ...noAttribution, state: "unavailable" }) });
    await assert.rejects(settleCodes(codes("", "FAISAL50"), checks), refusal(503, "couponCode", /try again in a moment, or clear the coupon field/));
  });

  it("without the platform, only a code made in Stripe for this website works", async () => {
    const { checks, asked } = standIn({ partnersConfigured: () => false });
    await assert.rejects(settleCodes(codes("", "FAISAL50"), checks), refusal(422, "couponCode", /isn't valid/));
    assert.equal(asked.length, 0);
  });

  it("a code made in Stripe for this website is applied as it is; the referral then gives commission only", async () => {
    const own = { id: "promo_own", code: "WEB20", percentOff: 20, months: 3 };
    const { checks, asked } = standIn({
      findStripeCode: async () => ({ kind: "own", coupon: own }),
      attributeReferral: async (input) => (asked.push(input), { ...credited, method: "DISCOUNT", discount: tenOff }),
    });
    const settled = await settleCodes(codes("RES-10001", "WEB20"), checks);
    assert.equal(asked[0].couponCode, "", "the platform is not asked about a code it did not make");
    assert.deepEqual(settled.coupon, own);
    assert.equal(settled.metadata.referral_method, "commission_only");
  });

  // The industry pages charge in US dollars since 24 Dec 2026 (they charged in AED before).
  it("a fixed amount off in another currency cannot be applied to a US dollar order", async () => {
    const aed = { type: "FIXED" as const, value: 1000, currency: "aed", stripePromotionCodeId: "promo_aed" };
    const { checks } = standIn({ attributeReferral: async () => ({ ...credited, method: "DISCOUNT", discount: aed, coupon: { valid: true, message: "", field: "couponCode" } }) });
    await assert.rejects(settleCodes(codes("", "TENAED"), checks), refusal(422, "couponCode", /clear the coupon field/));
  });

  it("a fixed amount off in US dollars is applied to a US dollar order", async () => {
    const usd = { type: "FIXED" as const, value: 1000, currency: "usd", stripePromotionCodeId: "promo_usd" };
    const { checks } = standIn({ attributeReferral: async () => ({ ...credited, method: "DISCOUNT", discount: usd, coupon: { valid: true, message: "", field: "couponCode" } }) });
    const settled = await settleCodes(codes("", "TENUSD"), checks);
    assert.equal(settled.coupon?.amountOff, 1000);
  });
});

describe("the payment page: what the codes are worth", () => {
  it("says who referred the customer, and shows the referral's own discount", async () => {
    const { checks } = standIn({ validateReferral: async () => ({ ...noReferral, state: "valid", reseller: "Faisal Trading", discount: tenOff }) });
    assert.deepEqual(await checkCodes(codes("res-10001"), checks), {
      referral: { valid: true, message: "Referred by Faisal Trading." },
      coupon: { code: "RES-10001", label: "Referral discount", percentOff: 10, months: 1 },
    });
  });

  it("a referral code that is not known is said so; a platform that is away says nothing", async () => {
    const unknown = standIn({ validateReferral: async () => ({ ...noReferral, state: "invalid", message: "This referral code was not recognised." }) });
    assert.deepEqual(await checkCodes(codes("NOPE"), unknown.checks), { referral: { valid: false, message: "This referral code was not recognised.", moveToCoupon: false }, coupon: undefined });
    assert.deepEqual(await checkCodes(codes("RES-10001"), standIn().checks), { coupon: undefined });
  });

  it("a coupon typed in the referral field is to be moved to the coupon field", async () => {
    const { checks } = standIn({ validateReferral: async () => ({ ...noReferral, state: "invalid", message: "This is a coupon, not a referral code.", isCoupon: true }) });
    assert.equal((await checkCodes(codes("EXPO"), checks)).referral?.moveToCoupon, true);
  });

  it("a platform coupon wins over the referral's own discount, and never shows a Stripe id", async () => {
    const { checks } = standIn({
      validateReferral: async () => ({ ...noReferral, state: "valid", reseller: "Faisal Trading", discount: tenOff }),
      validateCoupon: async () => ({ ...noCoupon, state: "valid", code: "FAISAL50", discount: { type: "PERCENT", value: 50, currency: null, stripePromotionCodeId: "promo_coupon" } }),
    });
    assert.deepEqual((await checkCodes(codes("RES-10001", "faisal50"), checks)).coupon, { code: "FAISAL50", label: undefined, percentOff: 50, months: 1 });
  });

  it("a refused coupon says why and where", async () => {
    const wrong = standIn({ validateCoupon: async () => ({ ...noCoupon, state: "invalid", message: "This coupon works only with the referral code of the reseller it was made for.", field: "referralCode" }) });
    await assert.rejects(checkCodes(codes("", "FAISAL50"), wrong.checks), refusal(422, "referralCode", /made for/));
    await assert.rejects(checkCodes(codes("", "FAISAL50"), standIn().checks), refusal(503, "couponCode", /couldn't check/));
    await assert.rejects(checkCodes(codes("", "FAISAL50"), standIn({ partnersConfigured: () => false }).checks), refusal(422, "couponCode", /isn't valid/));
  });

  it("a code made in Stripe for this website is shown without its Stripe id", async () => {
    const { checks } = standIn({ findStripeCode: async () => ({ kind: "own", coupon: { id: "promo_own", code: "WEB20", percentOff: 20, months: 3 } }) });
    assert.deepEqual((await checkCodes(codes("", "web20"), checks)).coupon, { code: "WEB20", percentOff: 20, amountOff: undefined, months: 3, minimum: undefined });
  });
});

describe("a coupon code looked up in Stripe", () => {
  const realFetch = globalThis.fetch;
  const after = Math.floor(Date.UTC(2026, 11, 20) / 1000);
  afterEach(() => {
    globalThis.fetch = realFetch;
    delete process.env.STRIPE_SECRET_KEY;
  });

  /** Stripe answering a promotion-code search with this one code (or none). */
  function stripeHas(promotion?: Record<string, unknown>) {
    process.env.STRIPE_SECRET_KEY = "sk_test_not_a_real_key";
    globalThis.fetch = (async (url: string) => {
      assert.match(String(url), /^https:\/\/api\.stripe\.com\/v1\/promotion_codes\?/);
      return new Response(JSON.stringify({ data: promotion ? [promotion] : [] }), { status: 200 });
    }) as typeof fetch;
  }
  const coupon = (over: Record<string, unknown> = {}) => ({ valid: true, percent_off: 100, amount_off: null, currency: null, duration: "forever", duration_in_months: null, metadata: {}, ...over });
  const promo = (over: Record<string, unknown> = {}) => ({ id: "promo_1", code: "FREE", created: after, metadata: {}, coupon: coupon(), ...over });

  it("nothing under that text", async () => {
    stripeHas();
    assert.deepEqual(await findStripeCode("NOPE"), { kind: "none" });
  });

  it("a code made for a form (no `form` mark for this website) does not exist here, however generous", async () => {
    stripeHas(promo());
    assert.deepEqual(await findStripeCode("FREE"), { kind: "none" });
    stripeHas(promo({ metadata: { form: "xray, bae" } }));
    assert.deepEqual(await findStripeCode("FREE"), { kind: "none" });
  });

  it("a code marked for this website, on the code or on its coupon, is applied as Stripe has it", async () => {
    stripeHas(promo({ metadata: { form: "website" }, coupon: coupon({ percent_off: 20, duration: "repeating", duration_in_months: 3 }) }));
    assert.deepEqual(await findStripeCode("FREE"), { kind: "own", coupon: { id: "promo_1", code: "FREE", percentOff: 20, amountOff: undefined, months: 3, minimum: undefined } });
    stripeHas(promo({ coupon: coupon({ percent_off: 15, duration: "once", metadata: { form: "All" } }) }));
    assert.equal((await findStripeCode("FREE")).kind, "own");
  });

  it("a code made before the forms' start date is not for this website even when marked", async () => {
    stripeHas(promo({ created: Math.floor(Date.UTC(2026, 9, 1) / 1000), metadata: { form: "website" } }));
    assert.deepEqual(await findStripeCode("FREE"), { kind: "none" });
  });

  it("a code the Partners platform made is left to the platform", async () => {
    stripeHas(promo({ metadata: { source: "eurodigital-partners" } }));
    assert.deepEqual(await findStripeCode("FREE"), { kind: "partner" });
    stripeHas(promo({ coupon: coupon({ metadata: { source: "eurodigital-partners" } }) }));
    assert.deepEqual(await findStripeCode("FREE"), { kind: "partner" });
  });

  it("a website code that cannot work on a US dollar order is refused in words", async () => {
    stripeHas(promo({ metadata: { form: "website" }, coupon: coupon({ percent_off: null, amount_off: 1000, currency: "aed" }) }));
    await assert.rejects(findStripeCode("FREE"), refusal(422, "couponCode", /can't be used/));
    stripeHas(promo({ metadata: { form: "website" }, coupon: coupon({ valid: false }) }));
    await assert.rejects(findStripeCode("FREE"), refusal(422, "couponCode", /isn't valid/));
  });
});

// ── The plans of the payment popup (monthly or yearly, in US dollars) ──
import { openPlanPayment, type PlanDeps } from "../api/payment/plan.ts";
import { quotePlan } from "../src/utils/planQuote.ts";

const STARTUP = "https://buy.stripe.com/5kQ4gtaHPcyH8dOcsmcEw00"; // automation-startup: USD 399 every month
const WEBSITE = "https://buy.stripe.com/00w8wJ17f9mveCcdwqcEw05"; // website-basic: USD 300, paid once

describe("a plan's price with a code", () => {
  it("no code: what the list says, in cents, by the month and by the year", () => {
    const monthly = quotePlan("automation-startup", "monthly");
    assert.deepEqual([monthly.dueToday, monthly.nextPayment, monthly.discount, monthly.couponApplies], [39900, 39900, 0, false]);
    const yearly = quotePlan("automation-startup", "yearly");
    assert.deepEqual([yearly.dueToday, yearly.yearlySaving, yearly.interval], [39900 * 11, 39900, "year"]);
    const chatbot = quotePlan("chatbot-whatsapp", "monthly");
    assert.deepEqual([chatbot.setup, chatbot.dueToday, chatbot.nextPayment], [60000, 69700, 9700]);
    const website = quotePlan("website-basic", "monthly");
    assert.deepEqual([website.dueToday, website.lines.some((line) => line.monthly)], [30000, false]);
  });

  it("a platform code takes its share off the first payment only", () => {
    const quote = quotePlan("automation-startup", "monthly", false, { code: "EXPO", percentOff: 10, months: 1 });
    assert.deepEqual([quote.discount, quote.dueToday, quote.discountedPayments, quote.nextPayment], [3990, 35910, 0, 39900]);
    // Paid by the year, the first payment is the year: the code takes its share off all of it, once.
    const yearly = quotePlan("automation-startup", "yearly", false, { code: "EXPO", percentOff: 10, months: 1 });
    assert.deepEqual([yearly.discount, yearly.dueToday, yearly.discountedPayments, yearly.nextPayment], [43890, 438900 - 43890, 0, 438900]);
  });

  it("a percentage covers the setup fee and the first month", () => {
    // 15% of 600.00 + 97.00
    assert.equal(quotePlan("chatbot-whatsapp", "monthly", false, { code: "X", percentOff: 15, months: 1 }).discount, 10455);
  });

  it("a hand-made code can run for months, or for good", () => {
    const three = quotePlan("automation-startup", "monthly", false, { code: "WEB20", percentOff: 20, months: 3 });
    assert.deepEqual([three.dueToday, three.discountedPayments, three.nextPayment, three.laterPayment], [31920, 2, 31920, 39900]);
    assert.equal(quotePlan("automation-startup", "monthly", false, { code: "WEB20", percentOff: 20 }).discountedPayments, Infinity);
  });

  it("a fixed amount never takes more than the price, and a minimum is respected", () => {
    assert.equal(quotePlan("automation-startup", "monthly", false, { code: "BIG", amountOff: 99999, months: 1 }).dueToday, 0);
    const below = quotePlan("automation-startup", "monthly", false, { code: "MIN", percentOff: 50, months: 1, minimum: 50000 });
    assert.deepEqual([below.couponApplies, below.discount, below.dueToday], [false, 0, 39900]);
  });

  it("the optional add-on of a plan paid once is a subscription of its own", () => {
    const quote = quotePlan("website-basic", "monthly", true);
    assert.deepEqual([quote.setup, quote.month, quote.dueToday], [30000, 4900, 34900]);
  });
});

describe("opening a service plan's payment", () => {
  const customer = { email: "buyer@example.com", fullName: "Amna Buyer", company: "", phone: "+971501234567", referralCode: "RES-10001", couponCode: "" };
  const link = { id: "plink_1", url: STARTUP, automatic_tax: { enabled: true }, billing_address_collection: "auto" as const, phone_number_collection: { enabled: false }, subscription_data: { trial_period_days: null } };
  const monthlyItem = { description: "AI Startup", quantity: 1, price: { id: "price_startup", currency: "usd", unit_amount: 39900, recurring: { interval: "month" } } };

  /** Stripe and the platform, answering as told; `sent` keeps what Stripe was asked for. */
  function setUp(over: Partial<PlanDeps> = {}, session: Record<string, unknown> = {}) {
    const sent: any[] = [];
    const deps: PlanDeps = {
      settleCodes: async () => ({ coupon: undefined, metadata: { attribution_id: "ATTR-1", reseller_id: "RES-10001" } }),
      findLink: async () => ({ link, items: [monthlyItem] }),
      stripe: (async (method: string, path: string, params: any, key?: string) => {
        sent.push({ method, path, params, key });
        return { id: "cs_test_plan1", url: "https://checkout.stripe.com/c/pay/cs_test_plan1", currency: "usd", amount_subtotal: 39900, total_details: { amount_discount: 0 }, ...session };
      }) as PlanDeps["stripe"],
      ...over,
    };
    return { deps, sent };
  }
  const ask = (body: Record<string, unknown>, deps: PlanDeps) =>
    openPlanPayment({ method: "POST", headers: { host: "www.eurodigi.ai" }, body: { orderId: "o1", plan: "automation-startup", customer, expectedToday: 39900, page: "/services/ai-business-automation", ...body } }, deps);

  it("opens the link's own payment, with the platform's details on it", async () => {
    const { deps, sent } = setUp();
    assert.deepEqual(await ask({}, deps), { url: "https://checkout.stripe.com/c/pay/cs_test_plan1" });
    const { params, key } = sent[0];
    assert.equal(sent[0].path, "checkout/sessions");
    assert.equal(params.mode, "subscription");
    assert.deepEqual(params.line_items, [{ price: "price_startup", quantity: 1 }]);
    assert.deepEqual(params.automatic_tax, { enabled: true });
    assert.equal(params.billing_address_collection, "auto");
    assert.equal(params.phone_number_collection, undefined);
    assert.equal(params.discounts, undefined);
    assert.equal(params.customer_email, "buyer@example.com");
    assert.equal(params.metadata.source, "eurodigi-website");
    assert.equal(params.metadata.item_label, "AI Startup");
    assert.equal(params.metadata.attribution_id, "ATTR-1");
    assert.equal(params.metadata.referral_code, "RES-10001");
    assert.deepEqual(params.subscription_data.metadata, params.metadata);
    assert.equal(params.success_url, "https://www.eurodigi.ai/services/ai-business-automation?session_id={CHECKOUT_SESSION_ID}");
    assert.equal(params.cancel_url, "https://www.eurodigi.ai/services/ai-business-automation?cancelled=1&plan=automation-startup");
    assert.match(key, /^plan-[0-9a-f]{64}$/);
  });

  it("a plan paid once is a single payment, with no subscription details", async () => {
    const once = { description: "Basic Build", quantity: 1, price: { id: "price_website", currency: "usd", unit_amount: 30000, recurring: null } };
    const { deps, sent } = setUp({ findLink: async () => ({ link: { ...link, url: WEBSITE, customer_creation: "always" as const }, items: [once] }) }, { amount_subtotal: 30000 });
    await ask({ plan: "website-basic", expectedToday: 30000 }, deps);
    assert.equal(sent[0].params.mode, "payment");
    assert.equal(sent[0].params.subscription_data, undefined);
    assert.equal(sent[0].params.customer_creation, "always");
  });

  it("a checked discount is attached as its Stripe promotion code", async () => {
    const { deps, sent } = setUp({ settleCodes: async () => ({ coupon: { id: "promo_1", code: "EXPO", percentOff: 10, months: 1 }, metadata: {} }) }, { total_details: { amount_discount: 3990 } });
    await ask({ expectedToday: 35910 }, deps);
    assert.deepEqual(sent[0].params.discounts, [{ promotion_code: "promo_1" }]);
  });

  it("asks the platform about the codes in US dollars", async () => {
    let currency = "";
    const { deps } = setUp({ settleCodes: async (_codes, _checks, asked) => ((currency = String(asked)), { coupon: undefined, metadata: {} }) });
    await ask({}, deps);
    assert.equal(currency, "usd");
  });

  it("a total that is not the one on show is refused before Stripe is asked", async () => {
    const { deps, sent } = setUp();
    await assert.rejects(ask({ expectedToday: 100 }, deps), (error: unknown) => error instanceof PaymentError && error.status === 409);
    assert.equal(sent.length, 0);
  });

  it("only the plans in the popup's list can be opened, and the details are checked", async () => {
    const { deps, sent } = setUp();
    await assert.rejects(ask({ plan: "https://buy.stripe.com/somethingElse" }, deps), (error: unknown) => error instanceof PaymentError && error.status === 422);
    // A plan without a payment link is sold by api/payment/checkout only.
    await assert.rejects(ask({ plan: "chatbot-whatsapp" }, deps), (error: unknown) => error instanceof PaymentError && error.status === 422);
    await assert.rejects(ask({ plan: "toString" }, deps), (error: unknown) => error instanceof PaymentError && error.status === 422);
    await assert.rejects(ask({ customer: { ...customer, email: "nope" } }, deps), (error: unknown) => error instanceof PaymentError && error.field === "email");
    assert.equal(sent.length, 0);
  });

  it("a refused coupon stops the payment with its reason", async () => {
    const { deps, sent } = setUp({ settleCodes: async () => { throw new PaymentError(422, "This coupon was not recognised. Correct it, or clear the coupon field to continue at the full price.", "couponCode"); } });
    await assert.rejects(ask({}, deps), (error: unknown) => error instanceof PaymentError && error.field === "couponCode");
    assert.equal(sent.length, 0);
  });

  it("when Stripe's link cannot be read and no discount is owed, the customer goes to the link itself", async () => {
    const { deps } = setUp({ findLink: async () => { throw new Error("No active payment link"); } });
    assert.deepEqual(await ask({}, deps), { url: `${STARTUP}?prefilled_email=buyer%40example.com`, recorded: false });
  });

  it("when Stripe's price is not the one on show, that payment page is closed and the link is used", async () => {
    const { deps, sent } = setUp({}, { amount_subtotal: 49900 });
    assert.equal((await ask({}, deps) as { recorded?: boolean }).recorded, false);
    assert.equal(sent[1].path, "checkout/sessions/cs_test_plan1/expire");
  });

  it("when a discount is owed and cannot be applied, nobody is sent to pay the full price", async () => {
    const { deps } = setUp({
      settleCodes: async () => ({ coupon: { id: "promo_1", code: "EXPO", percentOff: 10, months: 1 }, metadata: {} }),
      stripe: (async () => { throw new Error("Stripe answered 400: This promotion code cannot be redeemed"); }) as PlanDeps["stripe"],
    });
    await assert.rejects(ask({ expectedToday: 35910 }, deps), (error: unknown) => error instanceof PaymentError && error.status === 503 && /couldn't apply your discount/.test(error.message));
  });

  it("a look at a plan opens nothing and says whether Stripe's price is the one on show", async () => {
    const { deps, sent } = setUp();
    assert.deepEqual(await ask({ check: true, customer: undefined }, deps), { found: true, monthly: true, currency: "usd", priceMatches: true });
    const dearer = setUp({ findLink: async () => ({ link, items: [{ ...monthlyItem, price: { ...monthlyItem.price, unit_amount: 49900 } }] }) });
    assert.equal((await ask({ check: true }, dearer.deps) as { priceMatches: boolean }).priceMatches, false);
    assert.equal(sent.length + dearer.sent.length, 0);
  });

  it("the page to return to cannot be pointed anywhere else", async () => {
    const { deps, sent } = setUp();
    await ask({ page: "//evil.example/x" }, deps);
    assert.equal(sent[0].params.success_url, "https://www.eurodigi.ai/?session_id={CHECKOUT_SESSION_ID}");
  });
});

// ── The price list the customer account page reads (api/payment/plans) ──
import { listPlans } from "../api/payment/plans.ts";
import { plans as sitePlans } from "../src/data/plans.ts";

describe("the price list for the customer account page", () => {
  const list = listPlans();
  const plan = (id: string) => list.plans.find((entry) => entry.id === id)!;

  it("lists every plan with a subscription, at the prices the popup charges by the month and by the year", () => {
    const withSubscription = Object.entries(sitePlans).filter(([, entry]) => "monthly" in entry && entry.monthly);
    assert.equal(list.plans.length, withSubscription.length);
    assert.equal(list.currency, "usd");
    for (const entry of list.plans) {
      assert.equal(entry.monthly, quotePlan(entry.id, "monthly").nextPayment, entry.id);
      assert.equal(entry.yearly, quotePlan(entry.id, "yearly").nextPayment, entry.id);
      assert.deepEqual(list.items[entry.id], { name: `${entry.category}: ${entry.name}`, monthly: entry.monthly, yearly: entry.yearly });
    }
  });

  it("groups the sizes of one thing into a family, and nothing else", () => {
    assert.deepEqual(["talk-time-startup", "talk-time-business", "talk-time-professional"].map((id) => plan(id).family), ["talk", "talk", "talk"]);
    assert.deepEqual([plan("widget-starter").family, plan("widget-starter").familyName], ["widget", "AI Voice Widget"]);
    assert.deepEqual([plan("edcrm-basic").familyName, plan("automation-startup").familyName], ["ED-CRM", "AI Business Automation"]);
    // The same price under four names is not a ladder, and a plan with a setup fee is not a size of another.
    assert.equal(plan("chatbot-whatsapp").family, undefined);
    assert.equal(plan("avatar-web-calling").family, undefined);
    assert.equal(plan("avatar-advanced").family, "avatar");
  });

  it("names every subscription an industry page or an add-on can sell, by the id its Stripe product carries", () => {
    assert.deepEqual(list.items["healthcare-solution-1"], { name: "Healthcare: Appointment calling agent with reminders", monthly: 9700, yearly: 106700 });
    assert.ok(list.items["healthcare-solution-3-chatbots-3"] && list.items["real-estate-addon-4"] && list.items["website-basic-maintenance"]);
    assert.equal(list.items["website-basic-maintenance"].monthly, 4900);
    // No one-time fee is in it.
    assert.equal(Object.keys(list.items).some((id) => id.endsWith("-setup")), false);
  });
});
