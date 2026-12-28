// Shared by the payment pages and by api/payment, so both always reach the same
// total. The ".js" endings are needed there: the server does not bundle its files.
import { industryPricing, type SolutionKind, type SolutionPrice } from "../data/industryPricing.js";
import { industries, type IndustryItem } from "../data/industries.js";
import { quoteItems, type BillingCycle, type Coupon, type OrderItem } from "./billing.js";

export const industryPaymentPath = (slug: string) => `/payment/${slug}`;

export const industryPaymentPaths = industries.map(({ slug }) => industryPaymentPath(slug));

export const industryPaymentSeo = Object.fromEntries(
  industries.map(({ slug, title, solutions }) => [
    industryPaymentPath(slug),
    {
      title: `Buy ${title} AI Solutions | EuroDigital`,
      description: `Choose and pay for EuroDigital's AI solutions for ${title}: ${solutions.map((solution) => solution.title).join(", ")}.`,
      robots: "noindex, follow",
    },
  ]),
);

/** Positions on the industry page: solutions 1 to 3, add-ons 1 to 4. */
export type Selection = {
  solutions: number[];
  addons: number[];
  /** The size wanted of the solution sold by number of chatbots. */
  chatbots?: number;
  cycle: BillingCycle;
};

const usualKinds: SolutionKind[] = ["calling-agent", "lead-generation", "omnichannel"];

export function getPrices({ slug }: IndustryItem) {
  const own = industryPricing.industries[slug];

  return {
    solutions: (own?.kinds ?? usualKinds).map((kind, index) => ({
      kind,
      sizes: own?.solutions?.[index + 1] ?? industryPricing.solutions[index],
    })),
    addons: [1, 2, 3, 4].map((position) => own?.addons?.[position] ?? industryPricing.addonMonthly),
  };
}

/** The size with that many chatbots; the first one if there is no such size. */
export const findSize = (sizes: SolutionPrice[], chatbots?: number) =>
  sizes.find((size) => size.chatbots === chatbots) ?? sizes[0];

export const formatChatbots = (count: number) => `${count} chatbot${count === 1 ? "" : "s"}`;

export const isApproved = ({ addons }: Selection) =>
  industryPricing.approved.solutions && (industryPricing.approved.addons || addons.length === 0);

/** The industry pages' own prices, turned into the site's shared order calculation. */
export function quoteOrder(industry: IndustryItem, { solutions, addons, chatbots, cycle }: Selection, coupon?: Coupon) {
  const prices = getPrices(industry);
  const { bundle, vatPercent } = industryPricing;
  const bundlePercent = bundle.approved && solutions.length === prices.solutions.length ? bundle.percent : 0;

  const setupItems: OrderItem[] = [];
  const solutionItems: OrderItem[] = [];

  for (const position of solutions) {
    const { setup, monthly, chatbots: included } = findSize(prices.solutions[position - 1].sizes, chatbots);
    const id = `${industry.slug}-solution-${position}${included ? `-chatbots-${included}` : ""}`;
    const name = `${industry.title}: ${industry.solutions[position - 1].title}${included ? `, ${formatChatbots(included)}` : ""}`;
    setupItems.push({ id: `${id}-setup`, name: `${name} (one-time setup)`, amount: setup * 100, monthly: false });
    solutionItems.push({ id, name, amount: Math.round(monthly * (100 - bundlePercent)), monthly: true, regular: monthly * 100 });
  }

  // Add-ons run on top of a solution, so they are priced only once one is chosen.
  const addonItems = (solutions.length ? addons : []).map((position) => ({
    id: `${industry.slug}-addon-${position}`,
    name: `${industry.title}: ${industry.addons[position - 1].title} (add-on)`,
    amount: prices.addons[position - 1] * 100,
    monthly: true,
  }));

  return quoteItems([...setupItems, ...solutionItems, ...addonItems], { cycle, vatPercent, coupon });
}
