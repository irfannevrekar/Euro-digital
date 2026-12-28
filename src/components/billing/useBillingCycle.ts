import { useSyncExternalStore } from "react";
import type { BillingCycle } from "../../utils/billing";

// One choice for the price cards of a page and the payment popup that opens from them.
let current: BillingCycle = "monthly";
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export function setBillingCycle(cycle: BillingCycle) {
  current = cycle;
  listeners.forEach((listener) => listener());
}

/** Monthly until the customer picks yearly. */
export const useBillingCycle = () => useSyncExternalStore(subscribe, () => current, (): BillingCycle => "monthly");
