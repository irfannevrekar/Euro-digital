// Shared by the payment popup and by api/payment. The ".js" endings are needed there: the server
// does not bundle its files.
import { getPlan, PLAN_VAT_PERCENT, type PlanId } from "../data/plans.js";
import { quoteItems, type BillingCycle, type OrderItem } from "./billing.js";

type PlanItemOptions = { withAddon?: boolean; withFirstPayment?: boolean };

function listItems(id: PlanId, { withAddon = false, withFirstPayment = true }: PlanItemOptions) {
  const { category, name, setup, monthly, addon } = getPlan(id);
  const items: OrderItem[] = [];

  if (setup) items.push({ id: `${id}-setup`, name: `${category}: ${name} (${setup.label.toLowerCase()})`, amount: setup.amount * 100, monthly: false });
  if (monthly && withFirstPayment) items.push({ id, name: `${category}: ${name}`, amount: monthly * 100, monthly: true });
  if (addon && withAddon) items.push({ id: `${id}-maintenance`, name: `${category}: ${addon.name}`, amount: addon.monthly * 100, monthly: true });
  return items;
}

/** The whole order, as api/payment sends it to Stripe. */
export const quotePlan = (id: PlanId, cycle: BillingCycle, withAddon = false) =>
  quoteItems(listItems(id, { withAddon }), { cycle, vatPercent: PLAN_VAT_PERCENT });

/** What the plan's own Stripe payment link takes today. The months after that cost the same either way. */
export function quotePlanLink(id: PlanId) {
  const { month, nextPayment, laterPayment } = quotePlan(id, "monthly");
  const items = listItems(id, { withFirstPayment: getPlan(id).link.takes !== "setup only" });
  return { ...quoteItems(items, { cycle: "monthly", vatPercent: PLAN_VAT_PERCENT }), month, nextPayment, laterPayment };
}
