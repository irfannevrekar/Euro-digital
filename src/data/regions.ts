/**
 * The regional websites. The whole website exists once for each region: the UAE at "/" and every
 * other region under its own address (/india, /india/services, /india/products/edcrm, ...). The
 * pages are the same; this file holds what differs. Addresses, menus, titles, language tags, the
 * sitemap and the voice assistant all read this list.
 *
 * To add a region: add it here, and add its country to the redirects of "/" in vercel.json.
 * tests/regions.test.ts checks that everything fits together.
 */
export type SeoEntry = {
  title: string;
  description: string;
  keywords?: string;
};

export type Region = {
  slug: string;
  /** What the region's addresses start with. Empty for the default region. */
  prefix: string;
  /** Short name, for the region menu and for titles. */
  name: string;
  /** Full name where the short one is an abbreviation. */
  longName?: string;
  /** The name as it follows "in": "in the UK", "in Dubai". */
  inName: string;
  /** The page language (<html lang>). */
  lang: string;
  /**
   * The language and country search engines show this website to (hreflang). Only for countries:
   * Google knows no codes for cities, so Abu Dhabi and Dubai stand on their own, without one.
   */
  hreflang?: string;
  /** Visitors from this country who open "/" are taken to this region (vercel.json). */
  country?: string;
  /** Picture for the Our Presence page. */
  image: string;
  imageAlt: string;
  /** The words of the region's homepage. */
  home: {
    heading: string;
    paragraphs: [string, string];
    seo: SeoEntry;
  };
  /** Title and description written by hand for single pages, by address without the region: { "/contact": {...} }. */
  pages?: Record<string, SeoEntry>;
};

/** A service, product or solution page that names the region in its title and in the bar on top. */
export type RegionalPage = {
  slug: string;
  title: string;
  seo: (region: Pick<Region, "name" | "inName">) => SeoEntry;
};

export const SITE_URL = "https://www.eurodigi.ai";

export const PRESENCE_PATH = "/our-presence";

