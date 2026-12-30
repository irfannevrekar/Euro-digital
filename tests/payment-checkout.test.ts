// The website's own checkout (api/payment/checkout), end to end against stand-ins on this machine
// for Stripe and for the Partners platform: an industry order and a popup plan, by the month and
// by the year, with a referral code and with a coupon. Nothing here reaches the real services.
import assert from "node:assert/strict";
import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, beforeEach, describe, it } from "node:test";

type Call = { method: string; path: string; params: URLSearchParams; json?: Record<string, unknown>; key?: string };

const calls: Call[] = [];
/** Prices the stand-in already knows, by lookup key. */
const prices = new Map<string, { id: string; amount: number }>();
/** What the platform stand-in says to an "attribute" call. */
let attribution: Record<string, unknown> = { attributed: false };
/** Percent taken off by the promotion code "promo_expo". */
const PROMO_PERCENT = 10;

const read = (request: IncomingMessage) =>
  new Promise<string>((resolve) => {
    let body = "";
    request.on("data", (chunk) => (body += chunk));
    request.on("end", () => resolve(body));
  });

const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", "http://localhost");
  const body = await read(request);
  const send = (status: number, json: unknown) => {
    response.writeHead(status, { "Content-Type": "application/json" });
    response.end(JSON.stringify(json));
  };

  // ── The Partners platform ──
  if (url.pathname.startsWith("/api/v1/referrals/")) {
    calls.push({ method: request.method!, path: url.pathname, params: new URLSearchParams(), json: JSON.parse(body) });
    return send(200, { data: attribution });
  }

  // ── Stripe ──
  const path = url.pathname.replace("/v1/", "");
  const params = request.method === "GET" ? url.searchParams : new URLSearchParams(body);
  calls.push({ method: request.method!, path, params, key: String(request.headers["idempotency-key"] ?? "") || undefined });

  if (path === "account") return send(200, { id: "acct_standin0001" });
  if (path === "tax/settings") return send(200, { status: "active" });
  if (path === "promotion_codes") return send(200, { data: [] });
  if (path === "prices" && request.method === "GET") {
    const wanted = [...params.entries()].filter(([name]) => name.startsWith("lookup_keys")).map(([, value]) => value);
    return send(200, { data: wanted.filter((key) => prices.has(key)).map((key) => ({ id: prices.get(key)!.id, lookup_key: key })) });
  }
  if (path === "products" && request.method === "GET") return send(200, { data: [] });
  if (path === "products") return send(200, { id: params.get("id") });
  if (path === "prices") {
    const key = params.get("lookup_key")!;
    prices.set(key, { id: `price_${prices.size + 1}`, amount: Number(params.get("unit_amount")) });
    return send(200, { id: prices.get(key)!.id, lookup_key: key });
  }
  if (path === "checkout/sessions") {
    // Adds the order up the way Stripe does: each line, less the promotion code's share of it.
    let subtotal = 0;
    for (let index = 0; params.has(`line_items[${index}][quantity]`); index++) {
      const priceId = params.get(`line_items[${index}][price]`);
      subtotal += priceId ? [...prices.values()].find((price) => price.id === priceId)!.amount : Number(params.get(`line_items[${index}][price_data][unit_amount]`));
    }
    const discount = params.get("discounts[0][promotion_code]") === "promo_expo" ? Math.round((subtotal * PROMO_PERCENT) / 100) : 0;
    return send(200, { id: "cs_test_standin", url: "https://checkout.stripe.com/c/pay/cs_test_standin", amount_total: subtotal - discount, total_details: { amount_tax: 0 } });
  }
  return send(404, { error: { message: `The stand-in has no ${path}` } });
});

let checkout: (request: unknown, response: unknown) => Promise<void>;

before(async () => {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  process.env.STRIPE_API_BASE = base;
  process.env.STRIPE_SECRET_KEY = "sk_test_local";
  process.env.PARTNERS_API_URL = base;
  process.env.PARTNERS_API_KEY = "standin";
  checkout = (await import("../api/payment/checkout.ts")).default as typeof checkout;
});

