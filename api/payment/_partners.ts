/**
 * Client for the EuroDigital Partners platform (partner.edbizsol.com), the same one the checkout
 * forms use. The platform knows which reseller a customer belongs to and whether a coupon is valid
 * for them, and hands back what a Stripe payment needs so the sale is recorded there with who
 * referred it, the coupon and the reward points.
 *
 * It can never block a plain sale: when it is not set up, slow or down, every function answers
 * "unavailable" and a payment without a coupon carries on.
 *
 * Env: PARTNERS_API_KEY   the website product's key (platform: Admin → Products → API keys)
 *      PARTNERS_API_URL   optional; https://partner.edbizsol.com when not set
 */
import { stripeBase } from "./_stripe.js";

type Json = Record<string, unknown>;

/** A discount as the platform describes it. FIXED values are in the smallest unit of `currency`. */
export type PartnerDiscount = { type: "PERCENT" | "FIXED"; value: number; currency: string | null; promotionCode?: string; stripePromotionCodeId?: string };

function config() {
  const base = (process.env.PARTNERS_API_URL || "https://partner.edbizsol.com").trim().replace(/\/+$/, "");
  const key = (process.env.PARTNERS_API_KEY || "").trim();
  return base.startsWith("http") && key ? { base, key } : null;
}

export const partnersConfigured = () => config() !== null;

// The Stripe account this website charges on (acct_…), sent with every call so the platform never
// hands back a coupon that lives in another Stripe account. Asked from Stripe once per server
// instance; when that fails the field is left out.
const account: { id: string | null; triedAt: number } = { id: null, triedAt: 0 };

async function stripeAccount() {
  const key = (process.env.STRIPE_SECRET_KEY || "").trim();
  if (account.id || !key || Date.now() - account.triedAt < 10 * 60_000) return account.id;
  account.triedAt = Date.now();
  try {
    const response = await fetch(`${stripeBase()}/v1/account`, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(3000) });
    const found = response.ok ? ((await response.json()) as Json) : null;
    if (found && typeof found.id === "string" && /^acct_\w{6,40}$/.test(found.id)) account.id = found.id;
  } catch {
    // Left out of the call.
  }
  return account.id;
}

/** → the platform's answer, or null when it cannot be used right now. */
async function call(path: "validate" | "attribute", body: Json): Promise<{ status: number; json: Json } | null> {
  const settings = config();
  if (!settings) return null;
  try {
    const acct = await stripeAccount();
    const response = await fetch(`${settings.base}/api/v1/referrals/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${settings.key}` },
      body: JSON.stringify(acct ? { ...body, stripeAccount: acct } : body),
      signal: AbortSignal.timeout(4000),
    });
    const json = (await response.json().catch(() => null)) as Json | null;
    // 401, 403, 429 and 5xx mean the connection itself is not working.
    if (!json || [401, 403, 429].includes(response.status) || response.status >= 500) {
      console.error(`Partners platform: ${path} answered ${response.status}`);
      return null;
    }
    return { status: response.status, json };
  } catch (error) {
    console.error(`Partners platform: ${path} failed:`, error instanceof Error ? error.name : error);
    return null;
  }
}

const clean = (value: unknown) => String(value ?? "").trim().toUpperCase().slice(0, 40);
const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

export type ReferralCheck = {
  state: "valid" | "invalid" | "unavailable";
  /** The name shown as "Referred by". */
  reseller: string;
  /** What the referral itself takes off, when the product gives referred customers a discount. */
  discount: PartnerDiscount | null;
  message: string;
  /** A coupon was typed in the referral field: it belongs in the coupon field. */
  isCoupon: boolean;
};

/** Checks a referral code for display. Records nothing. */
export async function validateReferral(referralCode: string, email: string): Promise<ReferralCheck> {
  const none: ReferralCheck = { state: "unavailable", reseller: "", discount: null, message: "", isCoupon: false };
  const answer = await call("validate", isEmail(email) ? { code: clean(referralCode), customerEmail: email } : { code: clean(referralCode) });
  const data = answer?.json.data as Json | undefined;
  if (!answer || answer.status !== 200 || !data) return none;
  if (!data.valid) {
    return { ...none, state: "invalid", message: String(data.message || "This referral code was not recognised."), isCoupon: data.kind === "coupon" };
  }
  const reseller = data.reseller as { displayName?: string; id?: string } | undefined;
  return {
    ...none,
    state: "valid",
    reseller: String(reseller?.displayName || reseller?.id || ""),
    discount: data.method === "DISCOUNT" ? ((data.discount as PartnerDiscount) ?? null) : null,
    isCoupon: data.kind === "coupon",
  };
}

