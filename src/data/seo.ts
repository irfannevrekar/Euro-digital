// Titles, descriptions and keywords of every page in every region.
import { industrySeo } from "./industries";
import { defaultRegion, PRESENCE_PATH, regionalPages, regions, SITE_URL, type Region, type SeoEntry } from "./regions";
import { industryPaymentSeo } from "../utils/industryQuote";

export type PageSeo = SeoEntry & {
  robots?: string;
  author?: string;
  image?: string;
  siteName?: string;
  locale?: string;
};

/** "UAE, Abu Dhabi, Dubai, India, the UK, Australia, New Zealand and Canada" */
const allRegions = regions.map((region) => region.inName).join(", ").replace(/, ([^,]*)$/, " and $1");

/** What every homepage has on top of its own title, description and keywords (regions.ts). */
const homepage = (region: Region): PageSeo => ({
  ...region.home.seo,
  robots: "index, follow",
  author: "Euro Digi",
  image: `${SITE_URL}/logo/euro-digital-navbar.png`,
  siteName: "Euro Digi",
  locale: region === defaultRegion ? "en_UAE" : region.lang.replace("-", "_"),
});

/** The default region (UAE), by page address. */
const defaultSeo: Record<string, PageSeo> = {
  "/": homepage(defaultRegion),
  "/about": {
    title: "About EuroDigital | Digital Marketing & AI Automation Company UAE",
    description:
      "Learn about Euro Digital Technologies LLC, a digital marketing and AI automation company based in Abu Dhabi, UAE.",
  },
  "/contact": {
    title: "Contact EuroDigital | Digital Marketing & AI Automation UAE",
    description:
      "Contact EuroDigital in Abu Dhabi for digital marketing, lead generation, CRM, websites, AI agents, chatbots, and business automation services.",
  },
  "/services": {
    title: "Digital Marketing, Engagement & Automation Services | EuroDigital",
    description:
      "Explore EuroDigital services for digital marketing, lead generation, CRM, customer engagement, websites, and business automation in the UAE.",
  },
  "/ai-tools": {
    title: "AI Tools for Marketing, Sales & Customer Teams | EuroDigital",
    description:
      "Explore EuroDigital's AI Website Builder, ED-CRM, and Emotion AI tools for marketing, sales, and customer engagement teams.",
  },
  "/solutions/digital-marketing-and-promotions": {
    title: "Digital Marketing and Promotions Solutions | EuroDigital UAE",
    description:
      "Connect campaigns, websites, CRM, and WhatsApp follow-up with EuroDigital's digital marketing and promotions solutions.",
  },
  "/solutions/ai-customer-engagement": {
    title: "AI Customer Engagement Solutions | EuroDigital UAE",
    description:
      "Respond faster across phone, chat, and messaging with EuroDigital's AI customer engagement solutions.",
  },
  "/solutions/ai-business-automation": {
    title: "AI Business Automation Solutions | EuroDigital UAE",
    description:
      "Reduce repetitive work and connect day-to-day processes with EuroDigital's AI business automation solutions.",
  },
  "/services/ai-business-automation": {
    title: "AI Business Automation Services in UAE | AI Business Automation Solutions in UAE - Euro Digi",
    description:
      "Get advanced AI business automation solutions in UAE to automate workflows, enhance efficiency and optimize operations with intelligent AI automation services.",
    keywords:
      "ai business automation services in uae, AI Business Automation solutions in uae, AI Automation services in uae",
  },
  "/services/ai-business-promotion": {
    title: "AI Business Promotion Company in UAE | AI Business Promotion Services in UAE",
    description:
      "Get expert AI business promotion services in UAE from a trusted AI business promotion company and service provider in UAE to grow your brand visibility and reach.",
    keywords:
      "ai business promotion services in uae, ai business promotion company in uae, ai business promotion service provider in uae",
  },
  "/services/ai-agent-talk-time": {
    title: "AI Agent Talk Time UAE | AI Voice Chat, Chatbot, AI Calling Talktime in UAE",
    description:
      "Get AI voice agents in UAE with flexible AI agent talk time, AI chatbot talktime and AI calling talktime solutions to automate customer conversations and business calls.",
    keywords:
      "ai agent talk time uae, ai voice agents in uae, AI Chatbot Talktime in uae, AI Calling talktime in uae, AI Calling agents in uae",
  },
  "/services/ai-automated-chatbot": {
    title: "AI Chatbot Services UAE | AI Chatbot Company in UAE - Euro Digi",
    description:
      "AI chatbot services in UAE from a trusted AI chatbot company in UAE to automate customer support, improve engagement and deliver smarter customer interactions.",
    keywords:
      "AI Chatbot uae, ai chatbot services in uae, ai chatbot company in uae",
  },
  "/services/ai-addon-services": {
    title: "AI Add-on Services UAE | EuroDigital",
    description:
      "Enhance your existing business tools and platforms with flexible, scalable AI features and integrations from EuroDigital in the UAE.",
  },
  "/services/industry-specific": {
    title: "Industry-Specific AI UAE | EuroDigital",
    description:
      "Explore practical, industry-specific AI solutions from EuroDigital for healthcare, real estate, retail, finance, hospitality, and other sectors.",
  },
  "/products/website-builder": {
    title: "AI Website Builder UAE | EuroDigital",
    description:
      "Build conversion-focused websites and sales funnels with EuroDigital's AI website builder for businesses in the UAE.",
  },
  "/products/edcrm": {
    title: "ED-CRM Sales & Marketing Platform | EuroDigital UAE",
    description:
      "Manage leads, pipelines, customer communication, marketing automation, and sales workflows with EuroDigital's ED-CRM platform.",
  },
  "/products/emotionai": {
    title: "Emotion AI Customer Intelligence | EuroDigital UAE",
    description:
      "Use Emotion AI from EuroDigital to understand customer sentiment and create more responsive, personalized engagement experiences.",
  },
  "/privacy": {
    title: "Privacy Policy | EuroDigital",
    description:
      "Read the EuroDigital privacy policy and learn how Euro Digital Technologies LLC handles personal information.",
  },
  "/terms": {
    title: "Terms and Conditions | EuroDigital",
    description:
      "Read the terms and conditions governing the use of EuroDigital services and website.",
  },
  [PRESENCE_PATH]: {
    title: "Our Presence | AI Automation in Abu Dhabi, Dubai & India - Euro Digi",
    description: `Euro Digi provides AI automation services for businesses in ${allRegions}. Choose your region to explore our AI business automation, chatbot, voice agent and promotion services.`,
    keywords:
      "ai automation company in abu dhabi, ai automation company in dubai, AI Automation Agency in India, ai automation services in uae",
  },
  ...industrySeo,
  ...industryPaymentSeo,
};

