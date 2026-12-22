// Shared by the payment pages and by api/payment, so both always reach the same
// total. The ".js" endings are needed there: the server does not bundle its files.
import { industryPricing, type SolutionKind } from "../data/industryPricing.js";
import { industries, type IndustryItem } from "../data/industries.js";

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
export type Selection = { solutions: number[]; addons: number[] };

/** A discount code that Stripe has confirmed. Amounts are in fils. */
export type Coupon = {
  code: string;
  percentOff?: number;
  amountOff?: number;
  /** How many monthly payments it covers; left out when it never ends. */
  months?: number;
  minimum?: number;
};

type OrderLine = { name: string; amount: number; monthly: boolean };

const usualKinds: SolutionKind[] = ["calling-agent", "lead-generation", "omnichannel"];

export function getPrices({ slug }: IndustryItem) {
  const own = industryPricing.industries[slug];

  return {
    solutions: (own?.kinds ?? usualKinds).map((kind) => ({
      kind,
      ...(own?.solutions?.[kind] ?? industryPricing.solutions[kind]),
    })),
    addons: [1, 2, 3, 4].map((position) => own?.addons?.[position] ?? industryPricing.addonMonthly),
  };
}

export const isApproved = ({ addons }: Selection) =>
  industryPricing.approved.solutions && (industryPricing.approved.addons || addons.length === 0);

/** "AED 7,350", or "AED 6,247.50" when there are fils to show. */
export function formatFils(fils: number) {
  const digits = fils % 100 ? 2 : 0;
  const amount = (fils / 100).toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return `${industryPricing.currency} ${amount}`;
}

export const formatPrice = (amount: number) => formatFils(Math.round(amount * 100));

const total = (lines: OrderLine[]) => lines.reduce((sum, line) => sum + line.amount, 0);
const vatOn = (fils: number) => Math.round((fils * industryPricing.vatPercent) / 100);

/** Works in fils (AED 1 = 100) so that no total picks up a rounding error. */
export function quoteOrder(industry: IndustryItem, { solutions, addons }: Selection, coupon?: Coupon) {
  const prices = getPrices(industry);
  const bundlePercent =
    industryPricing.bundle.approved && solutions.length === prices.solutions.length ? industryPricing.bundle.percent : 0;

  const setupLines: OrderLine[] = [];
  const solutionLines: OrderLine[] = [];
  let fullMonthly = 0;

  for (const position of solutions) {
    const { setup, monthly } = prices.solutions[position - 1];
    const name = `${industry.title}: ${industry.solutions[position - 1].title}`;
    fullMonthly += monthly * 100;
    setupLines.push({ name: `${name} (one-time setup)`, amount: setup * 100, monthly: false });
    solutionLines.push({ name, amount: Math.round(monthly * (100 - bundlePercent)), monthly: true });
  }

  // Add-ons run on top of a solution, so they are priced only once one is chosen.
  const addonLines: OrderLine[] = (solutions.length ? addons : []).map((position) => ({
    name: `${industry.title}: ${industry.addons[position - 1].title} (add-on)`,
    amount: prices.addons[position - 1] * 100,
    monthly: true,
  }));

  const setup = total(setupLines);
  const monthly = total(solutionLines) + total(addonLines);
  const couponApplies = Boolean(coupon && setup + monthly >= (coupon.minimum ?? 0));

  const discountOn = (fils: number) => {
    if (!coupon || !couponApplies) return 0;
    return coupon.percentOff ? Math.round((fils * coupon.percentOff) / 100) : Math.min(coupon.amountOff ?? 0, fils);
  };

  const discount = discountOn(setup + monthly);
  const taxable = setup + monthly - discount;
  const discountedMonths = couponApplies ? (coupon?.months ?? Infinity) - 1 : 0;
  const nextMonth = discountedMonths > 0 ? monthly - discountOn(monthly) : monthly;

  return {
    lines: [...setupLines, ...solutionLines, ...addonLines],
    setup,
    solutionsMonthly: fullMonthly,
    addonsMonthly: total(addonLines),
    bundlePercent,
    bundle: fullMonthly - total(solutionLines),
    couponApplies,
    discount,
    vat: vatOn(taxable),
    dueToday: taxable + vatOn(taxable),
    /** Next month's payment; `discountedMonths` later the price goes to `laterMonthly`. */
    nextMonthly: nextMonth + vatOn(nextMonth),
    discountedMonths,
    laterMonthly: monthly + vatOn(monthly),
  };
}

export type Quote = ReturnType<typeof quoteOrder>;
