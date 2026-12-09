export interface IndustryProblem {
  title: string;
}

export interface IndustryDetailedSolution {
  number: string;
  title: string;
  subtitle: string;
  summary: string;
  whatItDoes: string[];
  youGet: string[];
  steps: string[];
}

export interface IndustrySampleCall {
  subtitle: string;
  messages: { sender: "ai" | "user"; text: string }[];
  outcome: string;
}

export interface IndustryComparisonRow {
  today: string;
  withEuroDigital: string;
}

export interface IndustryAddon {
  title: string;
  description: string;
}

export interface IndustryFaq {
  question: string;
  answer: string;
}

export interface IndustryItem {
  slug: string;
  title: string;
  badge: string;
  image: string;
  cardDescription: string;
  homeDescription: string;
  heroTitle: string;
  heroDescription: string;
  heroHighlights: [string, string, string];
  sampleCall: IndustrySampleCall;
  problemHeading: string;
  problems: [string, string, string];
  solutions: [
    IndustryDetailedSolution,
    IndustryDetailedSolution,
    IndustryDetailedSolution,
  ];
  beforeAfter: [
    IndustryComparisonRow,
    IndustryComparisonRow,
    IndustryComparisonRow,
  ];
  addons: [IndustryAddon, IndustryAddon, IndustryAddon, IndustryAddon];
  faqs: [IndustryFaq, IndustryFaq, IndustryFaq];
  ctaHeading: string;
  ctaDescription: string;
  seo: {
    title: string;
    description: string;
    keywords: string;
  };
}

export const standardBuildItems = [
  "Script and conversation design",
  "Voice and language selection",
  "CRM, calendar and WhatsApp integration",
  "Dashboard with recordings and transcripts",
  "Weekly review and tuning",
  "Dedicated support contact",
];

export const integrationTools = [
  "Your CRM",
  "Calendar",
  "WhatsApp",
  "Email",
  "Telephony",
  "Website",
];

export const gettingStartedSteps = [
  {
    step: "STEP 1",
    title: "Discover",
    description: "We map your enquiries, scripts and systems.",
  },
  {
    step: "STEP 2",
    title: "Build and train",
    description: "We write the conversation and train the agent on your business.",
  },
  {
    step: "STEP 3",
    title: "Connect",
    description: "We link your CRM, calendar, WhatsApp and phone line.",
  },
  {
    step: "STEP 4",
    title: "Launch and improve",
    description: "We go live, review calls every week and tune the script.",
  },
];

export function industryPath(slug: string) {
  return `/services/industry-specific/${slug}`;
}