export const regions: Region[] = [
  {
    slug: "uae",
    prefix: "",
    name: "UAE",
    inName: "the UAE",
    lang: "en-AE",
    hreflang: "en-AE",
    country: "AE",
    image: "/presence/uae.jpg",
    imageAlt: "Sheikh Zayed Grand Mosque under a clear blue sky",
    home: {
      heading: "Best AI Automation Company in the UAE for Enterprises",
      paragraphs: [
        "Euro Digital Technologies is one of the leading AI Automation Companies based in Abu Dhabi, UAE, offering end-to-end AI Business Automation solutions for various industries, including real estate, healthcare, consultancy firms, SaaS companies, insurance companies, BFSI, solar companies, digital marketing, ecommerce businesses, education, law firms and many more.",
        "Euro Digital is your one-stop AI Business Solutions Company in the UAE, helping you manage your business with result-oriented services like AI automated chatbots and AI agent talk time, 100% customized to your business needs.",
      ],
      seo: {
        title: "Best AI Automation Company in UAE for Enterprise | AI Business Solutions Company UAE",
        description:
          "Euro Digi is one of the leading AI Automation Company in UAE for Small Business & Enterprises. We provide AI Business Solutions, Automation & consulting services in UAE.",
        keywords:
          "Best AI Automation Company in UAE, AI Automation Company for Enterprises UAE, AI Business Solutions Company UAE, AI Automation Services for Small Businesses UAE, Affordable AI Automation Services UAE, AI Automation Consultants UAE, Custom AI Agent Development UAE",
      },
    },
  },
  {
    slug: "abu-dhabi",
    prefix: "/abu-dhabi",
    name: "Abu Dhabi",
    inName: "Abu Dhabi",
    lang: "en-AE",
    image: "/presence/abu-dhabi.jpg",
    imageAlt: "Aldar Headquarters building in Abu Dhabi",
    home: {
      heading: "AI Automation Company in Abu Dhabi",
      paragraphs: [
        "EuroDigital is an AI automation company headquartered in Abu Dhabi. We help local businesses automate customer conversations, lead follow-up and internal processes with AI agents, chatbots and voice agents that fit the way their teams already work.",
        "Euro Digital is your one-stop AI Business Solutions Company in Abu Dhabi, helping you manage your business with result-oriented services like AI automated chatbots and AI agent talk time, 100% customized to your business needs.",
      ],
      seo: {
        title: "AI Automation Company in Abu Dhabi | Business Automation Services Abu Dhabi - Euro Digi",
        description:
          "Euro Digi is an AI automation company in Abu Dhabi providing AI business automation, AI chatbots, AI voice agents and business automation services for Abu Dhabi businesses.",
        keywords:
          "ai automation company in abu dhabi, Business Automation Services Abu Dhabi, ai automation services in abu dhabi, ai business automation company in abu dhabi",
      },
    },
  },
  {
    slug: "dubai",
    prefix: "/dubai",
    name: "Dubai",
    inName: "Dubai",
    lang: "en-AE",
    image: "/presence/dubai.jpg",
    imageAlt: "Burj Khalifa and the Dubai skyline at sunset",
    home: {
      heading: "AI Automation Company in Dubai",
      paragraphs: [
        "EuroDigital is an AI automation agency helping Dubai businesses automate customer conversations, lead follow-up and day-to-day operations. We build AI agents, chatbots and voice agents around the systems you already use, then support them as your business grows.",
        "Euro Digital is your one-stop AI Business Solutions Company for businesses in Dubai, helping you manage your business with result-oriented services like AI automated chatbots and AI agent talk time, 100% customized to your business needs.",
      ],
      seo: {
        title: "AI Automation Company in Dubai | AI Automation Agency Dubai - Euro Digi",
        description:
          "Euro Digi is an AI automation company in Dubai offering AI business automation, AI chatbot development, AI voice agents and custom AI development services for Dubai businesses.",
        keywords:
          "ai automation company in dubai, AI Automation Agency Dubai, AI Development Company Dubai, ai automation services in dubai, ai business automation company in dubai, AI Chatbot Development Dubai, AI Voice Agent Company Dubai",
      },
    },
  },
  {
    slug: "india",
    prefix: "/india",
    name: "India",
    inName: "India",
    lang: "en-IN",
    hreflang: "en-IN",
    country: "IN",
    image: "/presence/india.jpg",
    imageAlt: "Gateway of India monument on the waterfront",
    home: {
      heading: "AI Automation Agency in India",
      paragraphs: [
        "EuroDigital helps businesses in India automate business processes, customer conversations and workflows with AI. From AI voice agents and WhatsApp chatbots to custom AI integrations, we plan, build and support automation around the systems you already use.",
        "Euro Digital is your one-stop AI Business Solutions Company for businesses in India, helping you manage your business with result-oriented services like AI automated chatbots and AI agent talk time, 100% customized to your business needs.",
      ],
      seo: {
        title: "AI Automation Agency in India | AI Automation Solutions Provider India - Euro Digi",
        description:
          "Euro Digi is an AI automation agency serving India with business process automation, AI workflow automation, AI voice agents, WhatsApp AI chatbots and AI integration services.",
        keywords:
          "AI Automation Agency in India, AI Automation Solutions Provider India, Business Process Automation India, AI Workflow Automation India, Custom AI Automation Development India, AI Integration Services India, Enterprise AI Automation India, AI Implementation Company India, AI Voice Agent Development India, WhatsApp AI Chatbot Development India, AI Consulting Company India",
      },
    },
  },
  {
    slug: "uk",
    prefix: "/uk",
    name: "UK",
    longName: "United Kingdom",
    inName: "the UK",
    lang: "en-GB",
    hreflang: "en-GB",
    country: "GB",
    image: "/presence/uk.jpg",
    imageAlt: "Big Ben and Westminster Bridge on the River Thames in London",
    home: {
      heading: "AI Automation Services in the UK",
      paragraphs: [
        "EuroDigital helps businesses in the UK answer more enquiries and spend less time on routine work with AI. We build AI voice agents, chatbots and automated follow-up around the CRM, website and phone systems you already use, and support them after they go live.",
        "Euro Digital is your one-stop AI Business Solutions Company for businesses in the UK, helping you manage your business with result-oriented services like AI automated chatbots and AI agent talk time, 100% customized to your business needs.",
      ],
      seo: {
        title: "AI Automation Services UK | AI Voice Agents & Chatbots - Euro Digi",
        description:
          "Euro Digi provides AI automation services for businesses in the UK: AI voice agents, AI chatbots, CRM automation and business process automation.",
        keywords:
          "ai automation services uk, ai business automation uk, ai automation agency for uk businesses, ai voice agents uk, ai chatbot development uk, business process automation uk, whatsapp ai chatbot uk",
      },
    },
  },
  {
    slug: "australia",
    prefix: "/australia",
    name: "Australia",
    inName: "Australia",
    lang: "en-AU",
    hreflang: "en-AU",
    country: "AU",
    image: "/presence/australia.jpg",
    imageAlt: "Sydney Harbour Bridge and the city on a sunny day",
    home: {
      heading: "AI Automation Services in Australia",
      paragraphs: [
        "EuroDigital helps businesses in Australia respond to every lead and keep everyday processes moving with AI. AI voice agents take and make calls, chatbots answer customers around the clock, and custom automation connects the systems your team already works in.",
        "Euro Digital is your one-stop AI Business Solutions Company for businesses in Australia, helping you manage your business with result-oriented services like AI automated chatbots and AI agent talk time, 100% customized to your business needs.",
      ],
      seo: {
        title: "AI Automation Services Australia | AI Voice Agents & Chatbots - Euro Digi",
        description:
          "Euro Digi provides AI automation services for businesses in Australia, from AI voice agents and AI chatbots to CRM and workflow automation.",
        keywords:
          "ai automation services australia, ai business automation australia, ai automation agency for australian businesses, ai voice agents australia, ai chatbot development australia, workflow automation australia",
      },
    },
  },
  {
    slug: "new-zealand",
    prefix: "/new-zealand",
    name: "New Zealand",
    inName: "New Zealand",
    lang: "en-NZ",
    hreflang: "en-NZ",
    country: "NZ",
    image: "/presence/new-zealand.jpg",
    imageAlt: "Red Wellington cable car above the city and the harbour",
    home: {
      heading: "AI Automation Services in New Zealand",
      paragraphs: [
        "EuroDigital helps businesses in New Zealand do more with the team they have. Our AI agents handle calls, chats and follow-up, and our automation takes over repetitive steps between your existing systems, so your people can concentrate on customers.",
        "Euro Digital is your one-stop AI Business Solutions Company for businesses in New Zealand, helping you manage your business with result-oriented services like AI automated chatbots and AI agent talk time, 100% customized to your business needs.",
      ],
      seo: {
        title: "AI Automation Services New Zealand | AI Agents & Chatbots - Euro Digi",
        description:
          "Euro Digi provides AI automation services for businesses in New Zealand: AI agents for calls and chats, lead follow-up and business process automation.",
        keywords:
          "ai automation services new zealand, ai business automation nz, ai automation agency for nz businesses, ai voice agents new zealand, ai chatbot development new zealand, business process automation nz",
      },
    },
  },
  {
    slug: "canada",
    prefix: "/canada",
    name: "Canada",
    inName: "Canada",
    lang: "en-CA",
    hreflang: "en-CA",
    country: "CA",
    image: "/presence/canada.jpg",
    imageAlt: "CN Tower and the Toronto skyline on Lake Ontario",
    home: {
      heading: "AI Automation Services in Canada",
      paragraphs: [
        "EuroDigital helps businesses in Canada automate customer conversations, lead qualification and day-to-day operations with AI. We plan, build and support AI voice agents, chatbots and custom integrations that fit the tools your business already runs on.",
        "Euro Digital is your one-stop AI Business Solutions Company for businesses in Canada, helping you manage your business with result-oriented services like AI automated chatbots and AI agent talk time, 100% customized to your business needs.",
      ],
      seo: {
        title: "AI Automation Services Canada | AI Voice Agents & Chatbots - Euro Digi",
        description:
          "Euro Digi provides AI automation services for businesses in Canada, including AI voice agents, AI chatbots, lead qualification and workflow automation.",
        keywords:
          "ai automation services canada, ai business automation canada, ai automation agency for canadian businesses, ai voice agents canada, ai chatbot development canada, workflow automation canada",
      },
    },
  },
  {
    slug: "oman",
    prefix: "/oman",
    name: "Oman",
    inName: "Oman",
    lang: "en-OM",
    hreflang: "en-OM",
    country: "OM",
    image: "/presence/oman.jpg",
    imageAlt: "Al Jalali Fort above the harbour of Muscat",
    home: {
      heading: "AI Automation Services in Oman",
      paragraphs: [
        "EuroDigital helps businesses in Oman answer enquiries faster and follow up with every lead. We build AI voice agents, chatbots and automated workflows around the phone, WhatsApp and CRM systems you already use, and support them after they go live.",
        "Euro Digital is your one-stop AI Business Solutions Company for businesses in Oman, helping you manage your business with result-oriented services like AI automated chatbots and AI agent talk time, 100% customized to your business needs.",
      ],
      seo: {
        title: "AI Automation Services Oman | AI Voice Agents & Chatbots - Euro Digi",
        description:
          "Euro Digi provides AI automation services for businesses in Oman: AI voice agents, website and WhatsApp chatbots, lead follow-up and business process automation.",
        keywords:
          "ai automation services oman, ai business automation oman, ai automation company for omani businesses, ai voice agents oman, ai chatbot development oman, whatsapp ai chatbot oman, business process automation oman",
      },
    },
  },
  {
    slug: "qatar",
    prefix: "/qatar",
    name: "Qatar",
    inName: "Qatar",
    lang: "en-QA",
    hreflang: "en-QA",
    country: "QA",
    image: "/presence/qatar.jpg",
    imageAlt: "Colourful wooden dhow on the bay in front of the Doha skyline",
    home: {
      heading: "AI Automation Services in Qatar",
      paragraphs: [
        "EuroDigital helps businesses in Qatar take care of customer conversations and routine work with AI. Our voice agents and chatbots answer enquiries, qualify leads and book appointments, while automation carries the details into the systems your team already uses.",
        "Euro Digital is your one-stop AI Business Solutions Company for businesses in Qatar, helping you manage your business with result-oriented services like AI automated chatbots and AI agent talk time, 100% customized to your business needs.",
      ],
      seo: {
        title: "AI Automation Services Qatar | AI Voice Agents & Chatbots - Euro Digi",
        description:
          "Euro Digi provides AI automation services for businesses in Qatar, including AI voice agents, AI chatbots, appointment booking and CRM automation.",
        keywords:
          "ai automation services qatar, ai business automation qatar, ai automation company for qatari businesses, ai voice agents qatar, ai chatbot development qatar, whatsapp ai chatbot qatar, crm automation qatar",
      },
    },
  },
  {
    slug: "kuwait",
    prefix: "/kuwait",
    name: "Kuwait",
    inName: "Kuwait",
    lang: "en-KW",
    hreflang: "en-KW",
    country: "KW",
    image: "/presence/kuwait.jpg",
    imageAlt: "Kuwait Towers under a clear blue sky in Kuwait City",
    home: {
      heading: "AI Automation Services in Kuwait",
      paragraphs: [
        "EuroDigital helps businesses in Kuwait give every customer a quick answer, day and night. We set up AI voice agents for calls, chatbots for your website and WhatsApp, and automation that takes repetitive tasks off your team, all connected to the tools you already use.",
        "Euro Digital is your one-stop AI Business Solutions Company for businesses in Kuwait, helping you manage your business with result-oriented services like AI automated chatbots and AI agent talk time, 100% customized to your business needs.",
      ],
      seo: {
        title: "AI Automation Services Kuwait | AI Voice Agents & Chatbots - Euro Digi",
        description:
          "Euro Digi provides AI automation services for businesses in Kuwait: AI voice agents for calls, AI chatbots for websites and WhatsApp, and workflow automation.",
        keywords:
          "ai automation services kuwait, ai business automation kuwait, ai automation company for kuwaiti businesses, ai voice agents kuwait, ai chatbot development kuwait, whatsapp ai chatbot kuwait, workflow automation kuwait",
      },
    },
  },
];