after(() => server.close());

beforeEach(() => {
  calls.length = 0;
  attribution = { attributed: false };
});

const customer = { email: "buyer@example.com", fullName: "Amna Buyer", company: "", phone: "+971501234567", referralCode: "", couponCode: "" };

async function post(body: Record<string, unknown>) {
  let status = 0;
  let json: Record<string, unknown> = {};
  await checkout(
    { method: "POST", headers: { host: "www.eurodigi.ai" }, body: { orderId: `order-${Math.random()}`, customer, ...body } },
    { setHeader: () => undefined, status: (code: number) => ({ json: (answer: Record<string, unknown>) => ((status = code), (json = answer)) }) },
  );
  return { status, json, session: calls.find((call) => call.method === "POST" && call.path === "checkout/sessions")?.params };
}

describe("the website's checkout, with the Partners platform connected", () => {
  it("a popup plan by the month: the platform's details are on the payment and on the subscription", async () => {
    attribution = { attributed: true, method: "COMMISSION", metadata: { attribution_id: "ATTR-1", reseller_id: "RES-10001" }, reseller: { displayName: "Test Partner" } };
    const { status, json, session } = await post({ plan: "chatbot-whatsapp", cycle: "monthly", customer: { ...customer, referralCode: "RES-10001" }, expectedTotal: 69700 });

    assert.deepEqual([status, json.url], [200, "https://checkout.stripe.com/c/pay/cs_test_standin"]);
    assert.equal(session!.get("mode"), "subscription");
    assert.equal(session!.get("metadata[source]"), "eurodigi-website");
    assert.equal(session!.get("metadata[item_label]"), "AI Automated Chatbot · WhatsApp AI Automated Chatbot");
    assert.equal(session!.get("metadata[email]"), "buyer@example.com");
    assert.equal(session!.get("metadata[attribution_id]"), "ATTR-1");
    assert.equal(session!.get("metadata[reseller_name]"), "Test Partner");
    assert.equal(session!.get("metadata[billing_cycle]"), "Monthly");
    assert.equal(session!.get("subscription_data[metadata][attribution_id]"), "ATTR-1");
    assert.equal(session!.get("subscription_data[metadata][item_label]"), "AI Automated Chatbot · WhatsApp AI Automated Chatbot");
    assert.equal(session!.get("discounts[0][promotion_code]"), null);
    assert.equal(session!.get("success_url"), "https://www.eurodigi.ai/services/ai-automated-chatbot?session_id={CHECKOUT_SESSION_ID}");

    // The platform was asked once, with the referral code and the customer's email.
    const asked = calls.filter((call) => call.path === "/api/v1/referrals/attribute");
    assert.equal(asked.length, 1);
    assert.deepEqual([asked[0].json!.code, asked[0].json!.customerEmail], ["RES-10001", "buyer@example.com"]);
  });

  it("a customer from a regional website comes back to that website", async () => {
    const plan = await post({ plan: "chatbot-whatsapp", cycle: "monthly", expectedTotal: 69700, region: "india" });
    assert.equal(plan.session!.get("success_url"), "https://www.eurodigi.ai/india/services/ai-automated-chatbot?session_id={CHECKOUT_SESSION_ID}");
    assert.match(plan.session!.get("cancel_url")!, /^https:\/\/www\.eurodigi\.ai\/india\/services\/ai-automated-chatbot\?cancelled=1&plan=chatbot-whatsapp/);

    // Only the regions of the website count, whatever is sent.
    calls.length = 0;
    const unknown = await post({ plan: "chatbot-whatsapp", cycle: "monthly", expectedTotal: 69700, region: "//elsewhere.example" });
    assert.equal(unknown.session!.get("success_url"), "https://www.eurodigi.ai/services/ai-automated-chatbot?session_id={CHECKOUT_SESSION_ID}");
  });

  it("a popup plan by the year with a platform coupon: the discount is on the year, once", async () => {
    attribution = {
      attributed: true,
      method: "DISCOUNT",
      metadata: { attribution_id: "ATTR-2" },
      discount: { type: "PERCENT", value: PROMO_PERCENT, currency: null, stripePromotionCodeId: "promo_expo" },
      enteredCoupon: { valid: true },
    };
    // 399 × 11 = 4,389.00, less 10%
    const { status, session } = await post({ plan: "automation-startup", cycle: "yearly", customer: { ...customer, couponCode: "EXPO" }, expectedTotal: 438900 - 43890 });

    assert.equal(status, 200);
    assert.equal(session!.get("discounts[0][promotion_code]"), "promo_expo");
    assert.equal(session!.get("metadata[billing_cycle]"), "Yearly");
    assert.equal(session!.get("metadata[coupon_code]"), "EXPO");
    assert.equal(session!.get("metadata[item_label]"), "AI Business Automation · AI Startup");
  });

  it("a coupon the platform refuses stops the payment, and Stripe is not asked for a payment page", async () => {
    attribution = { attributed: true, method: "COMMISSION", metadata: {}, enteredCoupon: { valid: false, message: "This coupon has expired.", field: "couponCode" } };
    const { status, json, session } = await post({ plan: "automation-startup", cycle: "monthly", customer: { ...customer, couponCode: "OLD" }, expectedTotal: 39900 });

    assert.deepEqual([status, json.field], [422, "couponCode"]);
    assert.match(String(json.error), /This coupon has expired\. Correct it, or clear the coupon field/);
    assert.equal(session, undefined);
  });

  it("a total that is not the one on show is refused", async () => {
    const { status, session } = await post({ plan: "automation-startup", cycle: "yearly", expectedTotal: 39900 });
    assert.deepEqual([status, session], [409, undefined]);
  });

  it("an industry order: named for the sales list, with the same platform details", async () => {
    attribution = { attributed: true, method: "COMMISSION", metadata: { attribution_id: "ATTR-3" } };
    const { industries } = await import("../src/data/industries.ts");
    const { quoteOrder } = await import("../src/utils/industryQuote.ts");
    const industry = industries[0];
    const selection = { solutions: [1], addons: [1], cycle: "monthly" as const };
    const { status, session } = await post({ industry: industry.slug, ...selection, customer: { ...customer, referralCode: "RES-10001" }, expectedTotal: quoteOrder(industry, selection).dueToday });

    assert.equal(status, 200);
    assert.equal(session!.get("metadata[source]"), "eurodigi-website");
    assert.equal(session!.get("metadata[item_label]"), `${industry.title} · ${industry.solutions[0].title} + 1 add-on`);
    assert.equal(session!.get("metadata[attribution_id]"), "ATTR-3");
    assert.equal(session!.get("subscription_data[metadata][source]"), "eurodigi-website");
  });

  it("a look at an order opens nothing, sets nothing up and says what Stripe has", async () => {
    prices.clear();
    const look = await post({ check: true, plan: "talk-time-startup", cycle: "yearly", customer: undefined });
    assert.deepEqual(look.json, { order: "AI Agent Talk Time · AI Startup Talk time", dueToday: 165000, nextPayment: 165000, live: false, prices: { needed: 1, inStripe: 0 }, tax: "active" });
    assert.equal(calls.some((call) => call.method === "POST"), false);
    assert.equal(calls.some((call) => call.path.startsWith("/api/v1/referrals/")), false);

    // Once it has been sold, Stripe has its price.
    await post({ plan: "talk-time-startup", cycle: "yearly", expectedTotal: 165000 });
    const after = await post({ check: true, plan: "talk-time-startup", cycle: "yearly" });
    assert.deepEqual(after.json.prices, { needed: 1, inStripe: 1 });
  });

  it("a plan paid once has no subscription to open here", async () => {
    const { status } = await post({ plan: "website-basic", cycle: "monthly", expectedTotal: 30000 });
    assert.equal(status, 422);
  });
});