export const industries: IndustryItem[] = [
  {
    slug: "real-estate",
    title: "Real Estate",
    badge: "AI for real estate",
    image:
      "https://2c3wn7zfav.ucarecd.net/11ba89c6-4554-4254-a8e6-6193565067df/photo1505693416388ac5ce068fe85.avif",
    cardDescription: "To know about real estate click on learn more.",
    homeDescription: "Explore AI solutions designed for real estate teams.",
    heroTitle: "Every property lead called back in under a minute",
    heroDescription:
      "AI voice and chat agents that call, qualify, and book site visits around the clock, so your sales team only talks to serious buyers.",
    heroHighlights: ["Answers 24/7", "Human handoff", "Synced to your CRM"],
    sampleCall: {
      subtitle: "Outbound call to a new enquiry",
      messages: [
        {
          sender: "ai",
          text: "Hi Priya, you enquired about a 3BHK on our website. Is now a good time?",
        },
        { sender: "user", text: "Yes. Is it still available?" },
        {
          sender: "ai",
          text: "It is. Two units are left on the higher floors. Shall I book a site visit this Saturday?",
        },
      ],
      outcome: "Site visit booked · Sat 11:00 am",
    },
    problemHeading: "Most property leads go cold before anyone calls",
    problems: [
      "Portal and ad leads arrive at all hours, and your team calls back the next day.",
      "Agents spend the day dialling people who were only browsing.",
      "Follow-ups stop after the second attempt, and serious buyers slip away.",
    ],
    solutions: [
      {
        number: "01",
        title: "Outbound calling agent with follow-up",
        subtitle: "Every enquiry called within a minute",
        summary:
          "A voice agent that calls each new lead, has a natural two-way conversation about the property, and books the site visit on your team's calendar.",
        whatItDoes: [
          "Calls new leads from portals, ads and your website within 60 seconds",
          "Asks budget, location, configuration and purchase timeline",
          "Answers questions on price, possession date, amenities and loan options",
          "Books, reschedules and reminds for site visits",
          "Retries unanswered calls and follows up on WhatsApp, SMS and email",
          "Transfers hot buyers live to your sales manager",
        ],
        youGet: [
          "Custom script per project",
          "Call recordings and transcripts",
          "Lead score in your CRM",
        ],
        steps: ["Lead comes in", "AI calls in 60 sec", "Buyer qualified", "Site visit booked"],
      },
      {
        number: "02",
        title: "Lead generation package",
        subtitle: "A steady flow of buyers, not just phone numbers",
        summary:
          "We run the campaigns and pages that bring enquiries in, and pass each one straight to the AI agent for qualification.",
        whatItDoes: [
          "Meta and Google ad campaigns for each project",
          "Landing page with project details and an enquiry form",
          "Instant handoff of every lead to the calling agent",
          "Duplicate and junk leads filtered out",
          "Weekly report on spend, leads, qualified leads and visits booked",
        ],
        youGet: [
          "Campaign setup and management",
          "Project landing page",
          "Weekly performance report",
        ],
        steps: ["Ad runs", "Buyer enquires", "AI qualifies", "Qualified lead to sales"],
      },
      {
        number: "03",
        title: "Omnichannel assistant",
        subtitle: "One assistant on every channel buyers use",
        summary:
          "A chat assistant on Instagram, Facebook, WhatsApp and your website, plus a voice assistant on your website, all with one shared memory of each buyer.",
        whatItDoes: [
          "Replies instantly by chat on every channel",
          "Shares brochures, floor plans, price sheets and location pins",
          "Captures name, number, budget and preference in the chat",
          "Lets website visitors switch from chat to voice in one tap",
          "Keeps one conversation history across all channels",
        ],
        youGet: [
          "Website chat and voice widget",
          "WhatsApp and social setup",
          "Unified inbox",
        ],
        steps: ["Buyer messages", "Assistant answers", "Details captured", "Site visit booked"],
      },
    ],
    beforeAfter: [
      {
        today: "Leads called back in hours or the next day",
        withEuroDigital: "Every lead called within a minute",
      },
      {
        today: "Agents dial every lead by hand",
        withEuroDigital: "Agents speak only to qualified buyers",
      },
      {
        today: "Follow-up depends on who remembers",
        withEuroDigital: "Every lead followed up until they answer or opt out",
      },
    ],
    addons: [
      {
        title: "Site-visit reminders",
        description: "Confirms, reminds and reschedules to cut no-shows.",
      },
      {
        title: "Old-lead reactivation",
        description: "Calls past enquiries when a new project launches.",
      },
      {
        title: "Post-visit feedback",
        description: "Asks what the buyer thought and logs objections.",
      },
      {
        title: "Rent and maintenance reminders",
        description: "Payment and service reminders for property management portfolios.",
      },
    ],
    faqs: [
      {
        question: "Will buyers know they're talking to an AI?",
        answer:
          "By default the agent introduces itself as your company's AI assistant at the start of the conversation. Anyone can ask for a person at any time.",
      },
      {
        question: "Does it work with our CRM?",
        answer:
          "Yes. We connect to your CRM, calendar and phone system through integrations, APIs or webhooks. If you don't have a CRM, we can set you up on ED-CRM.",
      },
      {
        question: "Which languages does it speak?",
        answer:
          "We set the language, accent and voice for each project. English and Hindi are common, and we confirm other languages, such as Arabic, during discovery.",
      },
    ],
    ctaHeading: "Stop losing buyers to slow callbacks",
    ctaDescription: "Book a demo and hear the agent handle a live property enquiry.",
    seo: {
      title: "AI for Real Estate | Property Lead Calling & Automation - Euro Digi",
      description:
        "AI voice and chat agents for real estate that call property leads in under a minute, qualify buyers, and book site visits 24/7.",
      keywords:
        "ai for real estate, real estate ai calling agent, property lead qualification ai, real estate chatbot uae",
    },
  },
  {
    slug: "healthcare",
    title: "Healthcare",
    badge: "AI for healthcare",
    image:
      "https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=1200&q=80",
    cardDescription: "To know more about AI in Healthcare, click on learn more.",
    homeDescription: "Explore how AI can support healthcare teams and patient journeys.",
    heroTitle: "Every patient call answered, every appointment confirmed",
    heroDescription:
      "AI voice and chat agents that answer enquiries, book appointments, and send reminders around the clock, so your front desk can focus on the patients in front of them.",
    heroHighlights: ["Answers 24/7", "Hands over to staff", "Synced to your calendar"],
    sampleCall: {
      subtitle: "Callback to a website enquiry",
      messages: [
        {
          sender: "ai",
          text: "Hello Sara, this is the clinic's AI assistant. You asked about a physiotherapy appointment. Is now a good time?",
        },
        { sender: "user", text: "Yes. Do you have anything this week?" },
        {
          sender: "ai",
          text: "Thursday at 5:30 pm is free. Shall I book it for you?",
        },
      ],
      outcome: "Appointment booked · Thu 5:30 pm",
    },
    problemHeading: "Missed calls are missed patients",
    problems: [
      "Patients call before work, at lunch and after hours, when the front desk is busiest or closed.",
      "Reception staff spend hours on reminder calls and rescheduling.",
      "No-shows leave gaps in the schedule that nobody fills in time.",
    ],
    solutions: [
      {
        number: "01",
        title: "Appointment calling agent with reminders",
        subtitle: "Every enquiry answered and booked on the first call",
        summary:
          "A voice agent that calls back each new enquiry, answers common questions about your services, and books the appointment in your calendar.",
        whatItDoes: [
          "Calls back website, ad and missed-call enquiries within 60 seconds",
          "Asks the reason for the visit, preferred doctor, branch and time",
          "Answers questions on services, timings, fees and location",
          "Books, reschedules and cancels appointments",
          "Sends reminders and follows up on WhatsApp, SMS and email",
          "Transfers urgent or clinical questions to your staff",
        ],
        youGet: [
          "Custom script per department",
          "Call recordings and transcripts",
          "Booking notes in your system",
        ],
        steps: ["Patient enquires", "AI calls in 60 sec", "Need understood", "Appointment booked"],
      },
      {
        number: "02",
        title: "Patient enquiry package",
        subtitle: "A steady flow of new patients, not just clicks",
        summary:
          "We run the campaigns and pages that bring enquiries in for your priority services, and pass each one straight to the AI agent to book.",
        whatItDoes: [
          "Meta and Google ad campaigns for each service or department",
          "Landing page with service details and an enquiry form",
          "Instant handoff of every enquiry to the calling agent",
          "Duplicate and junk enquiries filtered out",
          "Weekly report on spend, enquiries and appointments booked",
        ],
        youGet: [
          "Campaign setup and management",
          "Service landing page",
          "Weekly performance report",
        ],
        steps: ["Ad runs", "Patient enquires", "AI calls back", "Appointment booked"],
      },
      {
        number: "03",
        title: "Omnichannel assistant",
        subtitle: "One assistant on every channel patients use",
        summary:
          "A chat assistant on Instagram, Facebook, WhatsApp and your website, plus a voice assistant on your website, all with one shared record of each conversation.",
        whatItDoes: [
          "Replies instantly by chat on every channel",
          "Shares doctor profiles, timings, packages and location pins",
          "Captures name, number, concern and preferred time",
          "Lets website visitors switch from chat to voice in one tap",
          "Keeps one conversation history across all channels",
        ],
        youGet: [
          "Website chat and voice widget",
          "WhatsApp and social setup",
          "Unified inbox",
        ],
        steps: ["Patient messages", "Assistant answers", "Details captured", "Appointment booked"],
      },
    ],
    beforeAfter: [
      {
        today: "Calls missed at busy hours and after closing",
        withEuroDigital: "Every call and enquiry answered at any hour",
      },
      {
        today: "Front desk makes reminder calls by hand",
        withEuroDigital: "Reminders and rescheduling handled automatically",
      },
      {
        today: "No-shows found out when the patient doesn't arrive",
        withEuroDigital: "Patients confirm or reschedule before the day",
      },
    ],
    addons: [
      {
        title: "Appointment reminders",
        description: "Confirms, reminds and reschedules to cut no-shows.",
      },
      {
        title: "Recall and check-up calls",
        description: "Calls past patients when a follow-up or annual check is due.",
      },
      {
        title: "Post-visit feedback",
        description: "Asks about the visit and flags complaints to your team.",
      },
      {
        title: "Health package invitations",
        description: "Tells your patient list about new packages and health camps.",
      },
    ],
    faqs: [
      {
        question: "Will patients know they're talking to an AI?",
        answer:
          "By default the agent introduces itself as your company's AI assistant at the start of the conversation. Anyone can ask for a person at any time.",
      },
      {
        question: "Does the agent give medical advice?",
        answer:
          "No. It handles bookings, timings, fees and general information from your approved script. Clinical questions and emergencies go straight to your staff.",
      },
      {
        question: "Does it work with our booking system?",
        answer:
          "Yes. We connect to your appointment system, calendar and CRM through integrations, APIs or webhooks, and confirm the method during discovery.",
      },
    ],
    ctaHeading: "Stop losing patients to missed calls",
    ctaDescription: "Book a demo and hear the agent handle a live appointment enquiry.",
    seo: {
      title: "AI for Healthcare | Clinic Receptionist & Appointment Automation - Euro Digi",
      description:
        "AI voice and chat agents for clinics and healthcare teams to answer patient enquiries, book appointments, and send reminders 24/7.",
      keywords:
        "ai for healthcare, ai medical receptionist, clinic appointment booking bot, healthcare automation uae",
    },
  },
  {
    slug: "consultancy",
    title: "Consultancy",
    badge: "AI for consultancies",
    image:
      "https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=1200&q=80",
    cardDescription: "To know more about AI in Consultancy, click on learn more.",
    homeDescription: "Explore AI solutions built for consultancy firms.",
    heroTitle: "Every enquiry turned into a booked consultation",
    heroDescription:
      "AI voice and chat agents that respond to enquiries, qualify the client's need, and book discovery calls around the clock, so your consultants spend their time on billable work.",
    heroHighlights: ["Answers 24/7", "Human handoff", "Synced to your CRM"],
    sampleCall: {
      subtitle: "Outbound call to a new enquiry",
      messages: [
        {
          sender: "ai",
          text: "Hi Rahul, you asked for a call after downloading our growth guide. Is now a good time?",
        },
        { sender: "user", text: "Yes. We need help with our sales process." },
        {
          sender: "ai",
          text: "Understood. A consultant is free on Tuesday at 3 pm. Shall I book a discovery call?",
        },
      ],
      outcome: "Discovery call booked · Tue 3:00 pm",
    },
    problemHeading: "Good prospects lose interest while they wait for a reply",
    problems: [
      "Enquiries arrive while your consultants are with clients, and replies wait until the evening.",
      "Senior people spend hours on first calls with prospects who are not a fit.",
      "Proposals go out, and nobody follows up after the first reminder.",
    ],
    solutions: [
      {
        number: "01",
        title: "Outbound calling agent with follow-up",
        subtitle: "Every enquiry called within a minute",
        summary:
          "A voice agent that calls each new enquiry, has a natural two-way conversation about the client's situation, and books the discovery call in your consultant's calendar.",
        whatItDoes: [
          "Calls new enquiries from your website, ads and webinars within 60 seconds",
          "Asks company size, challenge, budget and timeline",
          "Answers questions on services, approach and engagement models",
          "Books, reschedules and reminds for discovery calls",
          "Retries unanswered calls and follows up on WhatsApp, SMS and email",
          "Transfers ready clients live to a consultant",
        ],
        youGet: [
          "Custom script per service",
          "Call recordings and transcripts",
          "Lead score in your CRM",
        ],
        steps: ["Enquiry comes in", "AI calls in 60 sec", "Client qualified", "Discovery call booked"],
      },
      {
        number: "02",
        title: "Lead generation package",
        subtitle: "A steady flow of qualified clients, not just form fills",
        summary:
          "We run the campaigns and pages that bring enquiries in, and pass each one straight to the AI agent for qualification.",
        whatItDoes: [
          "Meta and Google ad campaigns for each service",
          "Landing page with your offer, proof and an enquiry form",
          "Instant handoff of every lead to the calling agent",
          "Duplicate and junk leads filtered out",
          "Weekly report on spend, leads, qualified leads and calls booked",
        ],
        youGet: [
          "Campaign setup and management",
          "Service landing page",
          "Weekly performance report",
        ],
        steps: ["Ad runs", "Client enquires", "AI qualifies", "Qualified lead to consultant"],
      },
      {
        number: "03",
        title: "Omnichannel assistant",
        subtitle: "One assistant on every channel clients use",
        summary:
          "A chat assistant on Instagram, Facebook, WhatsApp and your website, plus a voice assistant on your website, all with one shared memory of each client.",
        whatItDoes: [
          "Replies instantly by chat on every channel",
          "Shares service outlines, case studies and brochures",
          "Captures name, company, need and budget in the chat",
          "Lets website visitors switch from chat to voice in one tap",
          "Keeps one conversation history across all channels",
        ],
        youGet: [
          "Website chat and voice widget",
          "WhatsApp and social setup",
          "Unified inbox",
        ],
        steps: ["Client messages", "Assistant answers", "Details captured", "Discovery call booked"],
      },
    ],
    beforeAfter: [
      {
        today: "Enquiries answered hours later, between client meetings",
        withEuroDigital: "Every enquiry called within a minute",
      },
      {
        today: "Consultants take first calls with poor-fit prospects",
        withEuroDigital: "Consultants speak only to qualified clients",
      },
      {
        today: "Proposal follow-up depends on who remembers",
        withEuroDigital: "Every proposal followed up until the client decides",
      },
    ],
    addons: [
      {
        title: "Meeting reminders",
        description: "Confirms, reminds and reschedules to cut no-shows.",
      },
      {
        title: "Proposal follow-up",
        description: "Calls after a proposal is sent and logs questions and objections.",
      },
      {
        title: "Old-lead reactivation",
        description: "Calls past enquiries when you launch a new service or workshop.",
      },
      {
        title: "Client check-ins and renewals",
        description: "Scheduled calls for feedback, renewals and referrals.",
      },
    ],
    faqs: [
      {
        question: "Will clients know they're talking to an AI?",
        answer:
          "By default the agent introduces itself as your company's AI assistant at the start of the conversation. Anyone can ask for a person at any time.",
      },
      {
        question: "Does it work with our CRM?",
        answer:
          "Yes. We connect to your CRM, calendar and phone system through integrations, APIs or webhooks. If you don't have a CRM, we can set you up on ED-CRM.",
      },
      {
        question: "Which languages does it speak?",
        answer:
          "We set the language, accent and voice for each project. English and Hindi are common, and we confirm other languages, such as Arabic, during discovery.",
      },
    ],
    ctaHeading: "Stop losing clients to slow replies",
    ctaDescription: "Book a demo and hear the agent qualify a live enquiry.",
    seo: {
      title: "AI for Consultancies | Client Intake & Discovery Call Automation - Euro Digi",
      description:
        "AI voice and chat agents for consultancy firms to qualify enquiries in under a minute, book discovery calls, and automate follow-up.",
      keywords:
        "ai for consultancy firms, consulting lead qualification ai, discovery call booking bot, consultancy automation",
    },
  },
  {
    slug: "saas-company",
    title: "SaaS Company",
    badge: "AI for SaaS companies",
    image:
      "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1200&q=80",
    cardDescription: "To know more about AI in SaaS Company, click on learn more.",
    homeDescription: "Explore AI that helps SaaS teams acquire, support, and retain customers.",
    heroTitle: "Every sign-up and demo request contacted in under a minute",
    heroDescription:
      "AI voice and chat agents that qualify sign-ups, book demos, and follow up on trials around the clock, so your sales team only talks to accounts that fit.",
    heroHighlights: ["Answers 24/7", "Human handoff", "Synced to your CRM"],
    sampleCall: {
      subtitle: "Outbound call to a new trial user",
      messages: [
        {
          sender: "ai",
          text: "Hi Arjun, you started a trial this morning. Do you have two minutes?",
        },
        { sender: "user", text: "Sure. We're comparing a few tools." },
        {
          sender: "ai",
          text: "That makes sense. How many people would use it? I can book a demo with a product specialist tomorrow.",
        },
      ],
      outcome: "Demo booked · Wed 2:00 pm",
    },
    problemHeading: "Trials and demo requests go quiet before sales gets to them",
    problems: [
      "Sign-ups arrive from every time zone, and your team replies during office hours only.",
      "Sales reps spend demos on accounts that were never going to buy.",
      "Trial users drop off in the first week, and nobody calls to help.",
    ],
    solutions: [
      {
        number: "01",
        title: "Outbound calling agent with follow-up",
        subtitle: "Every sign-up called within a minute",
        summary:
          "A voice agent that calls each new sign-up or demo request, has a natural two-way conversation about their use case, and books the demo in your team's calendar.",
        whatItDoes: [
          "Calls new sign-ups, demo requests and trial users within 60 seconds",
          "Asks team size, use case, current tool and timeline",
          "Answers questions on features, plans, integrations and security",
          "Books, reschedules and reminds for demos",
          "Retries unanswered calls and follows up on WhatsApp, SMS and email",
          "Transfers high-fit accounts live to your sales team",
        ],
        youGet: [
          "Custom script per segment",
          "Call recordings and transcripts",
          "Lead score in your CRM",
        ],
        steps: ["Sign-up comes in", "AI calls in 60 sec", "Account qualified", "Demo booked"],
      },
      {
        number: "02",
        title: "Lead generation package",
        subtitle: "A steady flow of qualified accounts, not just sign-ups",
        summary:
          "We run the campaigns and pages that bring sign-ups in, and pass each one straight to the AI agent for qualification.",
        whatItDoes: [
          "Meta and Google ad campaigns for each product or segment",
          "Landing page with product details and a demo form",
          "Instant handoff of every lead to the calling agent",
          "Duplicate and junk sign-ups filtered out",
          "Weekly report on spend, sign-ups, qualified accounts and demos booked",
        ],
        youGet: [
          "Campaign setup and management",
          "Product landing page",
          "Weekly performance report",
        ],
        steps: ["Ad runs", "User signs up", "AI qualifies", "Qualified account to sales"],
      },
      {
        number: "03",
        title: "Omnichannel assistant",
        subtitle: "One assistant on every channel your users use",
        summary:
          "A chat assistant on Instagram, Facebook, WhatsApp and your website, plus a voice assistant on your website, all with one shared memory of each account.",
        whatItDoes: [
          "Replies instantly by chat on every channel",
          "Shares pricing, feature guides and help articles",
          "Captures name, company, team size and use case in the chat",
          "Lets website visitors switch from chat to voice in one tap",
          "Keeps one conversation history across all channels",
        ],
        youGet: [
          "Website chat and voice widget",
          "WhatsApp and social setup",
          "Unified inbox",
        ],
        steps: ["User messages", "Assistant answers", "Details captured", "Demo booked"],
      },
    ],
    beforeAfter: [
      {
        today: "Demo requests answered the next working day",
        withEuroDigital: "Every sign-up called within a minute",
      },
      {
        today: "Reps demo to every sign-up, fit or not",
        withEuroDigital: "Reps demo only to qualified accounts",
      },
      {
        today: "Trial follow-up depends on who remembers",
        withEuroDigital: "Every trial followed up until the user decides",
      },
    ],
    addons: [
      {
        title: "Demo reminders",
        description: "Confirms, reminds and reschedules to cut no-shows.",
      },
      {
        title: "Trial onboarding calls",
        description: "Checks in during the trial and helps users get set up.",
      },
      {
        title: "Renewal and upgrade reminders",
        description: "Calls before renewal dates and flags upgrade interest.",
      },
      {
        title: "Cancellation feedback",
        description: "Asks cancelling users why and logs the reasons.",
      },
    ],
    faqs: [
      {
        question: "Will users know they're talking to an AI?",
        answer:
          "By default the agent introduces itself as your company's AI assistant at the start of the conversation. Anyone can ask for a person at any time.",
      },
      {
        question: "Does it work with our CRM?",
        answer:
          "Yes. We connect to your CRM, calendar and phone system through integrations, APIs or webhooks. If you don't have a CRM, we can set you up on ED-CRM.",
      },
      {
        question: "Which languages does it speak?",
        answer:
          "We set the language, accent and voice for each project. English and Hindi are common, and we confirm other languages, such as Arabic, during discovery.",
      },
    ],
    ctaHeading: "Stop losing sign-ups to slow follow-up",
    ctaDescription: "Book a demo and hear the agent qualify a live sign-up.",
    seo: {
      title: "AI for SaaS Companies | Demo Booking & Trial Follow-Up - Euro Digi",
      description:
        "AI voice and chat agents for SaaS companies that contact sign-ups in under a minute, qualify accounts, and book product demos 24/7.",
      keywords:
        "ai for saas companies, saas demo booking ai, trial onboarding calling agent, saas lead qualification",
    },
  },
  {
    slug: "insurance-company",
    title: "Insurance Company",
    badge: "AI for insurance",
    image:
      "https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=1200&q=80",
    cardDescription: "To know more about AI in Insurance Company, click on learn more.",
    homeDescription: "Explore AI for insurance sales, claims, and customer support.",
    heroTitle: "Every policy enquiry called back in under a minute",
    heroDescription:
      "AI voice and chat agents that call, qualify, and book advisor calls around the clock, and remind customers before their renewal date, so your advisors only talk to ready buyers.",
    heroHighlights: ["Answers 24/7", "Human handoff", "Synced to your CRM"],
    sampleCall: {
      subtitle: "Outbound call to a quote request",
      messages: [
        {
          sender: "ai",
          text: "Hi Meera, you asked for a health insurance quote. Is now a good time?",
        },
        { sender: "user", text: "Yes. It's for a family of four." },
        {
          sender: "ai",
          text: "Thank you. An advisor can take you through the plans today at 4 pm. Shall I book that call?",
        },
      ],
      outcome: "Advisor call booked · Today 4:00 pm",
    },
    problemHeading: "Quote requests go cold and renewals slip past",
    problems: [
      "Quote requests come in from comparison sites and ads at all hours, and your team calls back the next day.",
      "Advisors spend the day dialling people who only wanted a rough price.",
      "Renewal reminders are made by hand, so policies lapse without a call.",
    ],
    solutions: [
      {
        number: "01",
        title: "Outbound calling agent with follow-up",
        subtitle: "Every quote request called within a minute",
        summary:
          "A voice agent that calls each new enquiry, has a natural two-way conversation about the cover they need, and books a call with your advisor.",
        whatItDoes: [
          "Calls new enquiries from comparison sites, ads and your website within 60 seconds",
          "Asks type of cover, family or vehicle details, budget and renewal date",
          "Answers general questions on plans, documents and claims from your approved script",
          "Books, reschedules and reminds for advisor calls",
          "Retries unanswered calls and follows up on WhatsApp, SMS and email",
          "Transfers ready customers live to a licensed advisor",
        ],
        youGet: [
          "Approved script per product",
          "Call recordings and transcripts",
          "Lead score in your CRM",
        ],
        steps: ["Enquiry comes in", "AI calls in 60 sec", "Customer qualified", "Advisor call booked"],
      },
      {
        number: "02",
        title: "Lead generation package",
        subtitle: "A steady flow of customers, not just phone numbers",
        summary:
          "We run the campaigns and pages that bring enquiries in, and pass each one straight to the AI agent for qualification.",
        whatItDoes: [
          "Meta and Google ad campaigns for each product line",
          "Landing page with plan details and a quote form",
          "Instant handoff of every lead to the calling agent",
          "Duplicate and junk leads filtered out",
          "Weekly report on spend, leads, qualified leads and advisor calls booked",
        ],
        youGet: [
          "Campaign setup and management",
          "Product landing page",
          "Weekly performance report",
        ],
        steps: ["Ad runs", "Customer enquires", "AI qualifies", "Qualified lead to advisor"],
      },
      {
        number: "03",
        title: "Omnichannel assistant",
        subtitle: "One assistant on every channel customers use",
        summary:
          "A chat assistant on Instagram, Facebook, WhatsApp and your website, plus a voice assistant on your website, all with one shared memory of each customer.",
        whatItDoes: [
          "Replies instantly by chat on every channel",
          "Shares plan brochures, document checklists and claim steps",
          "Captures name, number, cover type and renewal date in the chat",
          "Lets website visitors switch from chat to voice in one tap",
          "Keeps one conversation history across all channels",
        ],
        youGet: [
          "Website chat and voice widget",
          "WhatsApp and social setup",
          "Unified inbox",
        ],
        steps: ["Customer messages", "Assistant answers", "Details captured", "Advisor call booked"],
      },
    ],
    beforeAfter: [
      {
        today: "Quote requests called back hours later or the next day",
        withEuroDigital: "Every enquiry called within a minute",
      },
      {
        today: "Advisors dial every lead by hand",
        withEuroDigital: "Advisors speak only to qualified customers",
      },
      {
        today: "Renewals chased only when someone remembers",
        withEuroDigital: "Every renewal reminded ahead of the due date",
      },
    ],
    addons: [
      {
        title: "Renewal reminders",
        description: "Calls before the due date and confirms or passes to an advisor.",
      },
      {
        title: "Lapsed-policy reactivation",
        description: "Calls customers whose policies have lapsed.",
      },
      {
        title: "Claim status updates",
        description: "Tells customers where their claim stands and what is pending.",
      },
      {
        title: "Document and payment reminders",
        description: "Follows up on missing documents and premiums due.",
      },
    ],
    faqs: [
      {
        question: "Will customers know they're talking to an AI?",
        answer:
          "By default the agent introduces itself as your company's AI assistant at the start of the conversation. Anyone can ask for a person at any time.",
      },
      {
        question: "Does the agent give insurance advice?",
        answer:
          "No. It works from your approved script for general product information and qualification. Recommendations and policy sales stay with your licensed advisors.",
      },
      {
        question: "Does it work with our CRM?",
        answer:
          "Yes. We connect to your CRM, calendar and phone system through integrations, APIs or webhooks. If you don't have a CRM, we can set you up on ED-CRM.",
      },
    ],
    ctaHeading: "Stop losing customers to slow callbacks",
    ctaDescription: "Book a demo and hear the agent handle a live quote request.",
    seo: {
      title: "AI for Insurance Companies | Policy Quote & Renewal Automation - Euro Digi",
      description:
        "AI voice and chat agents for insurance companies to qualify policy enquiries in under a minute, book advisor calls, and automate renewals.",
      keywords:
        "ai for insurance companies, insurance quote calling bot, policy renewal reminder ai, insurance automation",
    },
  },
  {
    slug: "banking-system",
    title: "Banking System",
    badge: "AI for banking and finance",
    image:
      "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=1200&q=80",
    cardDescription: "To know more about AI in Banking System, click on learn more.",
    homeDescription: "Explore AI for secure, responsive banking operations and service.",
    heroTitle: "Every loan and card enquiry called back in under a minute",
    heroDescription:
      "AI voice and chat agents that call, pre-qualify, and book relationship-manager calls around the clock, so your team only speaks to eligible applicants.",
    heroHighlights: ["Answers 24/7", "Human handoff", "Synced to your CRM"],
    sampleCall: {
      subtitle: "Outbound call to a new enquiry",
      messages: [
        {
          sender: "ai",
          text: "Hi Omar, you asked about a personal loan on our website. Is now a good time?",
        },
        { sender: "user", text: "Yes. What documents do I need?" },
        {
          sender: "ai",
          text: "I'll send the checklist on WhatsApp now. Shall I book a call with a relationship manager tomorrow at 11?",
        },
      ],
      outcome: "RM call booked · Thu 11:00 am",
    },
    problemHeading: "Applicants move to another lender before your team calls",
    problems: [
      "Loan and card enquiries come in at all hours, and your team calls back the next day.",
      "Relationship managers spend the day dialling applicants who don't meet basic criteria.",
      "Applications stall on missing documents because nobody follows up.",
    ],
    solutions: [
      {
        number: "01",
        title: "Outbound calling agent with follow-up",
        subtitle: "Every enquiry called within a minute",
        summary:
          "A voice agent that calls each new enquiry, has a natural two-way conversation about what the applicant needs, and books a call with your relationship manager.",
        whatItDoes: [
          "Calls new enquiries from your website, ads and partner channels within 60 seconds",
          "Asks product, amount, employment type and income range",
          "Answers general questions on products, documents and process from your approved script",
          "Books, reschedules and reminds for relationship-manager calls",
          "Retries unanswered calls and follows up on WhatsApp, SMS and email",
          "Transfers eligible applicants live to your team",
        ],
        youGet: [
          "Approved script per product",
          "Call recordings and transcripts",
          "Lead score in your CRM",
        ],
        steps: ["Enquiry comes in", "AI calls in 60 sec", "Applicant pre-qualified", "RM call booked"],
      },
      {
        number: "02",
        title: "Lead generation package",
        subtitle: "A steady flow of eligible applicants, not just phone numbers",
        summary:
          "We run the campaigns and pages that bring enquiries in, and pass each one straight to the AI agent for pre-qualification.",
        whatItDoes: [
          "Meta and Google ad campaigns for each product",
          "Landing page with product details and an enquiry form",
          "Instant handoff of every lead to the calling agent",
          "Duplicate and junk leads filtered out",
          "Weekly report on spend, leads, pre-qualified leads and calls booked",
        ],
        youGet: [
          "Campaign setup and management",
          "Product landing page",
          "Weekly performance report",
        ],
        steps: ["Ad runs", "Applicant enquires", "AI pre-qualifies", "Qualified lead to RM"],
      },
      {
        number: "03",
        title: "Omnichannel assistant",
        subtitle: "One assistant on every channel customers use",
        summary:
          "A chat assistant on Instagram, Facebook, WhatsApp and your website, plus a voice assistant on your website, all with one shared memory of each customer.",
        whatItDoes: [
          "Replies instantly by chat on every channel",
          "Shares product sheets, document checklists and branch locations",
          "Captures name, number, product and amount in the chat",
          "Lets website visitors switch from chat to voice in one tap",
          "Keeps one conversation history across all channels",
        ],
        youGet: [
          "Website chat and voice widget",
          "WhatsApp and social setup",
          "Unified inbox",
        ],
        steps: ["Customer messages", "Assistant answers", "Details captured", "RM call booked"],
      },
    ],
    beforeAfter: [
      {
        today: "Enquiries called back hours later or the next day",
        withEuroDigital: "Every enquiry called within a minute",
      },
      {
        today: "Relationship managers dial every lead by hand",
        withEuroDigital: "RMs speak only to pre-qualified applicants",
      },
      {
        today: "Document follow-up depends on who remembers",
        withEuroDigital: "Every application followed up until documents are complete",
      },
    ],
    addons: [
      {
        title: "Document collection reminders",
        description: "Follows up until the application file is complete.",
      },
      {
        title: "Payment reminders",
        description: "Calls before the due date and logs the customer's response.",
      },
      {
        title: "Dormant-customer reactivation",
        description: "Calls existing customers about new products and offers.",
      },
      {
        title: "Service feedback calls",
        description: "Asks about the branch or service experience and flags complaints.",
      },
    ],
    faqs: [
      {
        question: "Will customers know they're talking to an AI?",
        answer:
          "By default the agent introduces itself as your company's AI assistant at the start of the conversation. Anyone can ask for a person at any time.",
      },
      {
        question: "Does the agent ask for PINs, passwords or OTPs?",
        answer:
          "No. It never asks for PINs, passwords, OTPs or card numbers. It collects only the details you approve for pre-qualification, and your team handles anything sensitive.",
      },
      {
        question: "Does it work with our CRM?",
        answer:
          "Yes. We connect to your CRM, calendar and phone system through integrations, APIs or webhooks. If you don't have a CRM, we can set you up on ED-CRM.",
      },
    ],
    ctaHeading: "Stop losing applicants to slow callbacks",
    ctaDescription: "Book a demo and hear the agent handle a live loan enquiry.",
    seo: {
      title: "AI for Banking & Finance | Loan Pre-Qualification & Automation - Euro Digi",
      description:
        "AI voice and chat agents for banks and financial institutions to pre-qualify loan and card enquiries in under a minute and book RM calls.",
      keywords:
        "ai for banking and finance, loan pre-qualification ai agent, banking whatsapp chatbot, financial services ai",
    },
  },
  {
    slug: "solar-companies",
    title: "Solar Companies",
    badge: "AI for solar companies",
    image:
      "https://images.unsplash.com/photo-1509391366360-2e959784a276?auto=format&fit=crop&w=1200&q=80",
    cardDescription: "To know more about AI in Solar Companies, click on learn more.",
    homeDescription: "Explore AI that improves solar lead generation and conversion.",
    heroTitle: "Every solar enquiry called back in under a minute",
    heroDescription:
      "AI voice and chat agents that call, qualify, and book site surveys around the clock, so your sales team only visits serious customers with suitable properties.",
    heroHighlights: ["Answers 24/7", "Human handoff", "Synced to your CRM"],
    sampleCall: {
      subtitle: "Outbound call to a quote request",
      messages: [
        {
          sender: "ai",
          text: "Hi Vikram, you asked for a rooftop solar quote. Is now a good time?",
        },
        { sender: "user", text: "Yes. It's for my house." },
        {
          sender: "ai",
          text: "Great. What is your average monthly electricity bill? I can book a site survey this Friday.",
        },
      ],
      outcome: "Site survey booked · Fri 10:00 am",
    },
    problemHeading: "Solar enquiries go cold before anyone calls",
    problems: [
      "Enquiries from ads and your website arrive at all hours, and your team calls back the next day.",
      "Sales staff drive to surveys for properties that were never suitable.",
      "Quotes go out, and nobody follows up after the second attempt.",
    ],
    solutions: [
      {
        number: "01",
        title: "Outbound calling agent with follow-up",
        subtitle: "Every enquiry called within a minute",
        summary:
          "A voice agent that calls each new enquiry, has a natural two-way conversation about the property and its power use, and books the site survey in your team's calendar.",
        whatItDoes: [
          "Calls new leads from ads, your website and referrals within 60 seconds",
          "Asks property type, roof ownership, monthly bill and location",
          "Answers questions on system sizes, savings, financing and warranty from your approved script",
          "Books, reschedules and reminds for site surveys",
          "Retries unanswered calls and follows up on WhatsApp, SMS and email",
          "Transfers ready customers live to your sales manager",
        ],
        youGet: [
          "Custom script per customer type",
          "Call recordings and transcripts",
          "Lead score in your CRM",
        ],
        steps: ["Lead comes in", "AI calls in 60 sec", "Customer qualified", "Site survey booked"],
      },
      {
        number: "02",
        title: "Lead generation package",
        subtitle: "A steady flow of suitable customers, not just phone numbers",
        summary:
          "We run the campaigns and pages that bring enquiries in, and pass each one straight to the AI agent for qualification.",
        whatItDoes: [
          "Meta and Google ad campaigns for homes and businesses",
          "Landing page with a savings overview and an enquiry form",
          "Instant handoff of every lead to the calling agent",
          "Duplicate and junk leads filtered out",
          "Weekly report on spend, leads, qualified leads and surveys booked",
        ],
        youGet: [
          "Campaign setup and management",
          "Solar landing page",
          "Weekly performance report",
        ],
        steps: ["Ad runs", "Customer enquires", "AI qualifies", "Qualified lead to sales"],
      },
      {
        number: "03",
        title: "Omnichannel assistant",
        subtitle: "One assistant on every channel customers use",
        summary:
          "A chat assistant on Instagram, Facebook, WhatsApp and your website, plus a voice assistant on your website, all with one shared memory of each customer.",
        whatItDoes: [
          "Replies instantly by chat on every channel",
          "Shares brochures, system options and photos of past installations",
          "Captures name, number, location and monthly bill in the chat",
          "Lets website visitors switch from chat to voice in one tap",
          "Keeps one conversation history across all channels",
        ],
        youGet: [
          "Website chat and voice widget",
          "WhatsApp and social setup",
          "Unified inbox",
        ],
        steps: ["Customer messages", "Assistant answers", "Details captured", "Site survey booked"],
      },
    ],
    beforeAfter: [
      {
        today: "Leads called back hours later or the next day",
        withEuroDigital: "Every lead called within a minute",
      },
      {
        today: "Sales staff visit every enquiry, suitable or not",
        withEuroDigital: "Surveys booked only for qualified properties",
      },
      {
        today: "Quote follow-up depends on who remembers",
        withEuroDigital: "Every quote followed up until the customer decides",
      },
    ],
    addons: [
      {
        title: "Survey and installation reminders",
        description: "Confirms, reminds and reschedules to cut wasted visits.",
      },
      {
        title: "Quote follow-up",
        description: "Calls after a quote is sent and logs questions and objections.",
      },
      {
        title: "Old-lead reactivation",
        description: "Calls past enquiries when prices or incentives change.",
      },
      {
        title: "Maintenance reminders",
        description: "Reminds existing customers about cleaning and service visits.",
      },
    ],
    faqs: [
      {
        question: "Will customers know they're talking to an AI?",
        answer:
          "By default the agent introduces itself as your company's AI assistant at the start of the conversation. Anyone can ask for a person at any time.",
      },
      {
        question: "Does it work with our CRM?",
        answer:
          "Yes. We connect to your CRM, calendar and phone system through integrations, APIs or webhooks. If you don't have a CRM, we can set you up on ED-CRM.",
      },
      {
        question: "Which languages does it speak?",
        answer:
          "We set the language, accent and voice for each project. English and Hindi are common, and we confirm other languages, such as Arabic, during discovery.",
      },
    ],
    ctaHeading: "Stop losing solar customers to slow callbacks",
    ctaDescription: "Book a demo and hear the agent handle a live solar enquiry.",
    seo: {
      title: "AI for Solar Companies | Solar Lead Calling & Survey Booking - Euro Digi",
      description:
        "AI voice and chat agents for solar companies that qualify rooftop solar enquiries in under a minute and book site surveys 24/7.",
      keywords:
        "ai for solar companies, solar lead qualification bot, solar site survey booking ai, solar automation",
    },
  },
  {
    slug: "digital-marketing",
    title: "Digital Marketing",
    badge: "AI digital marketing",
    image: "/industries/digital-marketing.jpg",
    cardDescription: "To know more about AI in Digital Marketing, click on learn more.",
    homeDescription: "Explore AI that calls, qualifies, and books every ad lead around the clock.",
    heroTitle: "Campaigns that bring leads, AI that follows up on every one",
    heroDescription:
      "We run your campaigns and connect them to AI voice and chat agents that call, qualify, and book every lead around the clock, so no lead you paid for is left waiting.",
    heroHighlights: ["Campaigns managed for you", "AI follow-up 24/7", "Synced to your CRM"],
    sampleCall: {
      subtitle: "Outbound call to a new ad lead",
      messages: [
        {
          sender: "ai",
          text: "Hi Ahmed, you filled in our form on Instagram a minute ago. Is now a good time?",
        },
        { sender: "user", text: "Yes. I wanted to know the price." },
        {
          sender: "ai",
          text: "I'll send the price list on WhatsApp now. Shall I book a call with our team tomorrow at 10 am?",
        },
      ],
      outcome: "Sales call booked · Tue 10:00 am",
    },
    problemHeading: "You pay for leads, then they wait hours for a call",
    problems: [
      "Campaigns bring leads in at all hours, and your team calls them back the next day.",
      "Reports show clicks and impressions, not qualified leads or sales conversations.",
      "Comments and DMs on your ads sit unanswered while the buyer is still interested.",
    ],
    solutions: [
      {
        number: "01",
        title: "Lead generation campaigns",
        subtitle: "A steady flow of buyers, not just clicks",
        summary:
          "We plan, launch and manage the campaigns and pages that bring enquiries in, and pass each one straight to the AI agent for qualification.",
        whatItDoes: [
          "Meta and Google ad campaigns for each product or service",
          "Audience targeting and messages matched to each audience",
          "Landing page with your offer and an enquiry form",
          "Instant handoff of every lead to the calling agent",
          "Duplicate and junk leads filtered out",
          "Weekly report on spend, leads, qualified leads and calls booked",
        ],
        youGet: [
          "Campaign setup and management",
          "Campaign landing page",
          "Weekly performance report",
        ],
        steps: ["Ad runs", "Buyer enquires", "AI qualifies", "Qualified lead to sales"],
      },
      {
        number: "02",
        title: "Outbound calling agent with follow-up",
        subtitle: "Every lead called within a minute",
        summary:
          "A voice agent that calls each new lead, has a natural two-way conversation about what they need, and books a call or visit in your team's calendar.",
        whatItDoes: [
          "Calls new leads from ads, landing pages and your website within 60 seconds",
          "Asks need, budget, location and timeline",
          "Answers questions on your products, prices and offers from your approved script",
          "Books, reschedules and reminds for sales calls and visits",
          "Retries unanswered calls and follows up on WhatsApp, SMS and email",
          "Transfers hot leads live to your sales team",
        ],
        youGet: [
          "Custom script per campaign",
          "Call recordings and transcripts",
          "Lead score in your CRM",
        ],
        steps: ["Lead comes in", "AI calls in 60 sec", "Lead qualified", "Sales call booked"],
      },
      {
        number: "03",
        title: "Omnichannel assistant",
        subtitle: "One assistant on every channel your buyers use",
        summary:
          "A chat assistant on Instagram, Facebook, WhatsApp and your website, plus a voice assistant on your website, all with one shared memory of each buyer.",
        whatItDoes: [
          "Replies instantly by chat on every channel",
          "Shares brochures, price lists, offers and location pins",
          "Captures name, number, need and budget in the chat",
          "Lets website visitors switch from chat to voice in one tap",
          "Keeps one conversation history across all channels",
        ],
        youGet: [
          "Website chat and voice widget",
          "WhatsApp and social setup",
          "Unified inbox",
        ],
        steps: ["Buyer messages", "Assistant answers", "Details captured", "Sales call booked"],
      },
    ],
    beforeAfter: [
      {
        today: "Leads called back hours later or the next day",
        withEuroDigital: "Every lead called within a minute",
      },
      {
        today: "Reports show clicks and impressions",
        withEuroDigital: "Reports show qualified leads and calls booked",
      },
      {
        today: "Comments and DMs answered when someone has time",
        withEuroDigital: "Every message answered instantly",
      },
    ],
    addons: [
      {
        title: "AI-produced ads",
        description: "Professional-quality ads made without models, voice talent or a film crew.",
      },
      {
        title: "WhatsApp Business campaigns",
        description: "Storefront, enquiry and payment flows with automated follow-up.",
      },
      {
        title: "ED-CRM",
        description: "Leads from every channel in one pipeline, with sales visibility.",
      },
      {
        title: "AI Website Builder",
        description: "Conversion-ready, mobile-first websites and landing pages.",
      },
    ],
    faqs: [
      {
        question: "Will leads know they're talking to an AI?",
        answer:
          "By default the agent introduces itself as your company's AI assistant at the start of the conversation. Anyone can ask for a person at any time.",
      },
      {
        question: "Does it work with our CRM?",
        answer:
          "Yes. We connect to your CRM, calendar and phone system through integrations, APIs or webhooks. If you don't have a CRM, we can set you up on ED-CRM.",
      },
      {
        question: "Which languages does it speak?",
        answer:
          "We set the language, accent and voice for each project. English and Hindi are common, and we confirm other languages, such as Arabic, during discovery.",
      },
    ],
    ctaHeading: "Stop paying for leads nobody calls",
    ctaDescription: "Book a demo and hear the agent follow up on a live ad lead.",
    seo: {
      title: "AI for Digital Marketing | Campaign Lead Calling & Follow-Up - Euro Digi",
      description:
        "Connect Meta and Google ad campaigns to AI voice and chat agents that call, qualify, and book every lead in under a minute 24/7.",
      keywords:
        "ai for digital marketing, ad lead calling agent, automated lead follow-up ai, digital marketing automation",
    },
  },
  {
    slug: "ecommerce",
    title: "Ecommerce",
    badge: "AI for ecommerce",
    image: "/industries/ecommerce.jpg",
    cardDescription: "To know more about AI in Ecommerce, click on learn more.",
    homeDescription: "Explore AI that recovers abandoned carts and confirms COD orders.",
    heroTitle: "Every abandoned cart followed up, every order confirmed",
    heroDescription:
      "AI voice and chat agents that follow up on abandoned carts, confirm orders, and answer shoppers around the clock, so your team spends its time on fulfilment, not phone calls.",
    heroHighlights: ["Answers 24/7", "Human handoff", "Synced to your store"],
    sampleCall: {
      subtitle: "Outbound call about an abandoned cart",
      messages: [
        {
          sender: "ai",
          text: "Hi Huda, you left a coffee machine in your cart on our website. Can I help with anything?",
        },
        { sender: "user", text: "I wasn't sure about delivery to Al Ain." },
        {
          sender: "ai",
          text: "We deliver to Al Ain in two days. Shall I send the checkout link to your WhatsApp?",
        },
      ],
      outcome: "Checkout link sent on WhatsApp",
    },
    problemHeading: "Most shoppers leave before they pay",
    problems: [
      "Shoppers add to cart and leave, and a reminder email is the only follow-up they get.",
      "Cash-on-delivery orders are refused at the door because nobody confirmed them.",
      "Questions on delivery, sizes and returns sit unanswered in chat and DMs.",
    ],
    solutions: [
      {
        number: "01",
        title: "Cart and order calling agent",
        subtitle: "Every abandoned cart and new order followed up",
        summary:
          "A voice agent that calls shoppers who left without paying, answers their questions, and confirms cash-on-delivery orders before you ship.",
        whatItDoes: [
          "Calls shoppers who abandoned a cart and helps them complete the order",
          "Confirms cash-on-delivery orders and delivery addresses before dispatch",
          "Answers questions on delivery, payment, sizes and returns from your approved script",
          "Sends the checkout or payment link on WhatsApp and SMS",
          "Retries unanswered calls and follows up on WhatsApp, SMS and email",
          "Transfers complaints and high-value orders to your team",
        ],
        youGet: [
          "Custom script per store",
          "Call recordings and transcripts",
          "Outcome logged on each order",
        ],
        steps: ["Cart abandoned", "AI calls shopper", "Questions answered", "Order confirmed"],
      },
      {
        number: "02",
        title: "Sales campaign package",
        subtitle: "A steady flow of buyers, not just visitors",
        summary:
          "We run the campaigns and pages that bring shoppers in, and pass every enquiry and abandoned cart straight to the AI agent.",
        whatItDoes: [
          "Meta and Google ad campaigns for your products and offers",
          "Landing page for each offer or collection",
          "Instant handoff of enquiries and abandoned carts to the calling agent",
          "Duplicate and junk enquiries filtered out",
          "Weekly report on spend, orders and carts recovered",
        ],
        youGet: [
          "Campaign setup and management",
          "Offer landing page",
          "Weekly performance report",
        ],
        steps: ["Ad runs", "Shopper visits", "AI follows up", "Order placed"],
      },
      {
        number: "03",
        title: "Omnichannel assistant",
        subtitle: "One assistant on every channel shoppers use",
        summary:
          "A chat assistant on Instagram, Facebook, WhatsApp and your website, plus a voice assistant on your website, all with one shared memory of each shopper.",
        whatItDoes: [
          "Replies instantly by chat on every channel",
          "Shares product details, size guides, delivery times and return policy",
          "Captures name, number and the product the shopper wants",
          "Lets website visitors switch from chat to voice in one tap",
          "Keeps one conversation history across all channels",
        ],
        youGet: [
          "Website chat and voice widget",
          "WhatsApp and social setup",
          "Unified inbox",
        ],
        steps: ["Shopper messages", "Assistant answers", "Details captured", "Order placed"],
      },
    ],
    beforeAfter: [
      {
        today: "Abandoned carts get one reminder email",
        withEuroDigital: "Every abandoned cart called and followed up",
      },
      {
        today: "COD orders shipped without confirmation",
        withEuroDigital: "COD orders confirmed before dispatch",
      },
      {
        today: "Chat and DM questions answered hours later",
        withEuroDigital: "Shoppers answered instantly on every channel",
      },
    ],
    addons: [
      {
        title: "WhatsApp storefront",
        description: "Product catalogue, enquiry and payment flows inside WhatsApp.",
      },
      {
        title: "Delivery updates",
        description: "Tells shoppers when their order ships and when it will arrive.",
      },
      {
        title: "Review and feedback requests",
        description: "Asks for a rating after delivery and flags complaints.",
      },
      {
        title: "Win-back calls",
        description: "Calls past customers about new arrivals and offers.",
      },
    ],
    faqs: [
      {
        question: "Will shoppers know they're talking to an AI?",
        answer:
          "By default the agent introduces itself as your company's AI assistant at the start of the conversation. Anyone can ask for a person at any time.",
      },
      {
        question: "Does it work with our online store?",
        answer:
          "Yes. We connect to your store platform, CRM and WhatsApp through integrations, APIs or webhooks, and confirm the method during discovery.",
      },
      {
        question: "Which languages does it speak?",
        answer:
          "We set the language, accent and voice for each project. English and Hindi are common, and we confirm other languages, such as Arabic, during discovery.",
      },
    ],
    ctaHeading: "Stop losing orders to abandoned carts",
    ctaDescription: "Book a demo and hear the agent follow up on a live abandoned cart.",
    seo: {
      title: "AI for Ecommerce | Cart Recovery & COD Order Confirmation - Euro Digi",
      description:
        "AI voice and chat agents for ecommerce stores to recover abandoned carts, confirm COD orders before dispatch, and answer shoppers 24/7.",
      keywords:
        "ai for ecommerce, abandoned cart calling agent, cod order confirmation bot, ecommerce ai automation",
    },
  },
  {
    slug: "education",
    title: "Education",
    badge: "AI for education",
    image: "/industries/education.jpg",
    cardDescription: "To know more about AI in Education, click on learn more.",
    homeDescription: "Explore AI that calls back admission enquiries and books counselling sessions.",
    heroTitle: "Every admission enquiry called back in under a minute",
    heroDescription:
      "AI voice and chat agents that call, qualify, and book counselling sessions around the clock, so your admissions team only talks to serious applicants.",
    heroHighlights: ["Answers 24/7", "Human handoff", "Synced to your CRM"],
    sampleCall: {
      subtitle: "Outbound call to a new enquiry",
      messages: [
        {
          sender: "ai",
          text: "Hi Mariam, you asked about our data science diploma. Is now a good time?",
        },
        { sender: "user", text: "Yes. When does the next batch start?" },
        {
          sender: "ai",
          text: "The next intake is in January. Shall I book a counselling session for tomorrow at 5 pm?",
        },
      ],
      outcome: "Counselling booked · Tue 5:00 pm",
    },
    problemHeading: "Admission enquiries go cold before anyone calls",
    problems: [
      "Enquiries from ads, fairs and your website peak in admission season, and your team calls back days later.",
      "Counsellors spend the day dialling people who only wanted the fee structure.",
      "Applications stall on missing documents and fees because nobody follows up.",
    ],
    solutions: [
      {
        number: "01",
        title: "Outbound calling agent with follow-up",
        subtitle: "Every enquiry called within a minute",
        summary:
          "A voice agent that calls each new enquiry, has a natural two-way conversation about the course or school place they want, and books a counselling session or campus visit.",
        whatItDoes: [
          "Calls new enquiries from ads, your website and education fairs within 60 seconds",
          "Asks course or grade, intake, budget and location",
          "Answers questions on courses, fees, eligibility and schedules from your approved script",
          "Books, reschedules and reminds for counselling sessions and campus visits",
          "Retries unanswered calls and follows up on WhatsApp, SMS and email",
          "Transfers ready applicants live to a counsellor",
        ],
        youGet: [
          "Custom script per course",
          "Call recordings and transcripts",
          "Lead score in your CRM",
        ],
        steps: ["Enquiry comes in", "AI calls in 60 sec", "Applicant qualified", "Counselling booked"],
      },
      {
        number: "02",
        title: "Lead generation package",
        subtitle: "A steady flow of applicants, not just phone numbers",
        summary:
          "We run the campaigns and pages that bring enquiries in, and pass each one straight to the AI agent for qualification.",
        whatItDoes: [
          "Meta and Google ad campaigns for each course or intake",
          "Landing page with course details and an enquiry form",
          "Instant handoff of every lead to the calling agent",
          "Duplicate and junk leads filtered out",
          "Weekly report on spend, leads, qualified leads and sessions booked",
        ],
        youGet: [
          "Campaign setup and management",
          "Course landing page",
          "Weekly performance report",
        ],
        steps: ["Ad runs", "Applicant enquires", "AI qualifies", "Qualified lead to counsellor"],
      },
      {
        number: "03",
        title: "Omnichannel assistant",
        subtitle: "One assistant on every channel students and parents use",
        summary:
          "A chat assistant on Instagram, Facebook, WhatsApp and your website, plus a voice assistant on your website, all with one shared memory of each applicant.",
        whatItDoes: [
          "Replies instantly by chat on every channel",
          "Shares brochures, fee structures, course outlines and campus location",
          "Captures name, number, course and intake in the chat",
          "Lets website visitors switch from chat to voice in one tap",
          "Keeps one conversation history across all channels",
        ],
        youGet: [
          "Website chat and voice widget",
          "WhatsApp and social setup",
          "Unified inbox",
        ],
        steps: ["Applicant messages", "Assistant answers", "Details captured", "Counselling booked"],
      },
    ],
    beforeAfter: [
      {
        today: "Enquiries called back days later in admission season",
        withEuroDigital: "Every enquiry called within a minute",
      },
      {
        today: "Counsellors dial every enquiry by hand",
        withEuroDigital: "Counsellors speak only to qualified applicants",
      },
      {
        today: "Application follow-up depends on who remembers",
        withEuroDigital: "Every application followed up until it is complete",
      },
    ],
    addons: [
      {
        title: "Session and visit reminders",
        description: "Confirms, reminds and reschedules to cut no-shows.",
      },
      {
        title: "Application and document reminders",
        description: "Follows up until the application file is complete.",
      },
      {
        title: "Fee reminders",
        description: "Calls before the due date and logs the response.",
      },
      {
        title: "Old-lead reactivation",
        description: "Calls past enquiries when a new intake or course opens.",
      },
    ],
    faqs: [
      {
        question: "Will applicants know they're talking to an AI?",
        answer:
          "By default the agent introduces itself as your company's AI assistant at the start of the conversation. Anyone can ask for a person at any time.",
      },
      {
        question: "Does it work with our CRM?",
        answer:
          "Yes. We connect to your CRM, calendar and phone system through integrations, APIs or webhooks. If you don't have a CRM, we can set you up on ED-CRM.",
      },
      {
        question: "Which languages does it speak?",
        answer:
          "We set the language, accent and voice for each project. English and Hindi are common, and we confirm other languages, such as Arabic, during discovery.",
      },
    ],
    ctaHeading: "Stop losing applicants to slow callbacks",
    ctaDescription: "Book a demo and hear the agent handle a live admission enquiry.",
    seo: {
      title: "AI for Education | Admissions Calling & Counselling Booking - Euro Digi",
      description:
        "AI voice and chat agents for schools, universities, and training institutes to answer admission enquiries in under a minute and book counselling sessions.",
      keywords:
        "ai for education, admission enquiry ai agent, student counselling booking bot, education automation",
    },
  },
  {
    slug: "law-firms",
    title: "Law Firms",
    badge: "AI for law firms",
    image: "/industries/law-firms.jpg",
    cardDescription: "To know more about AI in Law Firms, click on learn more.",
    homeDescription: "Explore AI that handles client intake and books legal consultations.",
    heroTitle: "Every new client enquiry answered in under a minute",
    heroDescription:
      "AI voice and chat agents that respond to enquiries, capture the details of the matter, and book consultations around the clock, so your lawyers spend their time on client work.",
    heroHighlights: ["Answers 24/7", "Hands over to your team", "Synced to your CRM"],
    sampleCall: {
      subtitle: "Callback to a website enquiry",
      messages: [
        {
          sender: "ai",
          text: "Hello Layla, this is the firm's AI assistant. You asked about an employment matter. Is now a good time?",
        },
        { sender: "user", text: "Yes. I'd like to speak to a lawyer this week." },
        {
          sender: "ai",
          text: "Of course. A lawyer from our employment team is free on Wednesday at 4 pm. Shall I book a consultation?",
        },
      ],
      outcome: "Consultation booked · Wed 4:00 pm",
    },
    problemHeading: "Clients call the next firm when nobody answers",
    problems: [
      "Enquiries arrive while your lawyers are in court or in meetings, and replies wait until the evening.",
      "Lawyers and paralegals spend unbilled hours on first calls outside the firm's practice areas.",
      "Fee quotes and engagement letters go out, and nobody follows up.",
    ],
    solutions: [
      {
        number: "01",
        title: "Intake calling agent with follow-up",
        subtitle: "Every enquiry called within a minute",
        summary:
          "A voice agent that calls each new enquiry, has a natural two-way conversation to understand the matter, and books a consultation in your lawyer's calendar.",
        whatItDoes: [
          "Calls new enquiries from your website, ads and missed calls within 60 seconds",
          "Asks the type of matter, the other parties involved, urgency and preferred language",
          "Answers general questions on practice areas, fees and process from your approved script",
          "Books, reschedules and reminds for consultations",
          "Retries unanswered calls and follows up on WhatsApp, SMS and email",
          "Transfers urgent matters live to your team",
        ],
        youGet: [
          "Approved script per practice area",
          "Call recordings and transcripts",
          "Intake notes in your CRM",
        ],
        steps: ["Enquiry comes in", "AI calls in 60 sec", "Matter captured", "Consultation booked"],
      },
      {
        number: "02",
        title: "Client enquiry package",
        subtitle: "A steady flow of relevant enquiries, not just clicks",
        summary:
          "We run the campaigns and pages that bring enquiries in for your practice areas, and pass each one straight to the AI agent for intake.",
        whatItDoes: [
          "Meta and Google ad campaigns for each practice area",
          "Landing page with your services, team and an enquiry form",
          "Ad copy and pages approved by your firm before they go live",
          "Instant handoff of every enquiry to the calling agent",
          "Weekly report on spend, enquiries and consultations booked",
        ],
        youGet: [
          "Campaign setup and management",
          "Practice-area landing page",
          "Weekly performance report",
        ],
        steps: ["Ad runs", "Client enquires", "AI completes intake", "Consultation booked"],
      },
      {
        number: "03",
        title: "Omnichannel assistant",
        subtitle: "One assistant on every channel clients use",
        summary:
          "A chat assistant on Instagram, Facebook, WhatsApp and your website, plus a voice assistant on your website, all with one shared record of each conversation.",
        whatItDoes: [
          "Replies instantly by chat on every channel",
          "Shares practice-area guides, fee information and document checklists",
          "Captures name, number, type of matter and preferred time",
          "Lets website visitors switch from chat to voice in one tap",
          "Keeps one conversation history across all channels",
        ],
        youGet: [
          "Website chat and voice widget",
          "WhatsApp and social setup",
          "Unified inbox",
        ],
        steps: ["Client messages", "Assistant answers", "Details captured", "Consultation booked"],
      },
    ],
    beforeAfter: [
      {
        today: "Enquiries answered hours later, after court or meetings",
        withEuroDigital: "Every enquiry called within a minute",
      },
      {
        today: "Lawyers take first calls outside their practice areas",
        withEuroDigital: "Lawyers speak only to relevant, screened enquiries",
      },
      {
        today: "Fee quote follow-up depends on who remembers",
        withEuroDigital: "Every quote followed up until the client decides",
      },
    ],
    addons: [
      {
        title: "Consultation reminders",
        description: "Confirms, reminds and reschedules to cut no-shows.",
      },
      {
        title: "Document collection reminders",
        description: "Follows up until the client has sent every document.",
      },
      {
        title: "Fee and invoice reminders",
        description: "Calls before the due date and logs the client's response.",
      },
      {
        title: "Client feedback calls",
        description: "Asks about the experience when a matter closes.",
      },
    ],
    faqs: [
      {
        question: "Will clients know they're talking to an AI?",
        answer:
          "By default the agent introduces itself as your company's AI assistant at the start of the conversation. Anyone can ask for a person at any time.",
      },
      {
        question: "Does the agent give legal advice?",
        answer:
          "No. It handles intake, bookings and general information from your approved script. Legal questions go to your lawyers.",
      },
      {
        question: "Does it work with our CRM?",
        answer:
          "Yes. We connect to your CRM, calendar and phone system through integrations, APIs or webhooks. If you don't have a CRM, we can set you up on ED-CRM.",
      },
    ],
    ctaHeading: "Stop losing clients to unanswered calls",
    ctaDescription: "Book a demo and hear the agent handle a live client enquiry.",
    seo: {
      title: "AI for Law Firms | Legal Client Intake & Consultation Booking - Euro Digi",
      description:
        "AI voice and chat agents for law firms to answer client enquiries in under a minute, capture matter intake, and book consultations 24/7.",
      keywords:
        "ai for law firms, legal intake ai agent, law firm consultation booking bot, legal automation",
    },
  },
  {
    slug: "logistics",
    title: "Logistics",
    badge: "AI for logistics",
    image: "/testimonials/logistics.png",
    cardDescription: "To know more about AI in Logistics, click on learn more.",
    homeDescription: "Explore AI that qualifies shipping enquiries and captures cargo details.",
    heroTitle: "Every shipping enquiry called back in under a minute",
    heroDescription:
      "AI voice and chat agents that call, capture the shipment details, and book a call with your sales team around the clock, so your team only quotes on real, well-defined jobs.",
    heroHighlights: ["Answers 24/7", "Human handoff", "Synced to your CRM"],
    sampleCall: {
      subtitle: "Outbound call to a quote request",
      messages: [
        {
          sender: "ai",
          text: "Hi Khalid, you asked for a freight quote on our website. Is now a good time?",
        },
        { sender: "user", text: "Yes. It's two pallets from Jebel Ali to Riyadh." },
        {
          sender: "ai",
          text: "Thank you. When does it need to arrive? I can book a call with our sales team today at 3 pm.",
        },
      ],
      outcome: "Sales call booked · Today 3:00 pm",
    },
    problemHeading: "Quote requests go to the company that answers first",
    problems: [
      "Quote requests arrive by form, call and WhatsApp at all hours, and your team replies the next day.",
      "Sales staff chase missing details, such as weight, dimensions and dates, before they can quote.",
      "Customers call all day to ask where their shipment is, and it ties up your operations team.",
    ],
    solutions: [
      {
        number: "01",
        title: "Outbound calling agent with follow-up",
        subtitle: "Every quote request called within a minute",
        summary:
          "A voice agent that calls each new enquiry, has a natural two-way conversation about the shipment, and books a call with your sales team.",
        whatItDoes: [
          "Calls new enquiries from your website, ads and partner channels within 60 seconds",
          "Asks origin, destination, cargo type, weight, volume and dates",
          "Answers general questions on services, routes and documents from your approved script",
          "Books, reschedules and reminds for sales calls",
          "Retries unanswered calls and follows up on WhatsApp, SMS and email",
          "Transfers urgent shipments live to your team",
        ],
        youGet: [
          "Custom script per service",
          "Call recordings and transcripts",
          "Shipment details in your CRM",
        ],
        steps: ["Enquiry comes in", "AI calls in 60 sec", "Shipment details captured", "Sales call booked"],
      },
      {
        number: "02",
        title: "Lead generation package",
        subtitle: "A steady flow of shippers, not just phone numbers",
        summary:
          "We run the campaigns and pages that bring enquiries in, and pass each one straight to the AI agent for qualification.",
        whatItDoes: [
          "Meta and Google ad campaigns for each service or route",
          "Landing page with your services and a quote form",
          "Instant handoff of every lead to the calling agent",
          "Duplicate and junk leads filtered out",
          "Weekly report on spend, leads, qualified leads and calls booked",
        ],
        youGet: [
          "Campaign setup and management",
          "Service landing page",
          "Weekly performance report",
        ],
        steps: ["Ad runs", "Customer enquires", "AI qualifies", "Qualified lead to sales"],
      },
      {
        number: "03",
        title: "Omnichannel assistant",
        subtitle: "One assistant on every channel customers use",
        summary:
          "A chat assistant on Instagram, Facebook, WhatsApp and your website, plus a voice assistant on your website, all with one shared memory of each customer.",
        whatItDoes: [
          "Replies instantly by chat on every channel",
          "Shares service sheets, document checklists and branch locations",
          "Captures name, company, route and cargo details in the chat",
          "Lets website visitors switch from chat to voice in one tap",
          "Keeps one conversation history across all channels",
        ],
        youGet: [
          "Website chat and voice widget",
          "WhatsApp and social setup",
          "Unified inbox",
        ],
        steps: ["Customer messages", "Assistant answers", "Details captured", "Sales call booked"],
      },
    ],
    beforeAfter: [
      {
        today: "Quote requests answered hours later or the next day",
        withEuroDigital: "Every enquiry called within a minute",
      },
      {
        today: "Sales staff chase missing shipment details",
        withEuroDigital: "Every enquiry arrives with the shipment details",
      },
      {
        today: "Quote follow-up depends on who remembers",
        withEuroDigital: "Every quote followed up until the customer decides",
      },
    ],
    addons: [
      {
        title: "Shipment status updates",
        description: "Tells customers where their shipment stands, from your system.",
      },
      {
        title: "Delivery and pickup confirmations",
        description: "Confirms the slot with the receiver before the driver leaves.",
      },
      {
        title: "Payment reminders",
        description: "Calls before invoices fall due and logs the response.",
      },
      {
        title: "Customer feedback calls",
        description: "Asks about the delivery and flags complaints to your team.",
      },
    ],
    faqs: [
      {
        question: "Will customers know they're talking to an AI?",
        answer:
          "By default the agent introduces itself as your company's AI assistant at the start of the conversation. Anyone can ask for a person at any time.",
      },
      {
        question: "Does it work with our CRM?",
        answer:
          "Yes. We connect to your CRM, calendar and phone system through integrations, APIs or webhooks. If you don't have a CRM, we can set you up on ED-CRM.",
      },
      {
        question: "Which languages does it speak?",
        answer:
          "We set the language, accent and voice for each project. English and Hindi are common, and we confirm other languages, such as Arabic, during discovery.",
      },
    ],
    ctaHeading: "Stop losing shipments to slow quotes",
    ctaDescription: "Book a demo and hear the agent handle a live quote request.",
    seo: {
      title: "AI for Logistics | Freight Quote Calling & Shipment Updates - Euro Digi",
      description:
        "AI voice and chat agents for logistics companies to call back freight quote requests in under a minute, capture cargo details, and automate status updates.",
      keywords:
        "ai for logistics, freight quote calling bot, shipment status ai assistant, logistics automation",
    },
  },
  {
    slug: "restaurants",
    title: "Restaurants",
    badge: "AI for restaurants",
    image: "/industries/restaurants.jpg",
    cardDescription: "To know more about AI in Restaurants, click on learn more.",
    homeDescription: "Explore AI that answers booking calls and confirms table reservations.",
    heroTitle: "Every booking call answered, every reservation confirmed",
    heroDescription:
      "AI voice and chat agents that take reservations, answer questions on your menu and timings, and confirm bookings around the clock, so your staff can focus on the guests in front of them.",
    heroHighlights: ["Answers 24/7", "Hands over to staff", "Synced to your bookings"],
    sampleCall: {
      subtitle: "Callback to a missed call",
      messages: [
        {
          sender: "ai",
          text: "Hello Hassan, this is the restaurant's AI assistant. We missed your call a moment ago. How can I help?",
        },
        { sender: "user", text: "I'd like a table for six on Friday evening." },
        {
          sender: "ai",
          text: "We have 8 pm on the terrace. Shall I book it under your name?",
        },
      ],
      outcome: "Table for 6 booked · Fri 8:00 pm",
    },
    problemHeading: "Missed calls are empty tables",
    problems: [
      "Guests call during the dinner rush, when nobody is free to pick up the phone.",
      "Staff leave the floor to answer the same questions on timings, menu and location.",
      "No-shows on busy nights leave tables empty that could have been rebooked.",
    ],
    solutions: [
      {
        number: "01",
        title: "Reservation calling agent with reminders",
        subtitle: "Every booking enquiry answered on the first call",
        summary:
          "A voice agent that calls back each missed call and enquiry, answers common questions about your restaurant, and takes the reservation.",
        whatItDoes: [
          "Calls back missed calls, website and ad enquiries within 60 seconds",
          "Asks date, time, number of guests and any special requests",
          "Answers questions on menu, timings, location and parking from your approved script",
          "Books, changes and cancels reservations",
          "Sends confirmations and reminders on WhatsApp and SMS",
          "Transfers large-group and event enquiries to your manager",
        ],
        youGet: [
          "Custom script per outlet",
          "Call recordings and transcripts",
          "Bookings in your system",
        ],
        steps: ["Guest enquires", "AI calls in 60 sec", "Details taken", "Table booked"],
      },
      {
        number: "02",
        title: "Guest enquiry package",
        subtitle: "A steady flow of bookings, not just likes",
        summary:
          "We run the campaigns and pages that bring enquiries in for your offers, events and catering, and pass each one straight to the AI agent to book.",
        whatItDoes: [
          "Meta and Google ad campaigns for offers, events and catering",
          "Landing page with your menu, photos and a booking form",
          "Instant handoff of every enquiry to the calling agent",
          "Duplicate and junk enquiries filtered out",
          "Weekly report on spend, enquiries and bookings",
        ],
        youGet: [
          "Campaign setup and management",
          "Offer landing page",
          "Weekly performance report",
        ],
        steps: ["Ad runs", "Guest enquires", "AI calls back", "Table booked"],
      },
      {
        number: "03",
        title: "Omnichannel assistant",
        subtitle: "One assistant on every channel guests use",
        summary:
          "A chat assistant on Instagram, Facebook, WhatsApp and your website, plus a voice assistant on your website, all with one shared memory of each guest.",
        whatItDoes: [
          "Replies instantly by chat on every channel",
          "Shares your menu, offers, timings and location pin",
          "Captures name, number, date and number of guests",
          "Lets website visitors switch from chat to voice in one tap",
          "Keeps one conversation history across all channels",
        ],
        youGet: [
          "Website chat and voice widget",
          "WhatsApp and social setup",
          "Unified inbox",
        ],
        steps: ["Guest messages", "Assistant answers", "Details captured", "Table booked"],
      },
    ],
    beforeAfter: [
      {
        today: "Calls missed during the lunch and dinner rush",
        withEuroDigital: "Every call and enquiry answered at any hour",
      },
      {
        today: "Staff leave the floor to answer the phone",
        withEuroDigital: "Bookings and common questions handled automatically",
      },
      {
        today: "No-shows found out when the table sits empty",
        withEuroDigital: "Guests confirm or cancel before the day",
      },
    ],
    addons: [
      {
        title: "Reservation reminders",
        description: "Confirms, reminds and frees up cancelled tables in time.",
      },
      {
        title: "Post-visit feedback",
        description: "Asks about the visit and flags complaints to your manager.",
      },
      {
        title: "Guest win-back calls",
        description: "Invites past guests back for new menus and offers.",
      },
      {
        title: "Catering and event follow-up",
        description: "Follows up on catering and private-event quotes.",
      },
    ],
    faqs: [
      {
        question: "Will guests know they're talking to an AI?",
        answer:
          "By default the agent introduces itself as your company's AI assistant at the start of the conversation. Anyone can ask for a person at any time.",
      },
      {
        question: "Does it work with our reservation system?",
        answer:
          "Yes. We connect to your reservation system, calendar or CRM through integrations, APIs or webhooks, and confirm the method during discovery.",
      },
      {
        question: "Which languages does it speak?",
        answer:
          "We set the language, accent and voice for each project. English and Hindi are common, and we confirm other languages, such as Arabic, during discovery.",
      },
    ],
    ctaHeading: "Stop losing guests to missed calls",
    ctaDescription: "Book a demo and hear the agent take a live reservation.",
    seo: {
      title: "AI for Restaurants | Reservation Calling & Table Booking - Euro Digi",
      description:
        "AI voice and chat agents for restaurants that answer missed booking calls, share menu and timing details, and confirm table reservations 24/7.",
      keywords:
        "ai for restaurants, restaurant reservation calling bot, table booking ai assistant, hospitality automation",
    },
  },
  {
    slug: "travel-agencies",
    title: "Travel Agencies",
    badge: "AI for travel agencies",
    image: "/industries/travel-agencies.jpg",
    cardDescription: "To know more about AI in Travel Agencies, click on learn more.",
    homeDescription: "Explore AI that qualifies holiday enquiries and books consultant calls.",
    heroTitle: "Every holiday enquiry called back in under a minute",
    heroDescription:
      "AI voice and chat agents that call, qualify, and book a call with your travel consultant around the clock, so your team only plans trips for travellers who are ready to book.",
    heroHighlights: ["Answers 24/7", "Human handoff", "Synced to your CRM"],
    sampleCall: {
      subtitle: "Outbound call to a new enquiry",
      messages: [
        {
          sender: "ai",
          text: "Hi Yasmin, you asked about a Georgia holiday package. Is now a good time?",
        },
        { sender: "user", text: "Yes. It's for four people in March." },
        {
          sender: "ai",
          text: "Lovely. A travel consultant can share options today at 6 pm. Shall I book that call?",
        },
      ],
      outcome: "Consultant call booked · Today 6:00 pm",
    },
    problemHeading: "Travellers book with the agency that replies first",
    problems: [
      "Enquiries from ads and social media arrive late at night and at weekends, and your team replies the next day.",
      "Consultants build itineraries for people who were only checking prices.",
      "Quotes go out, and nobody follows up before the fares change.",
    ],
    solutions: [
      {
        number: "01",
        title: "Outbound calling agent with follow-up",
        subtitle: "Every enquiry called within a minute",
        summary:
          "A voice agent that calls each new enquiry, has a natural two-way conversation about the trip, and books a call with your travel consultant.",
        whatItDoes: [
          "Calls new enquiries from ads, social media and your website within 60 seconds",
          "Asks destination, dates, number of travellers and budget",
          "Answers general questions on packages, inclusions and visa documents from your approved script",
          "Books, reschedules and reminds for consultant calls",
          "Retries unanswered calls and follows up on WhatsApp, SMS and email",
          "Transfers ready travellers live to a consultant",
        ],
        youGet: [
          "Custom script per package",
          "Call recordings and transcripts",
          "Lead score in your CRM",
        ],
        steps: ["Enquiry comes in", "AI calls in 60 sec", "Traveller qualified", "Consultant call booked"],
      },
      {
        number: "02",
        title: "Lead generation package",
        subtitle: "A steady flow of travellers, not just phone numbers",
        summary:
          "We run the campaigns and pages that bring enquiries in, and pass each one straight to the AI agent for qualification.",
        whatItDoes: [
          "Meta and Google ad campaigns for each package or season",
          "Landing page with package details and an enquiry form",
          "Instant handoff of every lead to the calling agent",
          "Duplicate and junk leads filtered out",
          "Weekly report on spend, leads, qualified leads and calls booked",
        ],
        youGet: [
          "Campaign setup and management",
          "Package landing page",
          "Weekly performance report",
        ],
        steps: ["Ad runs", "Traveller enquires", "AI qualifies", "Qualified lead to consultant"],
      },
      {
        number: "03",
        title: "Omnichannel assistant",
        subtitle: "One assistant on every channel travellers use",
        summary:
          "A chat assistant on Instagram, Facebook, WhatsApp and your website, plus a voice assistant on your website, all with one shared memory of each traveller.",
        whatItDoes: [
          "Replies instantly by chat on every channel",
          "Shares itineraries, package brochures and visa document checklists",
          "Captures name, number, destination, dates and budget",
          "Lets website visitors switch from chat to voice in one tap",
          "Keeps one conversation history across all channels",
        ],
        youGet: [
          "Website chat and voice widget",
          "WhatsApp and social setup",
          "Unified inbox",
        ],
        steps: ["Traveller messages", "Assistant answers", "Details captured", "Consultant call booked"],
      },
    ],
    beforeAfter: [
      {
        today: "Enquiries answered the next working day",
        withEuroDigital: "Every enquiry called within a minute",
      },
      {
        today: "Consultants plan trips for people only checking prices",
        withEuroDigital: "Consultants speak only to qualified travellers",
      },
      {
        today: "Quote follow-up depends on who remembers",
        withEuroDigital: "Every quote followed up until the traveller decides",
      },
    ],
    addons: [
      {
        title: "Document and visa reminders",
        description: "Follows up until passports, photos and forms are in.",
      },
      {
        title: "Payment reminders",
        description: "Calls before balance payments fall due.",
      },
      {
        title: "Pre-trip reminders",
        description: "Confirms flight times, pickups and hotel details before departure.",
      },
      {
        title: "Old-lead reactivation",
        description: "Calls past enquiries when seasonal offers launch.",
      },
    ],
    faqs: [
      {
        question: "Will travellers know they're talking to an AI?",
        answer:
          "By default the agent introduces itself as your company's AI assistant at the start of the conversation. Anyone can ask for a person at any time.",
      },
      {
        question: "Does it work with our CRM?",
        answer:
          "Yes. We connect to your CRM, calendar and phone system through integrations, APIs or webhooks. If you don't have a CRM, we can set you up on ED-CRM.",
      },
      {
        question: "Which languages does it speak?",
        answer:
          "We set the language, accent and voice for each project. English and Hindi are common, and we confirm other languages, such as Arabic, during discovery.",
      },
    ],
    ctaHeading: "Stop losing travellers to slow replies",
    ctaDescription: "Book a demo and hear the agent handle a live holiday enquiry.",
    seo: {
      title: "AI for Travel Agencies | Holiday Enquiry Calling & Booking - Euro Digi",
      description:
        "AI voice and chat agents for travel agencies to call holiday enquiries in under a minute, qualify travellers, and book consultant calls 24/7.",
      keywords:
        "ai for travel agencies, travel enquiry calling bot, holiday booking ai assistant, travel agency automation",
    },
  },
];

