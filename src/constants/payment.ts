import type { MouseEvent } from "react";

export const PAYMENT_MODAL_EVENT = "eurodigital:open-payment-modal";

export type PaymentItem = {
  /** The service or product the plan belongs to, shown above the plan's name. */
  category: string;
  name: string;
  /** The Stripe payment link that takes the payment. */
  checkoutUrl: string;
};

/** Spread on a link to Stripe, so that it opens the payment popup first:
    <a href={checkoutUrl} {...paymentLink("AI Agent Talk Time", plan.name)}> */
export function paymentLink(category: string, name: string) {
  const open = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    const detail: PaymentItem = { category, name, checkoutUrl: event.currentTarget.href };
    window.dispatchEvent(new CustomEvent(PAYMENT_MODAL_EVENT, { detail }));
  };

  return {
    onClick: open,
    // The middle mouse button would open Stripe in a new tab and skip the popup.
    onAuxClick: (event: MouseEvent<HTMLAnchorElement>) => {
      if (event.button === 1) open(event);
    },
    "aria-haspopup": "dialog",
  } as const;
}
