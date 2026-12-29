// Shared by the payment popup and by api/payment. The ".js" endings are needed there: the server
// does not bundle its files.
import { getPlan, type PlanId } from "../data/plans.js";
import { quoteItems, type BillingCycle, type Coupon, type OrderItem } from "./billing.js";

function listItems(id: PlanId, withAddon: boolean) {
  const { category, name, setup, monthly, addon } = getPlan(id);
  const items: OrderItem[] = [];

  if (setup) items.push({ id: `${id}-setup`, name: `${category}: ${name} (${setup.label.toLowerCase()})`, amount: setup.amount * 100, monthly: false });
  if (monthly) items.push({ id, name: `${category}: ${name}`, amount: monthly * 100, monthly: true });
  if (addon && withAddon) items.push({ id: `${id}-maintenance`, name: `${category}: ${addon.name}`, amount: addon.monthly * 100, monthly: true });
  return items;
}

/** The whole order, as the plan's payment link takes it and as api/payment sends it to Stripe. */
export const quotePlan = (id: PlanId, cycle: BillingCycle, withAddon = false, coupon?: Coupon) =>
  quoteItems(listItems(id, withAddon), { cycle, coupon });
