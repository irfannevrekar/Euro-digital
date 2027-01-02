/**
 * The site map the voice assistant navigates by: the single source of truth for which pages
 * and sections it can open. It is written into the assistant's instructions, used by the
 * navigation tools in the browser, and checked by tests/site-map.test.ts, which fails when an
 * id listed here has no matching `data-agent-id` element in the built page.
 *
 * To make something new reachable by voice:
 *   1. add `data-agent-id="<id>"` to the element on the page;
 *   2. add an entry here with a short description and the words people use to ask for it.
 *
 * Trigger words are hints for the assistant, not a keyword filter: it also understands
 * other phrasings and other languages.
 */
import { industries } from "../../data/industries.js";
import { otherRegions, readAddress, regionPath, regions, type Region } from "../../data/regions.js";

export type TriggerLanguage = "en" | "hi" | "hinglish";
export type Triggers = Record<TriggerLanguage, string[]>;

export interface SiteSection {
  /** Unique within its page; equals the element's `data-agent-id`. */
  id: string;
  title: string;
  description: string;
  triggers: Triggers;
}

export interface SitePage {
  id: string;
  path: string;
  title: string;
  description: string;
  triggers: Triggers;
  sections: SiteSection[];
  /** Set on a regional version: the id of the page it is a version of. */
  base?: string;
  /** Set on a region's homepage and on regional versions: abu-dhabi, dubai, india, uk, ... */
  region?: string;
}

/** The `data-agent-id` of the wrapper that marks which page is on screen. */
export function pageMarker(pageId: string): string {
  return `page-${pageId}`;
}

const pricingTriggers: Triggers = {
  en: ["pricing", "price", "cost", "rate", "plans", "how much", "charges", "fees"],
  hi: ["कीमत", "दाम", "रेट", "कितना है", "कितने का", "खर्चा", "प्लान"],
  hinglish: ["price kya hai", "kitna hai", "kitne ka hai", "daam", "rate", "kharcha", "pricing dikhao", "plans dikhao"],
};

function pricing(id: string, title: string, description: string): SiteSection {
  return { id, title, description, triggers: pricingTriggers };
}

