import { useLayoutEffect } from "react";
import BillingBar from "./BillingBar";
import { setBillingCycle, useBillingCycle } from "./useBillingCycle";

/** The Monthly / Yearly choice above a page's price cards. */
function BillingSelector({ centered = false, className = "" }: { centered?: boolean; className?: string }) {
  const cycle = useBillingCycle();

  // The next page starts with monthly again.
  useLayoutEffect(() => () => setBillingCycle("monthly"), []);

  return <BillingBar value={cycle} onChange={setBillingCycle} centered={centered} className={className} />;
}

export default BillingSelector;
