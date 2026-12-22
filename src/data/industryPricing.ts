export type SolutionKind = "calling-agent" | "lead-generation" | "omnichannel";

export type SolutionPrice = { setup: number; monthly: number };

type IndustryPricing = {
  /** The type of each solution, in page order, where it differs from the usual order. */
  kinds?: [SolutionKind, SolutionKind, SolutionKind];
  /** Prices that differ from the standard ones, by solution type. */
  solutions?: Partial<Record<SolutionKind, SolutionPrice>>;
  /** Monthly add-on prices that differ from the standard one, by position (1 to 4). */
  addons?: Partial<Record<number, number>>;
};

/**
 * The only place industry prices are set: the /payment pages and the payment
 * server both read them from here. Amounts are before VAT, in `currency`.
 */
export const industryPricing = {
  currency: "AED",
  vatPercent: 5,

  /**
   * Both approved by the owner on 22 December 2026. While one is false, the pages
   * say the prices are placeholders and the server refuses live payments, so set
   * it back to false when trying out new amounts.
   */
  approved: { solutions: true, addons: true },

  /** Off the monthly solution fees when all three are chosen. Applied only once approved. */
  bundle: { percent: 10, approved: false },

  solutions: {
    "calling-agent": { setup: 4500, monthly: 2500 },
    "lead-generation": { setup: 3000, monthly: 3500 },
    omnichannel: { setup: 3500, monthly: 1800 },
  } satisfies Record<SolutionKind, SolutionPrice>,

  addonMonthly: 600,

  /** By industry slug; an industry that is not listed uses the standard prices. */
  industries: {
    "digital-marketing": { kinds: ["lead-generation", "calling-agent", "omnichannel"] },
  } as Record<string, IndustryPricing>,
};
