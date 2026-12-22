/** What each Stripe payment link really charges, in US dollars before VAT. Stripe sets the price:
    when a link's price changes in Stripe, change it here too, so the payment popup shows the same. */
export type StripeCharge = {
  /** The amounts taken today. */
  today: { label: string; amount: number }[];
  /** What Stripe then takes every month. Left out when the link charges once only. */
  monthly?: number;
};

const once = (label: string, amount: number): StripeCharge => ({ today: [{ label, amount }] });
const everyMonth = (amount: number): StripeCharge => ({
  today: [{ label: "First month", amount }],
  monthly: amount,
});

/** Stripe adds no VAT on these links at present. Once it is switched on in Stripe, set the same
    percentage here (for example 5) and the popup adds it to the totals. */
export const VAT_PERCENT: number = 0;

export const stripeCharges: Record<string, StripeCharge> = {
  // AI Business Automation and AI Business Promotion: AI Startup, AI Business.
  "https://buy.stripe.com/5kQ4gtaHPcyH8dOcsmcEw00": everyMonth(399),
  "https://buy.stripe.com/dRm3cpeY5buDfGg63YcEw01": everyMonth(699),

  // Avatars: Web-calling, Advanced, Professional
  "https://buy.stripe.com/bJe00daHPgOX8dO8c6cEw02": once("One-time setup", 500),
  "https://buy.stripe.com/4gMeV7cPXdCL51C4ZUcEw03": everyMonth(799),
  "https://buy.stripe.com/bJe5kx6rz56falW1NIcEw04": everyMonth(1199),

  // AI Website Builder: Basic Build, Premium Build
  "https://buy.stripe.com/00w8wJ17f9mveCcdwqcEw05": once("One-time project fee", 300),
  "https://buy.stripe.com/8x2dR39DL0PZbq0akecEw06": once("One-time project fee", 500),

  // ED-CRM: Basic, AI Pro
  "https://buy.stripe.com/00wbIVcPXfKT65G4ZUcEw07": everyMonth(49),
  "https://buy.stripe.com/4gMaER9DL56f51C1NIcEw08": everyMonth(99),

  // Emotion AI: Launch, Scale
  "https://buy.stripe.com/9B66oBeY59mvdy8fEycEw09": everyMonth(199),
  "https://buy.stripe.com/fZucMZg2956fgKk2RMcEw0a": everyMonth(499),

  // AI Agent Talk Time: Startup, Business, Professional
  "https://buy.stripe.com/fZu00d17ffKTgKkfEycEw0b": once("First month", 150),
  "https://buy.stripe.com/4gMeV75nv9mvbq0eAucEw0c": once("First month", 750),
  "https://buy.stripe.com/bJe14h8zHaqzbq0fEycEw0d": once("First month", 2250),

  // AI Widget: Starter, Business, Professional
  "https://buy.stripe.com/9B6fZb7vD8ireCccsmcEw0e": once("First month", 100),
  "https://buy.stripe.com/4gM4gt6rz1U3alWboicEw0f": once("First month", 250),
  "https://buy.stripe.com/4gM5kx8zH0PZ8dOfEycEw0g": once("First month", 550),

  // Chatbots: WhatsApp, Instagram, Facebook Messenger, AI-Enhanced
  "https://buy.stripe.com/3cIfZb8zH8ir79KakecEw0h": {
    today: [
      { label: "One-time setup", amount: 600 },
      { label: "First month", amount: 97 },
    ],
  },
};