/** Sections every industry page has, in page order. Built from one template: src/pages/IndustryDetailPage.tsx. */
export const industrySections: SiteSection[] = [
  {
    id: "overview",
    title: "Overview",
    description: "Top of the page: the headline promise and the three highlights.",
    triggers: { en: ["overview", "top", "summary", "what is this"], hi: ["ऊपर", "शुरुआत", "ये क्या है"], hinglish: ["upar le chalo", "overview dikhao", "yeh kya hai"] },
  },
  {
    id: "problems",
    title: "The problem",
    description: "The three problems this industry has today.",
    triggers: { en: ["problem", "challenges", "pain points", "why do I need this"], hi: ["समस्या", "दिक्कत", "परेशानी"], hinglish: ["problem kya hai", "dikkat", "kyun chahiye"] },
  },
  {
    id: "solutions",
    title: "Solutions",
    description: "The three solutions we build, set up and manage for this industry.",
    triggers: { en: ["solutions", "what do you offer", "what do you build", "services", "features"], hi: ["समाधान", "सॉल्यूशन", "आप क्या करते हैं", "सेवाएँ"], hinglish: ["solutions dikhao", "kya kya milta hai", "kya offer karte ho", "features kya hain"] },
  },
  {
    id: "solution-1",
    title: "Solution 1",
    description: "The first solution card (for most industries, the calling agent).",
    triggers: { en: ["calling agent", "outbound calls", "voice agent", "first solution"], hi: ["कॉलिंग एजेंट", "कॉल कौन करेगा", "पहला सॉल्यूशन"], hinglish: ["calling agent dikhao", "call kaun karega", "pehla solution"] },
  },
  {
    id: "solution-2",
    title: "Solution 2",
    description: "The second solution card (for most industries, lead generation).",
    triggers: { en: ["lead generation", "ads", "campaigns", "second solution"], hi: ["लीड जनरेशन", "विज्ञापन", "दूसरा सॉल्यूशन"], hinglish: ["lead generation dikhao", "ads wala", "doosra solution"] },
  },
  {
    id: "solution-3",
    title: "Solution 3",
    description: "The third solution card (for most industries, the chat and voice assistant on every channel).",
    triggers: { en: ["chatbot", "whatsapp assistant", "omnichannel", "third solution"], hi: ["चैटबॉट", "व्हाट्सऐप असिस्टेंट", "तीसरा सॉल्यूशन"], hinglish: ["chatbot dikhao", "whatsapp wala assistant", "teesra solution"] },
  },
  {
    id: "before-after",
    title: "Before and after",
    description: "A table comparing how the team works today with how it works with EuroDigital.",
    triggers: { en: ["before and after", "comparison", "what changes", "difference", "benefits"], hi: ["पहले और बाद", "फ़र्क", "फ़ायदा", "क्या बदलेगा"], hinglish: ["kya badlega", "fark kya hai", "fayda kya hai", "comparison dikhao"] },
  },
  {
    id: "addons",
    title: "Add-ons",
    description: "Four optional extras that can be added later.",
    triggers: { en: ["add-ons", "extras", "optional", "what else"], hi: ["ऐड-ऑन", "और क्या", "अतिरिक्त"], hinglish: ["add-ons dikhao", "aur kya kya hai", "extra kya milta hai"] },
  },
  {
    id: "included",
    title: "Included in every build",
    description: "What every build includes as standard: script design, voice and language, integrations, dashboard, weekly review, support.",
    triggers: { en: ["what is included", "standard", "what do I get"], hi: ["क्या शामिल है", "क्या मिलेगा"], hinglish: ["kya included hai", "kya milega", "standard mein kya hai"] },
  },
  {
    id: "integrations",
    title: "Works with your tools",
    description: "The tools the agent connects to: CRM, calendar, WhatsApp, email, telephony, website.",
    triggers: { en: ["integrations", "crm", "does it work with", "tools", "whatsapp integration"], hi: ["इंटीग्रेशन", "सीआरएम", "किससे जुड़ता है"], hinglish: ["integration dikhao", "CRM ke saath chalega", "kis kis se connect hota hai"] },
  },
  {
    id: "getting-started",
    title: "Live in four steps",
    description: "The four steps to go live: discover, build and train, connect, launch and improve.",
    triggers: { en: ["how does it work", "process", "steps", "how do we start", "onboarding", "timeline"], hi: ["कैसे शुरू करें", "प्रक्रिया", "स्टेप्स"], hinglish: ["kaise start karein", "process kya hai", "steps dikhao", "kaise kaam karta hai"] },
  },
  {
    id: "faqs",
    title: "Common questions",
    description: "Three common questions with answers.",
    triggers: { en: ["faq", "questions", "common questions", "doubts"], hi: ["सवाल", "आम सवाल", "शंका"], hinglish: ["FAQ dikhao", "sawaal", "doubts"] },
  },
  {
    id: "book-demo",
    title: "Book a demo",
    description: "The closing call to action with the Book a demo button.",
    triggers: { en: ["book a demo", "demo", "talk to sales", "get started"], hi: ["डेमो बुक", "डेमो चाहिए", "बात करनी है"], hinglish: ["demo book karo", "demo chahiye", "team se baat karni hai"] },
  },
];

/** Only the real-estate page has the live voice demo card. */
const liveDemoSection: SiteSection = {
  id: "live-demo",
  title: "Live voice demo",
  description: "The card where the visitor talks to this assistant.",
  triggers: { en: ["live demo", "voice demo", "talk to the agent"], hi: ["लाइव डेमो", "आवाज़ वाला डेमो"], hinglish: ["live demo dikhao", "voice demo"] },
};