/** The pages that name no region in their own lists: what they say in the regions other than the UAE. */
const otherPages: Record<string, (region: Region) => SeoEntry> = {
  "/about": ({ name, inName }) => ({
    title: `About EuroDigital | Digital Marketing & AI Automation ${name}`,
    description: `Learn about Euro Digital Technologies LLC, the digital marketing and AI automation company from Abu Dhabi, UAE, and its services for businesses in ${inName}.`,
  }),
  "/contact": ({ name, inName }) => ({
    title: `Contact EuroDigital | Digital Marketing & AI Automation ${name}`,
    description: `Contact EuroDigital about digital marketing, lead generation, CRM, websites, AI agents, chatbots, and business automation services for businesses in ${inName}.`,
  }),
  "/services": ({ name, inName }) => ({
    title: `Digital Marketing, Engagement & Automation Services ${name} | EuroDigital`,
    description: `Explore EuroDigital services for digital marketing, lead generation, CRM, customer engagement, websites, and business automation in ${inName}.`,
  }),
  "/ai-tools": ({ name, inName }) => ({
    title: `AI Tools for Marketing, Sales & Customer Teams ${name} | EuroDigital`,
    description: `Explore EuroDigital's AI Website Builder, ED-CRM, and Emotion AI tools for marketing, sales, and customer engagement teams in ${inName}.`,
  }),
  [PRESENCE_PATH]: ({ name, inName }) => ({
    title: `Our Presence | Euro Digi ${name} and Regional Websites`,
    description: `Euro Digi's website for ${inName}, and our regional websites for businesses in ${allRegions}. Choose your region to explore our AI services.`,
  }),
  "/privacy": ({ name, inName }) => ({
    title: `Privacy Policy | EuroDigital ${name}`,
    description: `Read the EuroDigital privacy policy on our website for ${inName} and learn how Euro Digital Technologies LLC handles personal information.`,
  }),
  "/terms": ({ name, inName }) => ({
    title: `Terms and Conditions | EuroDigital ${name}`,
    description: `Read the terms and conditions governing the use of EuroDigital services and our website for ${inName}.`,
  }),
};

/** The industry pages have a title for the UAE. In another region they say the same about that region. */
function nameRegion({ title, description, keywords }: SeoEntry, { name, inName }: Region): SeoEntry {
  const rename = (text: string) => text.replace(/\bin UAE\b/g, `in ${inName}`).replace(/\bUAE\b/g, name);
  return { title: rename(title), description: rename(description), keywords: keywords?.replace(/\buae\b/gi, name.toLowerCase()) };
}

/** The title, description and so on of a page (its address without the region) in a region. Undefined for an unknown page. */
export function getSeo(region: Region, path: string): PageSeo | undefined {
  const standard = defaultSeo[path];
  if (!standard || region === defaultRegion) return standard;
  if (region.pages?.[path]) return region.pages[path];
  if (path === "/") return homepage(region);
  if (path in regionalPages) return regionalPages[path].seo(region);
  if (path in otherPages) return otherPages[path](region);
  if (path in industrySeo) return nameRegion(standard, region);
  // The payment pages: the same everywhere, and not for search engines.
  return standard;
}

/** Every page of a regional website, by address without the region. */
export const pagePaths = Object.keys(defaultSeo);

/** The pages meant for search engines. */
export const indexedPaths = pagePaths.filter((path) => !defaultSeo[path].robots?.includes("noindex"));
