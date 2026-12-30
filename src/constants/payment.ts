import type { MouseEvent } from "react";
import { getPlan, type PlanId } from "../data/plans";

export const PAYMENT_MODAL_EVENT = "eurodigital:open-payment-modal";

export type PaymentRequest = {
  plan: PlanId;
  withAddon?: boolean;
  /** Something to tell the customer first. */
  message?: string;
};

export function openPaymentModal(request: PaymentRequest) {
  window.dispatchEvent(new CustomEvent(PAYMENT_MODAL_EVENT, { detail: request }));
}

/** What usePaymentLink() puts on a "Buy now" link. `inRegion` turns a page address into the one in the visitor's region. */
export function paymentLink(plan: PlanId, inRegion: (path: string) => string) {
  const open = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    openPaymentModal({ plan });
  };

  const { link, page } = getPlan(plan);

  return {
    // Followed only without the popup, for example in a new tab. The page then opens the popup itself.
    href: link ?? `${inRegion(page)}?plan=${plan}`,
    onClick: open,
    // The middle mouse button would open Stripe in a new tab and skip the popup.
    onAuxClick: (event: MouseEvent<HTMLAnchorElement>) => {
      if (event.button === 1) open(event);
    },
    "aria-haspopup": "dialog",
  } as const;
}