export function getIndustryBySlug(slug: string) {
  return industries.find((industry) => industry.slug === slug);
}

export const industryPaths: string[] = industries.map((industry) => industryPath(industry.slug));

const industryMetaTags: Record<string, IndustryItem["seo"]> = {
  "real-estate": {
    title: "AI Automation for Real Estate UAE | AI Solutions for Real Estate Agencies UAE",
    description: "Transform your real estate business with AI automation in UAE. Explore AI automation solutions for real estate agencies, AI property management automation, and intelligent AI solutions to streamline operations and boost efficiency.",
    keywords: "ai automation for real estate uae, AI Automation Solutions for Real Estate uae, AI Solutions for Real Estate uae, AI Solutions for Real Estate Agencies UAE, AI Property Management Automation UAE",
  },
  healthcare: {
    title: "AI Automation for Healthcare UAE | AI Patient Appointment Booking, AI Solutions for Healthcare UAE",
    description: "Transform healthcare services with AI automation in UAE. Explore AI automation solutions for healthcare providers, intelligent AI solutions for healthcare, and AI patient appointment booking systems to streamline operations and enhance patient experiences.",
    keywords: "ai automation for healthcare uae, AI Automation Solutions for Healthcare uae, AI Solutions for Healthcare uae, AI Patient Appointment Booking Uae",
  },
  "law-firms": {
    title: "AI Automation Solutions for Law Firms UAE - Euro Digi",
    description: "Streamline legal operations with AI automation for law firms in UAE. Discover AI automation solutions and intelligent AI solutions for law firms to improve efficiency, automate workflows, and enhance client management.",
    keywords: "ai automation for law firms uae, AI Automation Solutions for law firms uae, AI Solutions for law firms uae",
  },
  restaurants: {
    title: "AI Automation Solutions for Restaurants UAE - Euro Digi",
    description: "Transform your restaurant business with AI automation in UAE. Discover AI automation solutions and intelligent AI solutions for restaurants to streamline operations, automate workflows, improve customer experiences, and boost efficiency.",
    keywords: "ai automation for restaurants uae, AI Automation Solutions for restaurants uae, AI Solutions for restaurants uae",
  },
  education: {
    title: "AI Automation Solutions for Education Industry UAE - Euro Digi",
    description: "Transform the education sector with AI automation in UAE. Explore AI automation solutions and intelligent AI solutions for the education industry to streamline administrative tasks, enhance student experiences, and improve institutional efficiency.",
    keywords: "ai automation for education uae, AI Automation Solutions for education industry uae, AI Solutions for education industry uae",
  },
  logistics: {
    title: "AI Automation Solutions for Logistics UAE - Euro Digi",
    description: "Optimize your logistics business with AI automation in UAE. Explore AI automation solutions and intelligent AI solutions for logistics to streamline supply chain operations, automate workflows, improve delivery efficiency, and enhance business productivity.",
    keywords: "ai automation for logistics uae, AI Automation Solutions for Logistics uae, AI Solutions for Logistics uae",
  },
  "travel-agencies": {
    title: "AI Automation Solutions for Travel Agencies UAE - Euro Digi",
    description: "Transform your travel business with AI automation in UAE. Explore AI automation solutions and intelligent AI solutions for travel agencies to automate bookings, streamline operations, enhance customer experiences, and improve business efficiency.",
    keywords: "ai automation for travel agencies uae, AI Automation Solutions for travel agencies uae, AI Solutions for travel agencies uae",
  },
  ecommerce: {
    title: "AI Automation Solutions for Ecommerce UAE - Euro Digi",
    description: "Boost your online store with AI automation in UAE. Explore AI automation solutions and intelligent AI solutions for ecommerce to automate business operations, streamline order management, enhance customer experiences, and drive sales growth.",
    keywords: "ai automation for ecommerce uae, AI Automation Solutions for ecommerce uae, AI Solutions for ecommerce uae",
  },
  consultancy: {
    title: "AI Automation Solutions for Consultancy Services UAE | Consultancy AI Agent UAE",
    description: "Transform your consultancy business with AI automation in UAE. Explore AI automation solutions, intelligent AI solutions, and consultancy AI agents to streamline workflows, automate client management, improve productivity, and drive business growth.",
    keywords: "ai automation for consultancy service uae, AI Automation Solutions for consultancy uae, AI Solutions for Consultancy uae, Consultancy AI agent uae",
  },
  "saas-company": {
    title: "AI Automation Solutions for Saas Company UAE | Saas Company AI Agent UAE",
    description: "Accelerate your SaaS business with AI automation in UAE. Explore AI automation solutions, intelligent AI solutions, and SaaS company AI agents to automate workflows, streamline operations, enhance customer support, and drive business growth.",
    keywords: "ai automation for saas company uae, AI Automation Solutions for saas company uae, AI Solutions for saas company uae, Saas company AI agent uae",
  },
  "insurance-company": {
    title: "AI Automation Solutions for Insurance Services UAE - Euro Digi",
    description: "Transform your insurance business with AI automation in UAE. Explore AI automation solutions and intelligent AI solutions for insurance companies to automate claims processing, streamline policy management, enhance customer service, and improve operational efficiency.",
    keywords: "ai automation for insurance service uae, AI Automation Solutions for insurance uae, AI Solutions for insurance uae",
  },
  "banking-system": {
    title: "AI Automation Solutions for Banking Services UAE | Banking AI Agent UAE",
    description: "Transform banking operations with AI automation in UAE. Explore AI solutions, AI automation solutions, and intelligent banking AI agents to streamline transactions, automate workflows, enhance customer experiences, and improve operational efficiency.",
    keywords: "ai automation for banking service uae, AI Solutions for banking uae, AI Automation Solutions for banking uae, Banking AI agent uae",
  },
  "solar-companies": {
    title: "AI Automation Solutions for Solar Industries UAE | Solar Industries AI Agent UAE",
    description: "Transform your solar business with AI automation in UAE. Explore AI automation solutions, intelligent AI solutions, and solar industry AI agents to optimize energy operations, automate workflows, improve efficiency, and drive sustainable business growth.",
    keywords: "ai automation for solar industries uae, AI Automation Solutions for solar industries uae, AI Solutions for solar industries uae, Solar Industries AI agent uae",
  },
  "digital-marketing": {
    title: "AI Digital Marketing Services in UAE | AI Solutions for Marketing Company in UAE",
    description: "Transform your marketing strategy with AI digital marketing services in UAE. Discover AI solutions for marketing companies and partner with an AI digital marketing agency to automate campaigns, optimize performance, enhance customer engagement, and drive business growth.",
    keywords: "ai digital marketing services in uae, ai digital marketing company in uae, AI Solutions for marketing company in uae, ai digital marketing agency in uae",
  },
};

export const industrySeo = Object.fromEntries(
  industries.map((industry) => [
    industryPath(industry.slug),
    industryMetaTags[industry.slug] ?? industry.seo,
  ]),
);