const industryWords: Record<string, Partial<Triggers>> = {
  "real-estate": {
    en: ["real estate", "property", "builders", "developers", "brokers", "realty"],
    hi: ["रियल एस्टेट", "प्रॉपर्टी", "बिल्डर", "मकान", "ज़मीन-जायदाद"],
    hinglish: ["real estate wala", "property wala", "builder ke liye", "flat bechne ke liye"],
  },
  healthcare: { en: ["healthcare", "clinic", "hospital", "doctors"], hi: ["हेल्थकेयर", "क्लिनिक", "अस्पताल"], hinglish: ["clinic ke liye", "hospital wala"] },
  "insurance-company": { en: ["insurance"], hi: ["बीमा", "इंश्योरेंस"], hinglish: ["insurance wala", "bima"] },
  "banking-system": { en: ["banking", "bank", "loans"], hi: ["बैंक", "बैंकिंग"], hinglish: ["bank ke liye", "loan wala"] },
  education: { en: ["education", "school", "college", "coaching", "institute"], hi: ["शिक्षा", "स्कूल", "कॉलेज", "कोचिंग"], hinglish: ["school ke liye", "coaching wala"] },
  restaurants: { en: ["restaurant", "cafe", "food"], hi: ["रेस्टोरेंट", "होटल"], hinglish: ["restaurant ke liye"] },
  "travel-agencies": { en: ["travel", "tours", "travel agency"], hi: ["ट्रैवल", "यात्रा"], hinglish: ["travel agency ke liye"] },
  ecommerce: { en: ["ecommerce", "online store", "shop"], hi: ["ई-कॉमर्स", "ऑनलाइन दुकान"], hinglish: ["online store ke liye"] },
  "law-firms": { en: ["law firm", "lawyers", "legal"], hi: ["वकील", "लॉ फर्म"], hinglish: ["lawyer ke liye", "law firm wala"] },
  logistics: { en: ["logistics", "transport", "delivery", "courier"], hi: ["लॉजिस्टिक्स", "ट्रांसपोर्ट"], hinglish: ["transport wala", "delivery ke liye"] },
  "solar-companies": { en: ["solar"], hi: ["सोलर"], hinglish: ["solar wala"] },
};

const industryPages: SitePage[] = industries.map((industry) => {
  const words = industryWords[industry.slug] ?? {};
  const name = industry.title.toLowerCase();
  return {
    id: industry.slug,
    path: `/services/industry-specific/${industry.slug}`,
    title: `AI for ${industry.title}`,
    description: industry.heroDescription,
    triggers: {
      en: words.en ?? [name],
      hi: words.hi ?? [],
      hinglish: words.hinglish ?? [`${name} ke liye`],
    },
    sections: industry.slug === "real-estate" ? [industrySections[0]!, liveDemoSection, ...industrySections.slice(1)] : industrySections,
  };
});

