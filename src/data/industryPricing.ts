/** The type of a solution: it sets the price and the icon. */
export type SolutionKind = "calling-agent" | "lead-generation" | "omnichannel";

export type SolutionPrice = {
  monthly: number;
  setup: number;
  /** How many chatbots this price includes, for a solution sold in more than one size. */
  chatbots?: number;
};

type IndustryPricing = {
  /** The type of each solution, in page order, where it differs from the usual order. */
  kinds?: [SolutionKind, SolutionKind, SolutionKind];
  /** Prices that differ from the standard ones, by position (1 to 3). */
  solutions?: Partial<Record<number, SolutionPrice[]>>;
  /** Monthly add-on prices that differ from the standard one, by position (1 to 4). */
  addons?: Partial<Record<number, number>>;
};

/**
 * The only place industry prices are set: the /payment pages and the payment
 * server both read them from here. Amounts are in US dollars, before VAT. The
 * yearly price follows from the monthly one in utils/billing.ts.
 */
export const industryPricing = {
  vatPercent: 5,

  /**
   * Both given by the owner on 24 December 2026. While one is false, the pages
   * say the prices are placeholders and the server refuses live payments, so set
   * it back to false when trying out new amounts.
   */
  approved: { solutions: true, addons: true },

  /** Off the monthly solution fees when all three are chosen. Applied only once approved. */
  bundle: { percent: 10, approved: false },

  /** By type, so a solution costs the same on every page, wherever it stands there. The first size is the one chosen to begin with. */
  solutions: {
    "calling-agent": [{ monthly: 97, setup: 997 }],
    "lead-generation": [{ monthly: 97, setup: 499 }],
    omnichannel: [
      { monthly: 97, setup: 299, chatbots: 1 },
      { monthly: 97, setup: 799, chatbots: 3 },
    ],
  } as Record<SolutionKind, SolutionPrice[]>,

  addonMonthly: 49,

  /** By industry slug; an industry that is not listed uses the standard prices. */
  industries: {
    "digital-marketing": { kinds: ["lead-generation", "calling-agent", "omnichannel"] },
  } as Record<string, IndustryPricing>,
};
