import { industries } from "../../src/data/industries.js";
import { plans, type PlanId } from "../../src/data/plans.js";
import { priceSubscription } from "../../src/utils/billing.js";
import { getPrices } from "../../src/utils/industryQuote.js";
import { currency, endpoint } from "./_stripe.js";

/**
 * The subscriptions this website sells, with today's prices, for the customer account page (the
 * Partners platform reads it). It offers a customer the next plan up and yearly billing at the
 * prices shown here, so the two never disagree. Amounts are in cents, before VAT.
 *
 * `plans` are the plans of the payment popup. Plans with the same `family` are sizes of one thing,
 * a customer can move up within it. `items` is every subscription the site can sell, by the id its
 * Stripe product ("eurodigital-<id>") and prices carry: see findPrices in _stripe.ts.
 */

/** Families whose name is not simply their category's. */
const familyNames: Record<string, string> = { widget: "AI Voice Widget", avatar: "AI Avatars" };

const prices = (monthly: number) => ({ monthly: monthly * 100, yearly: priceSubscription(monthly, "yearly").price * 100 });

export function listPlans() {
  const sold = (Object.keys(plans) as PlanId[]).flatMap((id) => {
    const plan = { ...plans[id] } as { category: string; name: string; page: string; monthly?: number; setup?: unknown; link?: string; addon?: { name: string; monthly: number } };
    return plan.monthly ? [{ id, ...plan, monthly: plan.monthly }] : [];
  });

  // Sizes of one thing: the same first word in the id, no setup fee, and more than one price.
  const familyOf = (id: string) => id.split("-")[0];
  const isFamily = (family: string) => new Set(sold.filter((plan) => !plan.setup && familyOf(plan.id) === family).map((plan) => plan.monthly)).size > 1;

  const items: Record<string, { name: string; monthly: number; yearly: number }> = {};
  for (const plan of sold) items[plan.id] = { name: `${plan.category}: ${plan.name}`, ...prices(plan.monthly) };
  for (const id of Object.keys(plans) as PlanId[]) {
    const { category, addon } = plans[id] as { category: string; addon?: { name: string; monthly: number } };
    if (addon) items[`${id}-maintenance`] = { name: `${category}: ${addon.name}`, ...prices(addon.monthly) };
  }
  for (const industry of industries) {
    const own = getPrices(industry);
    own.solutions.forEach(({ sizes }, index) => {
      for (const size of sizes) {
        const id = `${industry.slug}-solution-${index + 1}${size.chatbots ? `-chatbots-${size.chatbots}` : ""}`;
        items[id] = { name: `${industry.title}: ${industry.solutions[index].title}`, ...prices(size.monthly) };
      }
    });
    own.addons.forEach((monthly, index) => {
      items[`${industry.slug}-addon-${index + 1}`] = { name: `${industry.title}: ${industry.addons[index].title} (add-on)`, ...prices(monthly) };
    });
  }

  return {
    currency,
    plans: sold.map(({ id, category, name, page, monthly, setup, link }) => {
      const family = !setup && isFamily(familyOf(id)) ? familyOf(id) : undefined;
      return { id, category, name, page, ...prices(monthly), link, family, familyName: family && (familyNames[family] ?? category) };
    }),
    items,
  };
}

export default endpoint("GET", async () => listPlans());