export const defaultRegion = regions[0];

/** Every region but the default one: those with an address of their own in front. */
export const otherRegions = regions.slice(1);

export function getRegion(slug: unknown) {
  return regions.find((region) => region.slug === slug);
}

/** Splits a page address into its region and the address of the page itself: "/india/contact" is "/contact" in India. */
export function readAddress(pathname: string): { region: Region; path: string } {
  const address = pathname.replace(/\/+$/, "") || "/";
  const region = otherRegions.find(({ prefix }) => address === prefix || address.startsWith(`${prefix}/`)) ?? defaultRegion;
  return { region, path: address.slice(region.prefix.length) || "/" };
}

/** The address of a page in a region. Links to other websites and to a place on the same page stay as they are. */
export function regionPath(region: Region, path: string) {
  if (!path.startsWith("/") || path.startsWith("//")) return path;
  return path === "/" ? region.prefix || "/" : `${region.prefix}${path}`;
}

/** The full address, for search engines. */
export function regionUrl(region: Region, path: string) {
  return `${SITE_URL}${regionPath(region, path)}`;
}

/** The same page in each country, for hreflang. The default region is also the one for everybody else. */
export function languageVersions(path: string) {
  return [
    ...regions.flatMap((region) => (region.hreflang ? [{ hreflang: region.hreflang, href: regionUrl(region, path) }] : [])),
    { hreflang: "x-default", href: regionUrl(defaultRegion, path) },
  ];
}