export type CouponCheck = {
  state: "valid" | "invalid" | "unavailable";
  code: string;
  discount: PartnerDiscount | null;
  message: string;
  /** Which field the customer has to correct. */
  field: "couponCode" | "referralCode";
};

/**
 * Checks a coupon together with what is in the referral field: a coupon made for a reseller works
 * only with that reseller's referral code. Records nothing.
 */
export async function validateCoupon(couponCode: string, referralCode: string, email: string): Promise<CouponCheck> {
  const none: CouponCheck = { state: "unavailable", code: clean(couponCode), discount: null, message: "", field: "couponCode" };
  const answer = await call("validate", {
    coupon: clean(couponCode),
    ...(clean(referralCode) && { code: clean(referralCode) }),
    ...(isEmail(email) && { customerEmail: email }),
  });
  const data = answer?.json.data as Json | undefined;
  if (!answer || answer.status !== 200 || !data) return none;
  if (!data.valid || !data.discount) {
    return {
      ...none,
      state: "invalid",
      message: String((data.valid ? "" : data.message) || "This coupon code isn't valid."),
      field: data.field === "referral" ? "referralCode" : "couponCode",
    };
  }
  return { ...none, state: "valid", code: String(data.code ?? none.code), discount: data.discount as PartnerDiscount };
}

export type Attribution = {
  state: "attributed" | "none" | "refused" | "unavailable";
  /** Goes on the Stripe payment so the platform can credit it. */
  metadata: Record<string, string>;
  resellerName: string;
  /** "DISCOUNT" when `discount` is to be applied. */
  method: string;
  discount: PartnerDiscount | null;
  /** Set when a coupon was sent: whether its discount is the one in `discount`. */
  coupon: { valid: boolean; message: string; field: "couponCode" | "referralCode" } | null;
  /** For "refused": why, and which field to correct. */
  message: string;
  field: "couponCode" | "referralCode" | null;
};

const field = (name: unknown) => (name === "referral" ? "referralCode" : name === "coupon" ? "couponCode" : null);

/**
 * Records (or looks up) the referral for a customer just before they pay. The referral code may
 * be empty: a returning customer with a referral that is still live is credited to their reseller.
 */
export async function attributeReferral(input: { referralCode: string; couponCode: string; email: string }): Promise<Attribution> {
  const none: Attribution = { state: "none", metadata: {}, resellerName: "", method: "", discount: null, coupon: null, message: "", field: null };
  const email = input.email.trim().toLowerCase();
  const answer = await call("attribute", {
    ...(clean(input.referralCode) && { code: clean(input.referralCode) }),
    ...(clean(input.couponCode) && { coupon: clean(input.couponCode) }),
    customerReference: email,
    customerEmail: email,
  });
  if (!answer) return { ...none, state: "unavailable" };

  if (answer.status === 422) {
    const error = (answer.json.error ?? {}) as { message?: string; details?: { field?: string } };
    return { ...none, state: "refused", message: error.message || "", field: field(error.details?.field) };
  }
  const data = answer.json.data as Json | undefined;
  if (!data?.attributed) return none;

  const metadata: Record<string, string> = {};
  for (const [name, value] of Object.entries((data.metadata ?? {}) as Json)) {
    if (typeof value === "string" && /^[a-z0-9_]{1,40}$/.test(name)) metadata[name] = value.slice(0, 500);
  }
  const entered = data.enteredCoupon as { valid?: boolean; message?: string; field?: string } | null | undefined;
  return {
    ...none,
    state: "attributed",
    metadata,
    resellerName: String((data.reseller as { displayName?: string } | undefined)?.displayName ?? "").slice(0, 120),
    method: String(data.method ?? ""),
    discount: (data.discount as PartnerDiscount) ?? null,
    coupon: entered ? { valid: Boolean(entered.valid), message: entered.message || "", field: field(entered.field) ?? "couponCode" } : null,
  };
}
