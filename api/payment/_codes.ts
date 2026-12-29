/**
 * What a referral code and a coupon code do to an order: the same rules as the checkout forms.
 *
 *   - A referral code names the reseller (or distributor) who sent the customer. The Partners
 *     platform checks it, and the sale is recorded there under that partner. It never blocks a
 *     payment: an unknown code, or a platform that cannot be reached, leaves the price as it is.
 *   - A coupon code is looked up in Stripe first. One made directly in Stripe for this website is
 *     applied as it is. Any other is checked by the platform together with the referral code: a
 *     coupon made for a partner works only with that partner's referral code, an event code works
 *     on its own, a reward coupon works for the customer it was made for.
 *   - A typed coupon is either applied or the customer is told why not. Nobody is sent to pay the
 *     full price after being shown a discount.
 *   - Stripe takes one promotion code per payment: with a coupon, the referral gives no discount
 *     of its own (the partner is still credited).
 */
import { industryPricing } from "../../src/data/industryPricing.js";
import type { Coupon } from "../../src/utils/industryQuote.js";
import { attributeReferral, partnersConfigured, validateCoupon, validateReferral, type PartnerDiscount } from "./_partners.js";
import { findStripeCode, PaymentError, type AppliedCoupon } from "./_stripe.js";

/** How the platform recognises a sale as coming from this website (the product's source key). */
export const SOURCE = "eurodigi-website";

const FULL_PRICE = "clear the coupon field to continue at the full price";

export type CodeChecks = {
  partnersConfigured: typeof partnersConfigured;
  findStripeCode: typeof findStripeCode;
  validateReferral: typeof validateReferral;
  validateCoupon: typeof validateCoupon;
  attributeReferral: typeof attributeReferral;
};

const live: CodeChecks = { partnersConfigured, findStripeCode, validateReferral, validateCoupon, attributeReferral };

type Codes = { email: string; referralCode: string; couponCode: string };

/** What the industry payment pages charge in. The service plans of the popup charge in "usd". */
const PAGES_CURRENCY = industryPricing.currency.toLowerCase();

/** A platform discount as the price calculation takes it. Platform coupons cover one payment. */
function fromPlatform(discount: PartnerDiscount | null, currency: string, code: string, label?: string): Coupon | undefined {
  if (!discount || !(discount.value > 0)) return undefined;
  if (discount.type === "PERCENT") return { code, label, percentOff: discount.value, months: 1 };
  if (String(discount.currency).toLowerCase() !== currency) return undefined;
  return { code, label, amountOff: discount.value, months: 1 };
}

export type CodesAnswer = {
  /** The discount to show in the order summary. */
  coupon?: Coupon;
  /** What to say under the referral field. */
  referral?: { valid: boolean; message: string; moveToCoupon?: boolean };
};

/** For the payment page: what the typed codes are worth. Records nothing. */
export async function checkCodes({ email, referralCode, couponCode }: Codes, checks = live, currency = PAGES_CURRENCY): Promise<CodesAnswer> {
  const answer: CodesAnswer = {};
  let referralDiscount: Coupon | undefined;

  // The three look-ups do not wait for one another, so the answer is back in the time of the
  // slowest one. The platform's word on the coupon is only used if Stripe does not know the code
  // as one made for this website.
  const [referral, found, platformCoupon] = await Promise.all([
    referralCode ? checks.validateReferral(referralCode, email) : undefined,
    couponCode ? checks.findStripeCode(couponCode, currency) : undefined,
    couponCode && checks.partnersConfigured() ? checks.validateCoupon(couponCode, referralCode, email) : undefined,
  ]);

  if (referral?.state === "valid") {
    answer.referral = { valid: true, message: referral.reseller ? `Referred by ${referral.reseller}.` : "Referral code applied." };
    referralDiscount = fromPlatform(referral.discount, currency, referralCode.toUpperCase(), "Referral discount");
  } else if (referral?.state === "invalid") {
    answer.referral = { valid: false, message: referral.message, moveToCoupon: referral.isCoupon && !couponCode };
  }

  if (!couponCode) {
    answer.coupon = referralDiscount;
    return answer;
  }

  if (found?.kind === "own") {
    const { code, percentOff, amountOff, months, minimum } = found.coupon;
    answer.coupon = { code, percentOff, amountOff, months, minimum };
    return answer;
  }
  if (!platformCoupon) throw new PaymentError(422, "This coupon code isn't valid.", "couponCode");

  if (platformCoupon.state === "unavailable") {
    throw new PaymentError(503, "We couldn't check this coupon just now. Please try again in a moment.", "couponCode");
  }
  if (platformCoupon.state === "invalid") throw new PaymentError(422, platformCoupon.message, platformCoupon.field);

  answer.coupon = fromPlatform(platformCoupon.discount, currency, platformCoupon.code);
  if (!answer.coupon) throw new PaymentError(422, "This coupon code can't be used for these services.", "couponCode");
  return answer;
}

export type Settled = {
  /** The discount to apply, with its Stripe promotion code. */
  coupon?: AppliedCoupon;
  /** Goes on the Stripe payment: how the platform credits the sale to the partner. */
  metadata: Record<string, string>;
};

/** For the payment itself: settles the discount and records who referred the customer. */
export async function settleCodes({ email, referralCode, couponCode }: Codes, checks = live, currency = PAGES_CURRENCY): Promise<Settled> {
  let coupon: AppliedCoupon | undefined;
  let platformCoupon = "";

  if (couponCode) {
    const found = await checks.findStripeCode(couponCode, currency);
    if (found.kind === "own") coupon = found.coupon;
    else if (checks.partnersConfigured()) platformCoupon = couponCode;
    else throw new PaymentError(422, `This coupon code isn't valid. Correct it, or ${FULL_PRICE}.`, "couponCode");
  }

  const referral = await checks.attributeReferral({ referralCode, couponCode: platformCoupon, email });
  const promotionCode = referral.discount?.stripePromotionCodeId;

  if (platformCoupon) {
    if (referral.state === "unavailable") {
      throw new PaymentError(503, `We couldn't check this coupon just now. Please try again in a moment, or ${FULL_PRICE}.`, "couponCode");
    }
    const applied = referral.state === "attributed" && referral.coupon?.valid && promotionCode
      ? fromPlatform(referral.discount, currency, platformCoupon.toUpperCase())
      : undefined;

    if (!applied || !promotionCode) {
      const inReferral = (referral.state === "attributed" ? referral.coupon?.field : referral.field) === "referralCode";
      const why = (referral.state === "attributed" ? referral.coupon?.message : referral.message) || "This coupon code isn't valid.";
      throw new PaymentError(
        422,
        `${why} ${inReferral ? "Correct the referral code or clear it" : "Correct it"}, or ${FULL_PRICE}.`,
        inReferral ? "referralCode" : "couponCode",
      );
    }
    coupon = { ...applied, id: promotionCode };
  }

  const metadata: Record<string, string> = {};
  if (referral.state === "attributed") {
    Object.assign(metadata, referral.metadata);
    if (referral.resellerName) metadata.reseller_name = referral.resellerName;

    // A referral's own discount is applied only when the customer typed the referral code, so
    // the total they were shown is the total they pay.
    const own = !coupon && referralCode && promotionCode && referral.method === "DISCOUNT"
      ? fromPlatform(referral.discount, currency, referralCode.toUpperCase(), "Referral discount")
      : undefined;

    if (own && promotionCode) coupon = { ...own, id: promotionCode };
    else if (referral.method === "DISCOUNT" && !platformCoupon) metadata.referral_method = "commission_only";
  }

  return { coupon, metadata };
}