/** The pages written out by hand. The regional pages are added below, from src/data/regions.ts. */
const basePages: SitePage[] = [
  {
    id: "home",
    path: "/",
    title: "Home",
    description: "The EuroDigital home page: who we are, the services at a glance and client testimonials.",
    triggers: { en: ["home", "home page", "main page", "start"], hi: ["होम", "होम पेज", "मुख्य पेज"], hinglish: ["home pe le chalo", "main page", "shuru wala page"] },
    sections: [
      {
        id: "home-services",
        title: "Our services",
        description: "The services overview on the home page.",
        triggers: { en: ["services overview", "what do you do"], hi: ["सेवाएँ", "आप क्या करते हैं"], hinglish: ["services dikhao", "aap kya karte ho"] },
      },
      {
        id: "testimonials",
        title: "Testimonials",
        description: "What clients say about EuroDigital.",
        triggers: { en: ["testimonials", "reviews", "clients", "customer stories"], hi: ["रिव्यू", "ग्राहकों की राय"], hinglish: ["reviews dikhao", "clients kya bolte hain", "testimonials"] },
      },
    ],
  },
  {
    id: "services",
    path: "/services",
    title: "All services",
    description: "Every EuroDigital service, grouped into digital marketing, AI customer engagement and AI business automation.",
    triggers: { en: ["services", "all services", "what do you offer"], hi: ["सभी सेवाएँ", "सर्विसेज़"], hinglish: ["saari services dikhao", "services ka page"] },
    sections: [],
  },
  {
    id: "industries",
    path: "/services/industry-specific",
    title: "Industry-specific AI",
    description: "The list of industries we build AI agents for; each links to its own page.",
    triggers: { en: ["industries", "industry list", "which industries", "other industries"], hi: ["इंडस्ट्री", "कौन-कौन सी इंडस्ट्री"], hinglish: ["industries dikhao", "kaun kaun si industry", "doosri industries"] },
    sections: [
      {
        id: "industry-list",
        title: "Industries we serve",
        description: "Cards for every industry.",
        triggers: { en: ["industry cards", "list of industries"], hi: ["इंडस्ट्री की सूची"], hinglish: ["industries ki list"] },
      },
    ],
  },
  ...industryPages,
  {
    id: "ai-agent-talk-time",
    path: "/services/ai-agent-talk-time",
    title: "AI Agent Talk Time",
    description: "AI voice agents for inbound and outbound calls, with the prices of the calling plans and the website voice widget plans. This is where voice-agent pricing lives.",
    triggers: { en: ["voice agent", "calling agent", "talk time", "ai calls", "voice agent pricing"], hi: ["वॉइस एजेंट", "कॉलिंग एजेंट", "कॉल वाला एजेंट"], hinglish: ["voice agent wala page", "calling agent ka price", "call wala AI"] },
    sections: [
      pricing("calling-plans", "AI calling plans", "Prices of the AI calling plans."),
      {
        id: "widget-plans",
        title: "AI voice widget plans",
        description: "Prices of the website voice widget plans.",
        triggers: { en: ["voice widget price", "widget plans", "website voice assistant price"], hi: ["विजेट की कीमत", "वेबसाइट वॉइस विजेट"], hinglish: ["widget ka price", "website wale voice assistant ka rate"] },
      },
    ],
  },
  {
    id: "ai-automated-chatbot",
    path: "/services/ai-automated-chatbot",
    title: "AI Automated Chatbot",
    description: "Chat agents for the website, WhatsApp and social channels, with pricing by channel.",
    triggers: { en: ["chatbot", "chat agent", "whatsapp bot", "chatbot pricing"], hi: ["चैटबॉट", "व्हाट्सऐप बॉट"], hinglish: ["chatbot wala page", "whatsapp bot", "chatbot ka price"] },
    sections: [pricing("pricing", "Chatbot pricing", "Chatbot prices by channel.")],
  },
  {
    id: "ai-business-automation",
    path: "/services/ai-business-automation",
    title: "AI Business Automation",
    description: "Custom AI agents that automate lead follow-up, after-sales service and other business processes, with usage-based pricing.",
    triggers: { en: ["business automation", "automation", "workflow automation"], hi: ["ऑटोमेशन", "बिज़नेस ऑटोमेशन"], hinglish: ["automation wala page", "business automation"] },
    sections: [pricing("pricing", "Automation pricing", "Pay only for what you use: the automation price cards.")],
  },
  {
    id: "ai-business-promotion",
    path: "/services/ai-business-promotion",
    title: "AI Business Promotion",
    description: "AI-made ads and promotional videos without models, voiceover artists or a production crew, with pricing.",
    triggers: { en: ["promotion", "ads", "ai ads", "marketing videos", "advertising"], hi: ["प्रमोशन", "विज्ञापन", "ऐड"], hinglish: ["ads wala page", "promotion", "ad banwana hai"] },
    sections: [pricing("pricing", "Promotion pricing", "The promotion price cards.")],
  },
  {
    id: "ai-addon-services",
    path: "/services/ai-addon-services",
    title: "AI Add-on Services",
    description: "Tailor-made AI add-ons on top of existing systems, including AI avatars, with pricing.",
    triggers: { en: ["add-on services", "ai avatar", "avatars"], hi: ["ऐड-ऑन सर्विस", "अवतार"], hinglish: ["add-on services", "AI avatar wala"] },
    sections: [pricing("pricing", "Avatar pricing", "The avatar plans and prices.")],
  },
  {
    id: "website-builder",
    path: "/products/website-builder",
    title: "AI Website Builder",
    description: "Corporate websites and apps built by EuroDigital, with packages and prices.",
    triggers: { en: ["website builder", "website", "build a website", "web design"], hi: ["वेबसाइट", "वेबसाइट बनवानी है"], hinglish: ["website banwani hai", "website builder", "website ka price"] },
    sections: [pricing("pricing", "Website pricing", "Website packages and prices.")],
  },
  {
    id: "edcrm",
    path: "/products/edcrm",
    title: "ED-CRM",
    description: "EuroDigital's CRM: leads from every channel in one system, with bots that pre-qualify and nurture them. Includes plans and prices.",
    triggers: { en: ["crm", "ed crm", "lead management"], hi: ["सीआरएम", "लीड मैनेजमेंट"], hinglish: ["CRM wala page", "ED CRM", "CRM ka price"] },
    sections: [
      pricing("pricing", "ED-CRM pricing", "ED-CRM plans, monthly prices and the one-time customization fee."),
      {
        id: "feature-comparison",
        title: "What's included with ED-CRM",
        description: "Table: each ED-CRM feature, the tool it replaces and that tool's cost. Not the plans.",
        triggers: { en: ["crm features", "tools it replaces"], hi: ["सीआरएम के फ़ीचर"], hinglish: ["CRM ke features"] },
      },
    ],
  },
  {
    id: "emotionai",
    path: "/products/emotionai",
    title: "Emotion AI",
    description: "Voice AI that adjusts to the customer's tone and sentiment. Includes plans and prices.",
    triggers: { en: ["emotion ai", "emotional ai", "sentiment"], hi: ["इमोशन एआई"], hinglish: ["emotion AI wala page"] },
    sections: [pricing("pricing", "Emotion AI pricing", "Emotion AI plans and prices.")],
  },
  {
    id: "ai-tools",
    path: "/ai-tools",
    title: "AI Tools",
    description: "The three EuroDigital products side by side: AI Website Builder, ED-CRM and Emotion AI.",
    triggers: { en: ["ai tools", "products", "tools"], hi: ["एआई टूल्स", "प्रोडक्ट"], hinglish: ["AI tools dikhao", "products dikhao"] },
    sections: [],
  },
  {
    id: "solutions-digital-marketing",
    path: "/solutions/digital-marketing-and-promotions",
    title: "Digital Marketing and Promotions",
    description: "Campaigns, websites, CRM and WhatsApp follow-up as one customer-acquisition system.",
    triggers: { en: ["digital marketing", "marketing", "lead generation services"], hi: ["डिजिटल मार्केटिंग", "मार्केटिंग"], hinglish: ["digital marketing wala page", "marketing"] },
    sections: [],
  },
  {
    id: "solutions-customer-engagement",
    path: "/solutions/ai-customer-engagement",
    title: "AI Customer Engagement",
    description: "Faster, consistent customer help across phone, chat and messaging.",
    triggers: { en: ["customer engagement", "customer support ai", "customer service"], hi: ["कस्टमर सपोर्ट", "ग्राहक सेवा"], hinglish: ["customer support wala", "customer engagement"] },
    sections: [],
  },
  {
    id: "solutions-business-automation",
    path: "/solutions/ai-business-automation",
    title: "AI Business Automation solutions",
    description: "The third solution group: automating business processes, with the services and products that belong to it.",
    triggers: { en: ["business automation solutions", "automation solution", "process automation"], hi: ["बिज़नेस ऑटोमेशन", "ऑटोमेशन सॉल्यूशन"], hinglish: ["automation wala solution", "business automation solutions"] },
    sections: [],
  },
  {
    id: "presence",
    path: "/our-presence",
    title: "Our presence",
    description: "The regional EuroDigital websites: UAE, Abu Dhabi, Dubai, India, UK, Australia, New Zealand, Canada, Oman, Qatar and Kuwait.",
    triggers: { en: ["locations", "offices", "where are you", "presence", "which countries"], hi: ["ऑफिस कहाँ है", "लोकेशन", "पता"], hinglish: ["office kahan hai", "location", "aap kahan ho"] },
    sections: [],
  },
  {
    id: "contact",
    path: "/contact",
    title: "Contact",
    description: "The contact page with the booking calendar for a consultation.",
    triggers: { en: ["contact", "contact us", "get in touch", "phone number", "email", "book a consultation"], hi: ["संपर्क", "कॉन्टैक्ट", "फ़ोन नंबर"], hinglish: ["contact karna hai", "contact page", "number chahiye", "baat karni hai"] },
    sections: [
      {
        id: "booking",
        title: "Booking calendar",
        description: "The calendar to book a consultation.",
        triggers: { en: ["booking calendar", "book a call", "schedule a meeting"], hi: ["अपॉइंटमेंट", "मीटिंग बुक"], hinglish: ["meeting book karni hai", "calendar dikhao"] },
      },
    ],
  },
  {
    id: "privacy",
    path: "/privacy",
    title: "Privacy policy",
    description: "How EuroDigital handles personal data.",
    triggers: { en: ["privacy", "privacy policy", "data policy"], hi: ["प्राइवेसी", "गोपनीयता"], hinglish: ["privacy policy dikhao"] },
    sections: [],
  },
  {
    id: "terms",
    path: "/terms",
    title: "Terms and conditions",
    description: "The terms of using EuroDigital's services.",
    triggers: { en: ["terms", "terms and conditions"], hi: ["नियम और शर्तें"], hinglish: ["terms dikhao", "terms and conditions"] },
    sections: [],
  },
];

