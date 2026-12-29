import { customerLimits } from "./checkoutCustomer";

// A partner's link carries their codes: /services/industry-specific?ref=RES-10001&coupon=LAUNCH.
// They are kept for the visit, so they are still there when the customer reaches a payment page.

const KEY = "eurodigital.link-codes";

export type LinkCodes = { referralCode: string; couponCode: string };

const clean = (value: string | null | undefined, limit: number) => {
  const code = (value ?? "").trim().toUpperCase();
  return /^[\w-]+$/.test(code) ? code.slice(0, limit) : "";
};

function kept(): Partial<LinkCodes> {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? "{}") ?? {};
  } catch {
    return {};
  }
}

/** The codes in this page's address, or else the ones an earlier page of this visit carried. */
export function readLinkCodes(search: string): LinkCodes {
  const params = new URLSearchParams(search);
  const before = kept();
  return {
    referralCode: clean(params.get("ref") ?? params.get("referral") ?? before.referralCode, customerLimits.referralCode),
    couponCode: clean(params.get("coupon") ?? before.couponCode, customerLimits.couponCode),
  };
}

/** Keeps the codes of this page's address for the rest of the visit. */
export function rememberLinkCodes(search: string) {
  const params = new URLSearchParams(search);
  if (!params.has("ref") && !params.has("referral") && !params.has("coupon")) return;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(readLinkCodes(search)));
  } catch {
    // Private browsing: the codes then last for this page only.
  }
}
