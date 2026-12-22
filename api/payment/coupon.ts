import { customerLimits } from "../../src/utils/checkoutCustomer.js";
import { endpoint, findCoupon, PaymentError, readBody } from "./_stripe.js";

/** Tells the payment page what a coupon code is worth, so it can show the new total. */
export default endpoint("POST", async (request) => {
  const { couponCode } = readBody(request);

  if (typeof couponCode !== "string" || !couponCode.trim() || couponCode.length > customerLimits.couponCode) {
    throw new PaymentError(422, "This coupon code isn't valid.", "couponCode");
  }

  const { code, percentOff, amountOff, months, minimum } = await findCoupon(couponCode.trim());
  return { code, percentOff, amountOff, months, minimum };
});