export const regionalServices: RegionalPage[] = [
  {
    slug: "ai-business-automation",
    title: "AI Business Automation",
    seo: ({ name, inName }) => ({
      title: `AI Business Automation Services in ${inName} | Euro Digi`,
      description: `Euro Digi provides AI business automation services in ${inName} to automate workflows, reduce repetitive work and add AI to the systems your business already uses.`,
      keywords: `ai business automation services in ${name.toLowerCase()}, ai business automation company in ${name.toLowerCase()}, ai automation services in ${name.toLowerCase()}, business process automation ${name.toLowerCase()}`,
    }),
  },
  {
    slug: "ai-business-promotion",
    title: "AI Business Promotion",
    seo: ({ name, inName }) => ({
      title: `AI Business Promotion Services in ${inName} | Euro Digi`,
      description: `Get AI business promotion services in ${inName} from Euro Digi: professional-quality AI ads and campaigns that grow your brand visibility and reach, quickly and affordably.`,
      keywords: `ai business promotion services in ${name.toLowerCase()}, ai business promotion company in ${name.toLowerCase()}, ai digital marketing services in ${name.toLowerCase()}`,
    }),
  },
  {
    slug: "ai-agent-talk-time",
    title: "AI Agent Talk Time",
    seo: ({ name, inName }) => ({
      title: `AI Agent Talk Time ${name} | AI Voice Agents in ${inName} - Euro Digi`,
      description: `AI voice agents in ${inName} with flexible AI agent talk time for inbound calls, lead qualification, appointment booking and customer follow-up.`,
      keywords: `ai agent talk time ${name.toLowerCase()}, ai voice agents in ${name.toLowerCase()}, ai calling agents in ${name.toLowerCase()}, ai receptionist ${name.toLowerCase()}`,
    }),
  },
  {
    slug: "ai-automated-chatbot",
    title: "AI Automated Chatbot",
    seo: ({ name, inName }) => ({
      title: `AI Chatbot Services in ${inName} | AI Chatbot Company ${name} - Euro Digi`,
      description: `AI chatbot services in ${inName} for websites, WhatsApp and social channels to automate customer support, capture leads and answer enquiries 24/7.`,
      keywords: `ai chatbot services in ${name.toLowerCase()}, ai chatbot company in ${name.toLowerCase()}, whatsapp ai chatbot ${name.toLowerCase()}, ai chatbot development ${name.toLowerCase()}`,
    }),
  },
  {
    slug: "ai-addon-services",
    title: "AI Add-on Services",
    seo: ({ name, inName }) => ({
      title: `AI Add-on Services in ${inName} | Custom AI Integration - Euro Digi`,
      description: `Custom AI add-ons and integration services in ${inName} that bring intelligent follow-ups, reporting and decision support to the tools your business already runs.`,
      keywords: `ai add-on services ${name.toLowerCase()}, ai integration services ${name.toLowerCase()}, custom ai development ${name.toLowerCase()}`,
    }),
  },
  {
    slug: "industry-specific",
    title: "Industry Specific AI Use Cases",
    seo: ({ name, inName }) => ({
      title: `Industry-Specific AI Solutions in ${inName} | Euro Digi`,
      description: `Industry-specific AI solutions in ${inName} for real estate, healthcare, consultancy, retail, logistics and more, tailored to how your business works.`,
      keywords: `industry specific ai ${name.toLowerCase()}, ai solutions for real estate ${name.toLowerCase()}, ai solutions for healthcare ${name.toLowerCase()}, ai automation for business ${name.toLowerCase()}`,
    }),
  },
];