const homePage = basePages[0]!;

/** The homepage of each regional website (the region menu and Our Presence lead there). */
const regionPages: SitePage[] = otherRegions.map((region) => ({
  id: `region-${region.slug}`,
  path: regionPath(region, homePage.path),
  title: region.home.heading,
  description: `The home page of EuroDigital's website for ${region.inName}: the same services, for businesses there.`,
  triggers: { en: [`services in ${region.inName}`], hi: [], hinglish: [] },
  sections: homePage.sections,
  region: region.slug,
}));

const versionId = (page: SitePage, slug: string) => (page === homePage ? `region-${slug}` : `${page.id}-${slug}`);

/**
 * All other pages of the regional websites (/dubai/services/<service> and so on): the same page
 * components, so the same sections. Built from the site's own list of regions, so a new region
 * there appears here without another edit.
 */
const regionalPages: SitePage[] = otherRegions.flatMap((region: Region) =>
  basePages.slice(1).map((base) => ({
    id: versionId(base, region.slug),
    path: regionPath(region, base.path),
    title: `${base.title} in ${region.inName}`,
    description: `The ${base.title} page for ${region.inName}: the same content and the same sections.`,
    triggers: { en: [`${base.title} in ${region.inName}`], hi: [], hinglish: [] },
    sections: base.sections,
    base: base.id,
    region: region.slug,
  })),
);

