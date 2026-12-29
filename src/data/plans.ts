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
  /** Another one-time fee that the plan's page names. It is not part of the payment, and the popup says so. */
  separateFee?: string;
  /** The Stripe payment link that charges the plan as it is sold here: again every month, or once for a
      plan without a subscription. Stripe sets a link's price: when it changes there, change it here too.
      Its VAT is also set there, for each link, with "Collect tax automatically".
      Leave it out where Stripe has no such link. Then only api/payment sells the plan, never a link
      that takes a recurring fee just once. */
  link?: string;
};

const automation = { category: "AI Business Automation", page: "/services/ai-business-automation" };
const promotion = { category: "AI Business Promotion", page: "/services/ai-business-promotion" };
const talkTime = { category: "AI Agent Talk Time", page: "/services/ai-agent-talk-time" };
const addonServices = { category: "AI Add-on Services", page: "/services/ai-addon-services" };
const edcrm = { category: "ED-CRM", page: "/products/edcrm", separateFee: "One-time customization (USD $500–$1,000)" };
const emotionAi = { category: "Emotion AI", page: "/products/emotionai" };

const chatbot = {
  category: "AI Automated Chatbot",
  page: "/services/ai-automated-chatbot",
  setup: { label: "One-time setup", amount: 600 },
  monthly: 97,
};

const website = {
  category: "AI Website Builder",
  page: "/products/website-builder",
  addon: { name: "Monthly Maintenance / Website Support", monthly: 49 },
};

export const plans = {
  "automation-startup": { ...automation, name: "AI Startup", monthly: 399, link: "https://buy.stripe.com/5kQ4gtaHPcyH8dOcsmcEw00" },
  "automation-business": { ...automation, name: "AI Business", monthly: 699, link: "https://buy.stripe.com/dRm3cpeY5buDfGg63YcEw01" },

  "promotion-startup": { ...promotion, name: "AI Startup", monthly: 399, link: "https://buy.stripe.com/5kQ4gtaHPcyH8dOcsmcEw00" },
  "promotion-business": { ...promotion, name: "AI Business", monthly: 699, link: "https://buy.stripe.com/dRm3cpeY5buDfGg63YcEw01" },

  "talk-time-startup": { ...talkTime, name: "AI Startup Talk time", monthly: 150 },
  "talk-time-business": { ...talkTime, name: "AI Business Talk time", monthly: 750 },
  "talk-time-professional": { ...talkTime, name: "AI Professional Talk time", monthly: 2250 },

  "widget-starter": { ...talkTime, name: "AI Widget Starter", monthly: 100 },
  "widget-business": { ...talkTime, name: "AI Widget Business", monthly: 250 },
  "widget-professional": { ...talkTime, name: "AI Widget Professional", monthly: 550 },

  "chatbot-whatsapp": { ...chatbot, name: "WhatsApp AI Automated Chatbot" },
  "chatbot-instagram": { ...chatbot, name: "Instagram AI Chatbot" },
  "chatbot-messenger": { ...chatbot, name: "Facebook Messenger AI Chatbot" },
  "chatbot-ai-enhanced": { ...chatbot, name: "AI-Enhanced Chatbot Plan" },

  "avatar-web-calling": {
    ...addonServices,
    name: "Web-calling Avatar",
    setup: { label: "One-time setup", amount: 500 },
    monthly: 29,
  },
  "avatar-advanced": { ...addonServices, name: "Advanced Avatar", monthly: 799, link: "https://buy.stripe.com/4gMeV7cPXdCL51C4ZUcEw03" },
  "avatar-professional": { ...addonServices, name: "Professional Avatar", monthly: 1199, link: "https://buy.stripe.com/bJe5kx6rz56falW1NIcEw04" },

  "edcrm-basic": { ...edcrm, name: "ED-CRM (Basic)", monthly: 49, link: "https://buy.stripe.com/00wbIVcPXfKT65G4ZUcEw07" },
  "edcrm-ai-pro": { ...edcrm, name: "ED-CRM (AI Pro)", monthly: 99, link: "https://buy.stripe.com/4gMaER9DL56f51C1NIcEw08" },

  "emotion-ai-launch": { ...emotionAi, name: "Launch", monthly: 199, link: "https://buy.stripe.com/9B66oBeY59mvdy8fEycEw09" },
  "emotion-ai-scale": { ...emotionAi, name: "Scale", monthly: 499, link: "https://buy.stripe.com/fZucMZg2956fgKk2RMcEw0a" },

  // The build itself is paid once and is not a subscription.
  "website-basic": {
    ...website,
    name: "Basic Build",
    setup: { label: "One-time project fee", amount: 300 },
    link: "https://buy.stripe.com/00w8wJ17f9mveCcdwqcEw05",
  },
  "website-premium": {
    ...website,
    name: "Premium Build",
    setup: { label: "One-time project fee", amount: 500 },
    link: "https://buy.stripe.com/8x2dR39DL0PZbq0akecEw06",
  },
} satisfies Record<string, Plan>;

export type PlanId = keyof typeof plans;

export const getPlan = (id: PlanId): Plan => plans[id];

export const isPlanId = (id: unknown): id is PlanId => typeof id === "string" && Object.hasOwn(plans, id);