export const regionalTools: RegionalPage[] = [
  {
    slug: "website-builder",
    title: "AI Website Builder",
    seo: ({ name, inName }) => ({
      title: `AI Website Builder in ${inName} | Euro Digi`,
      description: `Build conversion-focused websites and sales funnels in ${inName} with Euro Digi's AI Website Builder.`,
      keywords: `ai website builder ${name.toLowerCase()}, website builder in ${name.toLowerCase()}, ai web design ${name.toLowerCase()}`,
    }),
  },
  {
    slug: "edcrm",
    title: "ED-CRM",
    seo: ({ name, inName }) => ({
      title: `ED-CRM in ${inName} | Sales & Marketing CRM - Euro Digi`,
      description: `Manage leads, pipelines, customer communication and marketing automation in ${inName} with Euro Digi's ED-CRM platform.`,
      keywords: `ed-crm ${name.toLowerCase()}, ai crm in ${name.toLowerCase()}, sales automation crm ${name.toLowerCase()}`,
    }),
  },
  {
    slug: "emotionai",
    title: "Emotion AI",
    seo: ({ name, inName }) => ({
      title: `Emotion AI in ${inName} | Customer Sentiment Intelligence - Euro Digi`,
      description: `Use Emotion AI in ${inName} from Euro Digi to understand customer tone and sentiment for more responsive engagement.`,
      keywords: `emotion ai ${name.toLowerCase()}, customer sentiment ai ${name.toLowerCase()}, ai voice assistant ${name.toLowerCase()}`,
    }),
  },
];

