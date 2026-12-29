import { useLayoutEffect } from "react";
import { getPlan, type PlanId } from "../../data/plans";
import { describeSaving } from "../../utils/billing";
import BillingBar from "./BillingBar";
import { setBillingCycle, useBillingCycle } from "./useBillingCycle";

type BillingSelectorProps = {
  /** The plans below it, to say what yearly saves. One that is sold by quote has no id. */
  plans: (PlanId | undefined)[];
  className?: string;
};

function savingOn(ids: BillingSelectorProps["plans"]) {
  const plans = ids.flatMap((id) => (id ? [getPlan(id)] : []));
  const subscriptions = plans.flatMap(({ monthly }) => monthly ?? []);
  if (subscriptions.length) return describeSaving(subscriptions);
  // A website is paid once: there only the maintenance is a subscription.
  return `${describeSaving(plans.flatMap(({ addon }) => addon?.monthly ?? []))} on maintenance`;
}

/** The Monthly / Yearly choice above a page's price cards. */
function BillingSelector({ plans, className = "" }: BillingSelectorProps) {
  const cycle = useBillingCycle();

  // The next page starts with monthly again.
  useLayoutEffect(() => () => setBillingCycle("monthly"), []);

  return <BillingBar value={cycle} onChange={setBillingCycle} saving={savingOn(plans)} className={className} />;
}

export default BillingSelector;
