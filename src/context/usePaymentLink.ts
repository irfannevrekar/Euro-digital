import { paymentLink } from "../constants/payment";
import type { PlanId } from "../data/plans";
import { useRegionPath } from "./RegionContext";

/** Spread the answer on a "Buy now" link, so that it opens the payment popup:
    const paymentLink = usePaymentLink();
    <a {...paymentLink("talk-time-startup")}> */
export function usePaymentLink() {
  const inRegion = useRegionPath();
  return (plan: PlanId) => paymentLink(plan, inRegion);
}