/** The places a page can be opened for. "uae" is the plain website. */
export const places = regions.map((region) => region.slug);

/** The pages the assistant is told about. Their versions in other places are opened with the page id and the place. */
export const listedPages: SitePage[] = basePages;

/** Every page the assistant can open: exactly the pages of sitemap.xml (tests/site-map.test.ts checks it). */
export const siteMap: SitePage[] = [...basePages, ...regionPages, ...regionalPages];

export function findPage(pageId: string): SitePage | null {
  return siteMap.find((page) => page.id === pageId) ?? null;
}

/** The site-map page for a browser path, ignoring a trailing slash. Null for pages the assistant does not know. */
export function pageForPath(pathname: string): SitePage | null {
  const { region, path } = readAddress(pathname);
  return siteMap.find((page) => page.path === regionPath(region, path)) ?? null;
}

/** Which page it is, whatever the region: "healthcare" for the healthcare page of every region. */
export function pageKind(page: SitePage | null | undefined): string | null {
  return page?.base ?? page?.id ?? null;
}

export function findSection(page: SitePage, sectionId: string): SiteSection | null {
  return page.sections.find((section) => section.id === sectionId) ?? null;
}

/** Every section id used anywhere, for the tool definitions. */
export function allSectionIds(): string[] {
  return [...new Set(siteMap.flatMap((page) => page.sections.map((section) => section.id)))];
}

/**
 * The page to really open when `target` is asked for by a visitor who is on `current`: someone
 * on the Dubai website gets the Dubai version of the next page. A place asked for by name comes first.
 */
export function pageInRegion(target: SitePage, current: SitePage | null, place?: string): SitePage {
  if (target.region && !place) return target;
  const wanted = place ?? current?.region;
  const plain = target.base ? (findPage(target.base) ?? target) : target.region ? homePage : target;
  return (wanted && findPage(versionId(plain, wanted))) || plain;
}
