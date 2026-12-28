/** A plan sold with a "Buy now" button that opens the payment popup. Amounts are in US dollars, before VAT. */
export type Plan = {
  /** The service or product the plan belongs to, and the page that sells it. */
  category: string;
  page: string;
  name: string;
  /** Charged once. Paying by the year never lowers it. */
  setup?: { label: string; amount: number };
  /** The price of one month. The yearly price follows from it in utils/billing.ts. */
  monthly?: number;
  /** A subscription the customer may add in the popup. */
  addon?: { name: string; monthly: number };
  /** The Stripe payment link that sells the plan by the month, and what that link takes.
      Stripe sets a link's price: when it changes there, change it here too. */
  link: { url: string; takes: "every month" | "first month only" | "setup only" };
};

/** Stripe adds no VAT to these plans at present. Set the percentage here (for example 5) once it
    is also switched on for the payment links in Stripe. */
export const PLAN_VAT_PERCENT: number = 0;

const everyMonth = (url: string): Plan["link"] => ({ url, takes: "every month" });
const firstMonthOnly = (url: string): Plan["link"] => ({ url, takes: "first month only" });
const setupOnly = (url: string): Plan["link"] => ({ url, takes: "setup only" });

const automation = { category: "AI Business Automation", page: "/services/ai-business-automation" };
const promotion = { category: "AI Business Promotion", page: "/services/ai-business-promotion" };
const talkTime = { category: "AI Agent Talk Time", page: "/services/ai-agent-talk-time" };
const addonServices = { category: "AI Add-on Services", page: "/services/ai-addon-services" };
const edcrm = { category: "ED-CRM", page: "/products/edcrm" };
const emotionAi = { category: "Emotion AI", page: "/products/emotionai" };

const chatbot = {
  category: "AI Automated Chatbot",
  page: "/services/ai-automated-chatbot",
  setup: { label: "One-time setup", amount: 600 },
  monthly: 97,
  link: firstMonthOnly("https://buy.stripe.com/3cIfZb8zH8ir79KakecEw0h"),
};

const website = {
  category: "AI Website Builder",
  page: "/products/website-builder",
  addon: { name: "Monthly Maintenance / Website Support", monthly: 49 },
};

export const plans = {
  "automation-startup": { ...automation, name: "AI Startup", monthly: 399, link: everyMonth("https://buy.stripe.com/5kQ4gtaHPcyH8dOcsmcEw00") },
  "automation-business": { ...automation, name: "AI Business", monthly: 699, link: everyMonth("https://buy.stripe.com/dRm3cpeY5buDfGg63YcEw01") },

  "promotion-startup": { ...promotion, name: "AI Startup", monthly: 399, link: everyMonth("https://buy.stripe.com/5kQ4gtaHPcyH8dOcsmcEw00") },
  "promotion-business": { ...promotion, name: "AI Business", monthly: 699, link: everyMonth("https://buy.stripe.com/dRm3cpeY5buDfGg63YcEw01") },

  "talk-time-startup": { ...talkTime, name: "AI Startup Talk time", monthly: 150, link: firstMonthOnly("https://buy.stripe.com/fZu00d17ffKTgKkfEycEw0b") },
  "talk-time-business": { ...talkTime, name: "AI Business Talk time", monthly: 750, link: firstMonthOnly("https://buy.stripe.com/4gMeV75nv9mvbq0eAucEw0c") },
  "talk-time-professional": { ...talkTime, name: "AI Professional Talk time", monthly: 2250, link: firstMonthOnly("https://buy.stripe.com/bJe14h8zHaqzbq0fEycEw0d") },

  "widget-starter": { ...talkTime, name: "AI Widget Starter", monthly: 100, link: firstMonthOnly("https://buy.stripe.com/9B6fZb7vD8ireCccsmcEw0e") },
  "widget-business": { ...talkTime, name: "AI Widget Business", monthly: 250, link: firstMonthOnly("https://buy.stripe.com/4gM4gt6rz1U3alWboicEw0f") },
  "widget-professional": { ...talkTime, name: "AI Widget Professional", monthly: 550, link: firstMonthOnly("https://buy.stripe.com/4gM5kx8zH0PZ8dOfEycEw0g") },

  "chatbot-whatsapp": { ...chatbot, name: "WhatsApp AI Automated Chatbot" },
  "chatbot-instagram": { ...chatbot, name: "Instagram AI Chatbot" },
  "chatbot-messenger": { ...chatbot, name: "Facebook Messenger AI Chatbot" },
  "chatbot-ai-enhanced": { ...chatbot, name: "AI-Enhanced Chatbot Plan" },

  "avatar-web-calling": {
    ...addonServices,
    name: "Web-calling Avatar",
    setup: { label: "One-time setup", amount: 500 },
    monthly: 29,
    link: setupOnly("https://buy.stripe.com/bJe00daHPgOX8dO8c6cEw02"),
  },
  "avatar-advanced": { ...addonServices, name: "Advanced Avatar", monthly: 799, link: everyMonth("https://buy.stripe.com/4gMeV7cPXdCL51C4ZUcEw03") },
  "avatar-professional": { ...addonServices, name: "Professional Avatar", monthly: 1199, link: everyMonth("https://buy.stripe.com/bJe5kx6rz56falW1NIcEw04") },

  "edcrm-basic": { ...edcrm, name: "ED-CRM (Basic)", monthly: 49, link: everyMonth("https://buy.stripe.com/00wbIVcPXfKT65G4ZUcEw07") },
  "edcrm-ai-pro": { ...edcrm, name: "ED-CRM (AI Pro)", monthly: 99, link: everyMonth("https://buy.stripe.com/4gMaER9DL56f51C1NIcEw08") },

  "emotion-ai-launch": { ...emotionAi, name: "Launch", monthly: 199, link: everyMonth("https://buy.stripe.com/9B66oBeY59mvdy8fEycEw09") },
  "emotion-ai-scale": { ...emotionAi, name: "Scale", monthly: 499, link: everyMonth("https://buy.stripe.com/fZucMZg2956fgKk2RMcEw0a") },

  // The build itself is paid once and is not a subscription.
  "website-basic": {
    ...website,
    name: "Basic Build",
    setup: { label: "One-time project fee", amount: 300 },
    link: setupOnly("https://buy.stripe.com/00w8wJ17f9mveCcdwqcEw05"),
  },
  "website-premium": {
    ...website,
    name: "Premium Build",
    setup: { label: "One-time project fee", amount: 500 },
    link: setupOnly("https://buy.stripe.com/8x2dR39DL0PZbq0akecEw06"),
  },
} satisfies Record<string, Plan>;

export type PlanId = keyof typeof plans;

export const getPlan = (id: PlanId): Plan => plans[id];

export const isPlanId = (id: unknown): id is PlanId => typeof id === "string" && Object.hasOwn(plans, id);
