import { customerLimits, findCustomerErrors, type Customer } from "../../src/utils/checkoutCustomer.js";
import { checkCodes } from "./_codes.js";
import { endpoint, PaymentError, readBody } from "./_stripe.js";

/**
 * Tells the payment page what the typed referral code and coupon code are worth, so it can say
 * who referred the customer and show the new total. Nothing is recorded here.
 */
export default endpoint("POST", async (request) => {
  const body = readBody(request);
  const text = (name: keyof Customer) => String(body[name] ?? "").trim().slice(0, customerLimits[name]);
  const codes = { email: text("email"), referralCode: text("referralCode"), couponCode: text("couponCode") };
  const problems = findCustomerErrors({ ...codes, fullName: "", company: "", phone: "" });

  if (problems.couponCode) throw new PaymentError(422, "This coupon code isn't valid.", "couponCode");
  if (problems.referralCode) throw new PaymentError(422, "This referral code isn't valid.", "referralCode");
  if (!codes.referralCode && !codes.couponCode) throw new PaymentError(422, "Enter a code first.", "couponCode");

  // An email that is not complete yet is left out: some coupons are checked for the person using them.
  // The service plans of the payment popup are charged in US dollars; so are the industry pages since 24 Dec 2026 (dirhams before).
  return checkCodes({ ...codes, email: problems.email ? "" : codes.email }, undefined, body.currency === "usd" ? "usd" : undefined);
});
