// Shared by the payment popup and by api/payment/plan, so both reach the same total.
// The ".js" ending is needed there: the server does not bundle its files.
import type { StripeCharge } from "../data/stripeCharges.js";
import type { Coupon } from "./industryQuote.js";

const cents = (dollars: number) => Math.round(dollars * 100);

/** What a plan costs with a discount code, in US cents before VAT. */
export function quotePlan(charge: StripeCharge, coupon?: Coupon) {
  const lines = charge.today.map((row) => cents(row.amount));
  const subtotal = lines.reduce((sum, amount) => sum + amount, 0);
  const couponApplies = Boolean(coupon && subtotal >= (coupon.minimum ?? 0));
  const use = couponApplies ? coupon : undefined;

  // Stripe works a percentage out on each line and rounds it there.
  const discount = !use
    ? 0
    : use.percentOff
      ? lines.reduce((sum, amount) => sum + Math.round((amount * use.percentOff!) / 100), 0)
      : Math.min(use.amountOff ?? 0, subtotal);

  const monthly = charge.monthly === undefined ? undefined : cents(charge.monthly);
  // A code can cover more than the first payment: the months after it, or every month.
  const discountedMonths = use && monthly !== undefined ? (use.months ?? Infinity) - 1 : 0;
  const offMonthly = !use || monthly === undefined
    ? 0
    : use.percentOff
      ? Math.round((monthly * use.percentOff) / 100)
      : Math.min(use.amountOff ?? 0, monthly);

  return {
    subtotal,
    couponApplies,
    discount,
    /** Due today, before VAT. */
    today: subtotal - discount,
    /** The monthly price once any discount has ended; left out when the plan is paid once. */
    monthly,
    /** How many monthly payments after today still carry the discount (Infinity: all of them). */
    discountedMonths,
    /** The monthly price while the discount lasts. */
    discountedMonthly: monthly === undefined ? undefined : monthly - offMonthly,
  };
}