export const regionalSolutions: RegionalPage[] = [
  {
    slug: "digital-marketing-and-promotions",
    title: "Digital Marketing and Promotions",
    seo: ({ name, inName }) => ({
      title: `Digital Marketing and Promotions in ${inName} | Euro Digi`,
      description: `Bring campaigns, websites, CRM, and WhatsApp follow-up into one practical customer-acquisition system in ${inName} with Euro Digi.`,
      keywords: `digital marketing ${name.toLowerCase()}, digital marketing and promotions ${name.toLowerCase()}, ai marketing agency ${name.toLowerCase()}`,
    }),
  },
  {
    slug: "ai-customer-engagement",
    title: "AI Customer Engagement",
    seo: ({ name, inName }) => ({
      title: `AI Customer Engagement in ${inName} | Euro Digi`,
      description: `Give customers faster, more consistent help across phone, chat, and messaging channels in ${inName} with Euro Digi.`,
      keywords: `ai customer engagement ${name.toLowerCase()}, ai support automation ${name.toLowerCase()}, customer engagement solutions ${name.toLowerCase()}`,
    }),
  },
  {
    slug: "ai-business-automation",
    title: "AI Business Automation",
    seo: ({ name, inName }) => ({
      title: `AI Business Automation Solutions in ${inName} | Euro Digi`,
      description: `Reduce repetitive work and connect the processes your team relies on every day in ${inName} with Euro Digi.`,
      keywords: `ai business automation solutions ${name.toLowerCase()}, workflow automation ${name.toLowerCase()}, business automation ${name.toLowerCase()}`,
    }),
  },
];

/** Every page that names its region, by address without the region. */
export const regionalPages: Record<string, RegionalPage> = Object.fromEntries([
  ...regionalServices.map((page) => [`/services/${page.slug}`, page]),
  ...regionalTools.map((page) => [`/products/${page.slug}`, page]),
  ...regionalSolutions.map((page) => [`/solutions/${page.slug}`, page]),
]);
