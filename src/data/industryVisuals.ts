import {
  Armchair, Banknote, BedDouble, BookOpen, Boxes, Briefcase, Building2, Cake, Calendar, CalendarCheck,
  CalendarDays, Car, CircleDollarSign, CircleParking, ClipboardList, Clock, Coins, Compass, Container, CreditCard,
  FileCheck2, FileSignature, FileText, Gavel, Globe, GraduationCap, Handshake, Heart, HeartPulse, Home, IdCard, Image,
  Instagram, KeyRound, Landmark, Languages, LayoutDashboard, LifeBuoy, Lightbulb, MapPin, Megaphone, MessageCircle,
  MessageSquare, Monitor, MonitorPlay, Package, Palmtree, Percent, Phone, Plane, Presentation, Puzzle, Receipt, Rocket, RotateCcw,
  Route, Ruler, Scale, School, ScrollText, Settings2, ShieldCheck, ShieldOff, Shirt, ShoppingBag, ShoppingCart,
  SlidersHorizontal, Smartphone, Sparkles, Stamp, Stethoscope, Sun, Tag, Target, Ticket, Timer, Truck, UserPlus,
  UserRound, UserRoundCheck, Users, UtensilsCrossed, Wallet, Warehouse, Weight, Wrench, Zap,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

/*
 * Artwork settings for the industry pages, from "The problem" down.
 * Wording lives in industries.ts. Labels here only repeat words that already
 * appear on the same page, so the artwork never says anything new.
 */

export type ChallengeKind =
  | "hours" | "dialling" | "attempts" | "rushDay" | "rushEvening" | "rushSeason" | "callStack" | "scheduleGaps"
  | "meeting" | "docTrail" | "timeZones" | "dropOff" | "lapse" | "missingDocs" | "wastedTrips" | "vanityReport"
  | "unanswered" | "cartLeave" | "doorRefused" | "outOfScope" | "missingFields" | "swarm" | "floorPull" | "tableMap"
  | "week" | "routeDrafts" | "fareShift";

export interface Challenge {
  kind: ChallengeKind;
  icons?: LucideIcon[];
  /** How many follow-ups go out before they stop today, where the copy says so. */
  sent?: number;
}

export type AddonKind =
  | "reminder" | "reactivate" | "feedback" | "renewal" | "documents" | "payment" | "invite" | "tracking" | "onboarding"
  | "storefront" | "film" | "pipeline" | "webpage" | "handover";

export interface AddonVisual {
  kind: AddonKind;
  icon: LucideIcon;
}

/** An images.unsplash.com photo id (or a Pexels one), and the part to keep in view when it is cropped. */
export interface Photo {
  id: string;
  source?: "pexels";
  focus?: string;
  /** Width:height of the strip to keep from the bottom, for photos with people low in the frame. */
  bottomStrip?: string;
}

export interface Label {
  label: string;
  icon: LucideIcon;
}

/** The form (or product list) drawn on the sample landing page. */
export interface LandingPage {
  heading: string;
  fields: string[];
  action: string;
}

type Four<T> = [T, T, T, T];

export type SolutionVisual =
  | { stage: "call"; topics: Label[]; steps: Four<LucideIcon> }
  | { stage: "campaign"; page: LandingPage; report: Label[]; steps: Four<LucideIcon> }
  | { stage: "omni"; shares: Label[]; captures: string[]; steps: Four<LucideIcon> };

export type Emblem =
  | "towers" | "clinic" | "roundtable" | "dashboard" | "umbrella" | "bank" | "roof" | "funnel" | "shop" | "campus"
  | "scales" | "freight" | "dining" | "journey";

export interface IndustryVisuals {
  accent: "cyan" | "blue" | "green";
  emblem: Emblem;
  lead: LucideIcon;
  /** `sharePhone` replaces `share` in the phone version only. */
  photos: { problem: Photo; call: Photo; campaign: Photo; share: Photo; sharePhone?: Photo; closing: Photo };
  challenges: [Challenge, Challenge, Challenge];
  /** Only where the before/after rows cover different ground from the problems. */
  shifts?: [Challenge, Challenge, Challenge];
  solutions: [SolutionVisual, SolutionVisual, SolutionVisual];
  addons: Four<AddonVisual>;
}

const name = "Name";
const number = "Number";
const spend: Label = { label: "Spend", icon: Wallet };
const leads: Label = { label: "Leads", icon: Users };
const enquiries: Label = { label: "Enquiries", icon: MessageCircle };
const qualified: Label = { label: "Qualified leads", icon: UserRoundCheck };
const pins: Label = { label: "Location pins", icon: MapPin };
const brochures: Label = { label: "Brochures", icon: BookOpen };

export const industryVisuals: Record<string, IndustryVisuals> = {
  "real-estate": {
    accent: "blue",
    emblem: "towers",
    lead: Building2,
    photos: {
      problem: { id: "1512453979798-5ea266f8880c", focus: "50% 45%" },
      call: { id: "7698737", source: "pexels", focus: "50% 5%" },
      campaign: { id: "1512917774080-9991f1c4c750" },
      share: { id: "1545324418-cc1a3fa10c00" },
      sharePhone: { id: "1560448204-e02f11c3d0e2" },
      closing: { id: "1582407947304-fd86f028f716", focus: "70% 60%" },
    },
    challenges: [
      { kind: "hours", icons: [Building2, Home, Megaphone] },
      { kind: "dialling", icons: [UserRound] },
      { kind: "attempts", icons: [KeyRound] },
    ],
    solutions: [
      {
        stage: "call",
        topics: [
          { label: "Budget", icon: Wallet },
          { label: "Location", icon: MapPin },
          { label: "Configuration", icon: BedDouble },
          { label: "Purchase timeline", icon: CalendarDays },
        ],
        steps: [UserPlus, Phone, Target, KeyRound],
      },
      { stage: "campaign", page: { heading: "Enquiry form", fields: [name, number, "Budget"], action: "Enquire" }, report: [spend, leads, qualified, { label: "Visits booked", icon: CalendarCheck }], steps: [Megaphone, Building2, Sparkles, Handshake] },
      {
        stage: "omni",
        shares: [brochures, { label: "Floor plans", icon: Ruler }, { label: "Price sheets", icon: Tag }, pins],
        captures: [name, number, "Budget", "Preference"],
        steps: [MessageCircle, Sparkles, ClipboardList, KeyRound],
      },
    ],
    addons: [
      { kind: "reminder", icon: KeyRound },
      { kind: "reactivate", icon: Building2 },
      { kind: "feedback", icon: Home },
      { kind: "payment", icon: Wrench },
    ],
  },
  healthcare: {
    accent: "cyan",
    emblem: "clinic",
    lead: HeartPulse,
    photos: {
      problem: { id: "1758691462119-792279713969", focus: "50% 28%" },
      call: { id: "3767367", source: "pexels", focus: "50% 32%" },
      campaign: { id: "1568359730364-d3fad2a80b80", focus: "20% 40%" },
      share: { id: "1629909613654-28e377c37b09" },
      closing: { id: "1758691463582-11aea602cd4a", focus: "50% 25%" },
    },
    challenges: [
      { kind: "rushDay", icons: [HeartPulse] },
      { kind: "callStack", icons: [Stethoscope] },
      { kind: "scheduleGaps", icons: [HeartPulse] },
    ],
    solutions: [
      {
        stage: "call",
        topics: [
          { label: "Reason for the visit", icon: HeartPulse },
          { label: "Preferred doctor", icon: Stethoscope },
          { label: "Branch", icon: MapPin },
          { label: "Time", icon: Clock },
        ],
        steps: [HeartPulse, Phone, Stethoscope, CalendarCheck],
      },
      { stage: "campaign", page: { heading: "Enquiry form", fields: [name, number, "Preferred time"], action: "Enquire" }, report: [spend, enquiries, { label: "Appointments booked", icon: CalendarCheck }], steps: [Megaphone, HeartPulse, Phone, CalendarCheck] },
      {
        stage: "omni",
        shares: [
          { label: "Doctor profiles", icon: Stethoscope },
          { label: "Timings", icon: Clock },
          { label: "Packages", icon: HeartPulse },
          pins,
        ],
        captures: [name, number, "Concern", "Preferred time"],
        steps: [MessageCircle, Sparkles, ClipboardList, CalendarCheck],
      },
    ],
    addons: [
      { kind: "reminder", icon: Stethoscope },
      { kind: "renewal", icon: HeartPulse },
      { kind: "feedback", icon: Heart },
      { kind: "invite", icon: HeartPulse },
    ],
  },
  consultancy: {
    accent: "blue",
    emblem: "roundtable",
    lead: Briefcase,
    photos: {
      problem: { id: "1758518730037-a16581a040e8", focus: "50% 28%" },
      call: { id: "20148736", source: "pexels", focus: "50% 4%" },
      campaign: { id: "1758518731468-98e90ffd7430", focus: "68% 20%" },
      share: { id: "1758520144427-ddb02ac74e9d", focus: "60% 40%" },
      closing: { id: "1758518727477-3885839edee7", focus: "40% 25%" },
    },
    challenges: [
      { kind: "meeting", icons: [Presentation] },
      { kind: "dialling", icons: [Briefcase] },
      { kind: "docTrail", icons: [FileSignature] },
    ],
    solutions: [
      {
        stage: "call",
        topics: [
          { label: "Company size", icon: Users },
          { label: "Challenge", icon: Puzzle },
          { label: "Budget", icon: Wallet },
          { label: "Timeline", icon: CalendarDays },
        ],
        steps: [Briefcase, Phone, Target, Presentation],
      },
      { stage: "campaign", page: { heading: "Enquiry form", fields: [name, "Company", "Need"], action: "Enquire" }, report: [spend, leads, qualified, { label: "Calls booked", icon: CalendarCheck }], steps: [Megaphone, Briefcase, Sparkles, Handshake] },
      {
        stage: "omni",
        shares: [
          { label: "Service outlines", icon: ClipboardList },
          { label: "Case studies", icon: Lightbulb },
          brochures,
        ],
        captures: [name, "Company", "Need", "Budget"],
        steps: [MessageCircle, Sparkles, ClipboardList, Presentation],
      },
    ],
    addons: [
      { kind: "reminder", icon: Presentation },
      { kind: "documents", icon: FileSignature },
      { kind: "reactivate", icon: Lightbulb },
      { kind: "renewal", icon: Handshake },
    ],
  },
  "saas-company": {
    accent: "cyan",
    emblem: "dashboard",
    lead: LayoutDashboard,
    photos: {
      problem: { id: "1758873269013-d914addd5d3b", focus: "50% 30%" },
      call: { id: "5717741", source: "pexels", focus: "50% 46%" },
      campaign: { id: "1580894736036-7a68513983ec", focus: "6% 50%" },
      share: { id: "1730134322176-862f1cf9bc9f" },
      closing: { id: "1758691737492-48e8fdd336f7", focus: "55% 35%" },
    },
    challenges: [
      { kind: "timeZones", icons: [UserPlus, Globe] },
      { kind: "dialling", icons: [Monitor] },
      { kind: "dropOff", icons: [UserRound] },
    ],
    solutions: [
      {
        stage: "call",
        topics: [
          { label: "Team size", icon: Users },
          { label: "Use case", icon: Puzzle },
          { label: "Current tool", icon: Settings2 },
          { label: "Timeline", icon: CalendarDays },
        ],
        steps: [UserPlus, Phone, Target, MonitorPlay],
      },
      { stage: "campaign", page: { heading: "Demo form", fields: [name, "Company", "Team size"], action: "Book a demo" }, report: [spend, { label: "Sign-ups", icon: UserPlus }, { label: "Qualified accounts", icon: UserRoundCheck }, { label: "Demos booked", icon: CalendarCheck }], steps: [Megaphone, UserPlus, Sparkles, Handshake] },
      {
        stage: "omni",
        shares: [
          { label: "Pricing", icon: Tag },
          { label: "Feature guides", icon: Rocket },
          { label: "Help articles", icon: LifeBuoy },
        ],
        captures: [name, "Company", "Team size", "Use case"],
        steps: [MessageCircle, Sparkles, ClipboardList, MonitorPlay],
      },
    ],
    addons: [
      { kind: "reminder", icon: MonitorPlay },
      { kind: "onboarding", icon: Rocket },
      { kind: "renewal", icon: LayoutDashboard },
      { kind: "feedback", icon: ClipboardList },
    ],
  },
  "insurance-company": {
    accent: "green",
    emblem: "umbrella",
    lead: ShieldCheck,
    photos: {
      problem: { id: "1665827488748-2d3a94d5bf19", focus: "60% 73%", bottomStrip: "8:3" },
      call: { id: "7793677", source: "pexels", focus: "50% 5%" },
      campaign: { id: "1609220136736-443140cffec6", focus: "60% 30%" },
      share: { id: "1449965408869-eaa3f722e40d" },
      closing: { id: "1511895426328-dc8714191300", focus: "50% 80%" },
    },
    challenges: [
      { kind: "hours", icons: [Car, Home, HeartPulse] },
      { kind: "dialling", icons: [Percent] },
      { kind: "lapse", icons: [ShieldCheck, ShieldOff] },
    ],
    solutions: [
      {
        stage: "call",
        topics: [
          { label: "Type of cover", icon: ShieldCheck },
          { label: "Family or vehicle details", icon: Car },
          { label: "Budget", icon: Wallet },
          { label: "Renewal date", icon: CalendarDays },
        ],
        steps: [FileText, Phone, Target, ShieldCheck],
      },
      { stage: "campaign", page: { heading: "Quote form", fields: [name, number, "Cover type"], action: "Quote request" }, report: [spend, leads, qualified, { label: "Advisor calls booked", icon: CalendarCheck }], steps: [Megaphone, FileText, Sparkles, ShieldCheck] },
      {
        stage: "omni",
        shares: [
          { label: "Plan brochures", icon: BookOpen },
          { label: "Document checklists", icon: ClipboardList },
          { label: "Claim steps", icon: ShieldCheck },
        ],
        captures: [name, number, "Cover type", "Renewal date"],
        steps: [MessageCircle, Sparkles, ClipboardList, ShieldCheck],
      },
    ],
    addons: [
      { kind: "renewal", icon: ShieldCheck },
      { kind: "reactivate", icon: ShieldOff },
      { kind: "tracking", icon: FileCheck2 },
      { kind: "documents", icon: FileText },
    ],
  },
  "banking-system": {
    accent: "blue",
    emblem: "bank",
    lead: Landmark,
    photos: {
      problem: { id: "1579686939780-64a2684e0cd1", focus: "50% 68%" },
      call: { id: "8428087", source: "pexels", focus: "50% 20%" },
      campaign: { id: "1758523671819-06a0f1941520", focus: "50% 40%" },
      share: { id: "1556742077-0a6b6a4a4ac4" },
      closing: { id: "1768402873162-bc882403ec03", focus: "50% 60%" },
    },
    challenges: [
      { kind: "hours", icons: [CreditCard, Banknote, Landmark] },
      { kind: "dialling", icons: [IdCard] },
      { kind: "missingDocs", icons: [IdCard, FileText, Receipt, Banknote] },
    ],
    solutions: [
      {
        stage: "call",
        topics: [
          { label: "Product", icon: CreditCard },
          { label: "Amount", icon: Coins },
          { label: "Employment type", icon: Briefcase },
          { label: "Income range", icon: Banknote },
        ],
        steps: [CreditCard, Phone, IdCard, Landmark],
      },
      { stage: "campaign", page: { heading: "Enquiry form", fields: [name, number, "Product"], action: "Enquire" }, report: [spend, leads, { label: "Pre-qualified leads", icon: UserRoundCheck }, { label: "Calls booked", icon: CalendarCheck }], steps: [Megaphone, IdCard, Sparkles, Landmark] },
      {
        stage: "omni",
        shares: [
          { label: "Product sheets", icon: CreditCard },
          { label: "Document checklists", icon: ClipboardList },
          { label: "Branch locations", icon: MapPin },
        ],
        captures: [name, number, "Product", "Amount"],
        steps: [MessageCircle, Sparkles, ClipboardList, Landmark],
      },
    ],
    addons: [
      { kind: "documents", icon: IdCard },
      { kind: "payment", icon: Banknote },
      { kind: "reactivate", icon: CreditCard },
      { kind: "feedback", icon: Landmark },
    ],
  },
  "solar-companies": {
    accent: "green",
    emblem: "roof",
    lead: Sun,
    photos: {
      problem: { id: "1674606071893-2a9023075f70", focus: "50% 45%" },
      call: { id: "3760263", source: "pexels", focus: "50% 8%" },
      campaign: { id: "1508514177221-188b1cf16e9d", focus: "50% 85%" },
      share: { id: "1624397640148-949b1732bb0a", focus: "30% 20%" },
      closing: { id: "1613665813446-82a78c468a1d", focus: "30% 60%" },
    },
    challenges: [
      { kind: "hours", icons: [Home, Zap, Megaphone] },
      { kind: "wastedTrips" },
      { kind: "docTrail", icons: [Sun], sent: 2 },
    ],
    solutions: [
      {
        stage: "call",
        topics: [
          { label: "Property type", icon: Home },
          { label: "Roof ownership", icon: KeyRound },
          { label: "Monthly bill", icon: Receipt },
          { label: "Location", icon: MapPin },
        ],
        steps: [Zap, Phone, Home, Sun],
      },
      { stage: "campaign", page: { heading: "Enquiry form", fields: [name, number, "Location"], action: "Enquire" }, report: [spend, leads, qualified, { label: "Surveys booked", icon: CalendarCheck }], steps: [Megaphone, Home, Sparkles, Handshake] },
      {
        stage: "omni",
        shares: [
          brochures,
          { label: "System options", icon: SlidersHorizontal },
          { label: "Photos of past installations", icon: Image },
        ],
        captures: [name, number, "Location", "Monthly bill"],
        steps: [MessageCircle, Sparkles, ClipboardList, Sun],
      },
    ],
    addons: [
      { kind: "reminder", icon: Sun },
      { kind: "documents", icon: Zap },
      { kind: "reactivate", icon: Percent },
      { kind: "renewal", icon: Wrench },
    ],
  },
  "digital-marketing": {
    accent: "cyan",
    emblem: "funnel",
    lead: Megaphone,
    photos: {
      problem: { id: "1586732711591-12c04655338f", focus: "50% 55%" },
      call: { id: "4471227", source: "pexels", focus: "50% 42%" },
      campaign: { id: "1758613655304-48776efb25d8", focus: "70% 50%" },
      share: { id: "1690191863988-f685cddde463" },
      closing: { id: "1664277497087-51787d2b9d15", focus: "50% 45%" },
    },
    challenges: [
      { kind: "hours", icons: [Megaphone, Target, Instagram] },
      { kind: "vanityReport" },
      { kind: "unanswered", icons: [Heart, MessageCircle, Instagram] },
    ],
    solutions: [
      { stage: "campaign", page: { heading: "Enquiry form", fields: [name, number, "Need"], action: "Enquire" }, report: [spend, leads, qualified, { label: "Calls booked", icon: CalendarCheck }], steps: [Megaphone, UserPlus, Sparkles, Handshake] },
      {
        stage: "call",
        topics: [
          { label: "Need", icon: Target },
          { label: "Budget", icon: Wallet },
          { label: "Location", icon: MapPin },
          { label: "Timeline", icon: CalendarDays },
        ],
        steps: [UserPlus, Phone, Target, CalendarCheck],
      },
      {
        stage: "omni",
        shares: [brochures, { label: "Price lists", icon: Tag }, { label: "Offers", icon: Percent }, pins],
        captures: [name, number, "Need", "Budget"],
        steps: [MessageCircle, Sparkles, ClipboardList, CalendarCheck],
      },
    ],
    addons: [
      { kind: "film", icon: Sparkles },
      { kind: "storefront", icon: Megaphone },
      { kind: "pipeline", icon: Users },
      { kind: "webpage", icon: Smartphone },
    ],
  },
  ecommerce: {
    accent: "green",
    emblem: "shop",
    lead: ShoppingCart,
    photos: {
      problem: { id: "1758525223677-b718f428fc87", focus: "50% 35%" },
      call: { id: "4127621", source: "pexels", focus: "50% 12%" },
      campaign: { id: "1758274251774-131c170e9cd9", focus: "45% 30%" },
      share: { id: "1441986300917-64674bd600d8" },
      closing: { id: "1794941437452-4abd10d9d58a", focus: "60% 45%" },
    },
    challenges: [
      { kind: "cartLeave", icons: [ShoppingCart] },
      { kind: "doorRefused", icons: [Package] },
      { kind: "unanswered", icons: [Truck, Shirt, RotateCcw] },
    ],
    solutions: [
      {
        stage: "call",
        topics: [
          { label: "Delivery", icon: Truck },
          { label: "Payment", icon: CreditCard },
          { label: "Sizes", icon: Shirt },
          { label: "Returns", icon: RotateCcw },
        ],
        steps: [ShoppingCart, Phone, MessageSquare, Package],
      },
      { stage: "campaign", page: { heading: "Products and offers", fields: ["Offer", "Collection", "Product details"], action: "Order" }, report: [spend, { label: "Orders", icon: ShoppingBag }, { label: "Carts recovered", icon: ShoppingCart }], steps: [Megaphone, ShoppingBag, Sparkles, Package] },
      {
        stage: "omni",
        shares: [
          { label: "Product details", icon: ShoppingBag },
          { label: "Size guides", icon: Ruler },
          { label: "Delivery times", icon: Truck },
          { label: "Return policy", icon: RotateCcw },
        ],
        captures: [name, number, "Product"],
        steps: [MessageCircle, Sparkles, ClipboardList, Package],
      },
    ],
    addons: [
      { kind: "storefront", icon: ShoppingBag },
      { kind: "tracking", icon: Truck },
      { kind: "feedback", icon: Package },
      { kind: "invite", icon: ShoppingBag },
    ],
  },
  education: {
    accent: "blue",
    emblem: "campus",
    lead: GraduationCap,
    photos: {
      problem: { id: "1562774053-701939374585", focus: "50% 45%" },
      call: { id: "7065271", source: "pexels", focus: "50% 10%" },
      campaign: { id: "1571260899304-425eee4c7efc", focus: "68% 30%" },
      share: { id: "1498243691581-b145c3f54a5a" },
      closing: { id: "1541339907198-e08756dedf3f", focus: "50% 70%" },
    },
    challenges: [
      { kind: "rushSeason", icons: [GraduationCap] },
      { kind: "dialling", icons: [CircleDollarSign] },
      { kind: "missingDocs", icons: [FileText, IdCard, ScrollText, Receipt] },
    ],
    solutions: [
      {
        stage: "call",
        topics: [
          { label: "Course or grade", icon: BookOpen },
          { label: "Intake", icon: CalendarDays },
          { label: "Budget", icon: Wallet },
          { label: "Location", icon: MapPin },
        ],
        steps: [School, Phone, Target, GraduationCap],
      },
      { stage: "campaign", page: { heading: "Enquiry form", fields: [name, number, "Course"], action: "Enquire" }, report: [spend, leads, qualified, { label: "Sessions booked", icon: CalendarCheck }], steps: [Megaphone, School, Sparkles, GraduationCap] },
      {
        stage: "omni",
        shares: [
          brochures,
          { label: "Fee structures", icon: Receipt },
          { label: "Course outlines", icon: ScrollText },
          { label: "Campus location", icon: MapPin },
        ],
        captures: [name, number, "Course", "Intake"],
        steps: [MessageCircle, Sparkles, ClipboardList, GraduationCap],
      },
    ],
    addons: [
      { kind: "reminder", icon: School },
      { kind: "documents", icon: ScrollText },
      { kind: "payment", icon: Receipt },
      { kind: "reactivate", icon: GraduationCap },
    ],
  },
  "law-firms": {
    accent: "cyan",
    emblem: "scales",
    lead: Scale,
    photos: {
      problem: { id: "1780396070926-5abdd2a7928a", focus: "50% 55%" },
      call: { id: "4149075", source: "pexels", focus: "50% 2%" },
      campaign: { id: "1589829545856-d10d557cf95f", focus: "82% 40%" },
      share: { id: "1681505526188-b05e68c77582" },
      closing: { id: "1623008946073-ad1c850ad0dd", focus: "50% 40%" },
    },
    challenges: [
      { kind: "meeting", icons: [Gavel] },
      { kind: "outOfScope", icons: [Scale] },
      { kind: "docTrail", icons: [Stamp], sent: 0 },
    ],
    solutions: [
      {
        stage: "call",
        topics: [
          { label: "Type of matter", icon: Scale },
          { label: "Other parties involved", icon: Users },
          { label: "Urgency", icon: Timer },
          { label: "Preferred language", icon: Languages },
        ],
        steps: [FileText, Phone, Scale, Gavel],
      },
      { stage: "campaign", page: { heading: "Enquiry form", fields: [name, number, "Type of matter"], action: "Enquire" }, report: [spend, enquiries, { label: "Consultations booked", icon: CalendarCheck }], steps: [Megaphone, FileText, ClipboardList, Gavel] },
      {
        stage: "omni",
        shares: [
          { label: "Practice-area guides", icon: Scale },
          { label: "Fee information", icon: Receipt },
          { label: "Document checklists", icon: ClipboardList },
        ],
        captures: [name, number, "Type of matter", "Preferred time"],
        steps: [MessageCircle, Sparkles, ClipboardList, Gavel],
      },
    ],
    addons: [
      { kind: "reminder", icon: Gavel },
      { kind: "documents", icon: Stamp },
      { kind: "payment", icon: Receipt },
      { kind: "feedback", icon: Scale },
    ],
  },
  logistics: {
    accent: "cyan",
    emblem: "freight",
    lead: Container,
    photos: {
      problem: { id: "1494412574643-ff11b0a5c1c3", focus: "50% 55%" },
      call: { id: "8553926", source: "pexels", focus: "50% 0%" },
      campaign: { id: "1553413077-190dd305871c" },
      share: { id: "1586528116311-ad8dd3c8310d" },
      closing: { id: "1578575437130-527eed3abbec", focus: "60% 50%" },
    },
    challenges: [
      { kind: "hours", icons: [FileText, Phone, MessageCircle] },
      { kind: "missingFields", icons: [MapPin, Weight, Ruler, Calendar] },
      { kind: "swarm", icons: [Truck] },
    ],
    shifts: [
      { kind: "hours", icons: [FileText, Phone, MessageCircle] },
      { kind: "missingFields", icons: [MapPin, Weight, Ruler, Calendar] },
      { kind: "docTrail", icons: [Container] },
    ],
    solutions: [
      {
        stage: "call",
        topics: [
          { label: "Origin", icon: Warehouse },
          { label: "Destination", icon: MapPin },
          { label: "Cargo type", icon: Boxes },
          { label: "Weight", icon: Weight },
          { label: "Volume", icon: Package },
          { label: "Dates", icon: CalendarDays },
        ],
        steps: [FileText, Phone, Boxes, Truck],
      },
      { stage: "campaign", page: { heading: "Quote form", fields: [name, "Company", "Route"], action: "Quote request" }, report: [spend, leads, qualified, { label: "Calls booked", icon: CalendarCheck }], steps: [Megaphone, Container, Sparkles, Handshake] },
      {
        stage: "omni",
        shares: [
          { label: "Service sheets", icon: FileText },
          { label: "Document checklists", icon: ClipboardList },
          { label: "Branch locations", icon: MapPin },
        ],
        captures: [name, "Company", "Route", "Cargo details"],
        steps: [MessageCircle, Sparkles, Route, Truck],
      },
    ],
    addons: [
      { kind: "tracking", icon: Truck },
      { kind: "handover", icon: Package },
      { kind: "payment", icon: Receipt },
      { kind: "feedback", icon: Truck },
    ],
  },
  restaurants: {
    accent: "green",
    emblem: "dining",
    lead: UtensilsCrossed,
    photos: {
      problem: { id: "1646678259199-08bf2a6510f3", focus: "50% 74%" },
      call: { id: "4753645", source: "pexels", focus: "50% 30%" },
      campaign: { id: "1681270496598-13c5365730c8" },
      share: { id: "1424847651672-bf20a4b0982b" },
      closing: { id: "1723744910051-da35a92321af", focus: "45% 45%" },
    },
    challenges: [
      { kind: "rushEvening", icons: [UtensilsCrossed] },
      { kind: "floorPull", icons: [UtensilsCrossed] },
      { kind: "tableMap" },
    ],
    solutions: [
      {
        stage: "call",
        topics: [
          { label: "Date", icon: CalendarDays },
          { label: "Time", icon: Clock },
          { label: "Number of guests", icon: Users },
          { label: "Special requests", icon: Cake },
        ],
        steps: [UtensilsCrossed, Phone, ClipboardList, Armchair],
      },
      { stage: "campaign", page: { heading: "Booking form", fields: [name, "Date", "Number of guests"], action: "Book" }, report: [spend, enquiries, { label: "Bookings", icon: CalendarCheck }], steps: [Megaphone, UtensilsCrossed, Phone, Armchair] },
      {
        stage: "omni",
        shares: [
          { label: "Menu", icon: UtensilsCrossed },
          { label: "Offers", icon: Percent },
          { label: "Timings", icon: Clock },
          { label: "Location pin", icon: CircleParking },
        ],
        captures: [name, number, "Date", "Number of guests"],
        steps: [MessageCircle, Sparkles, ClipboardList, Armchair],
      },
    ],
    addons: [
      { kind: "reminder", icon: Armchair },
      { kind: "feedback", icon: UtensilsCrossed },
      { kind: "invite", icon: UtensilsCrossed },
      { kind: "documents", icon: Cake },
    ],
  },
  "travel-agencies": {
    accent: "cyan",
    emblem: "journey",
    lead: Plane,
    photos: {
      problem: { id: "1567994200289-a98293394b69", focus: "50% 62%" },
      call: { id: "3764486", source: "pexels", focus: "50% 82%" },
      campaign: { id: "1507525428034-b723cf961d3e" },
      share: { id: "1476514525535-07fb3b4ae5f1" },
      closing: { id: "1436491865332-7a61a109cc05", focus: "60% 50%" },
    },
    challenges: [
      { kind: "week", icons: [Plane, Instagram, Compass] },
      { kind: "routeDrafts", icons: [Plane] },
      { kind: "fareShift", icons: [Ticket] },
    ],
    solutions: [
      {
        stage: "call",
        topics: [
          { label: "Destination", icon: MapPin },
          { label: "Dates", icon: CalendarDays },
          { label: "Number of travellers", icon: Users },
          { label: "Budget", icon: Wallet },
        ],
        steps: [Compass, Phone, Target, Plane],
      },
      { stage: "campaign", page: { heading: "Enquiry form", fields: [name, "Destination", "Dates"], action: "Enquire" }, report: [spend, leads, qualified, { label: "Calls booked", icon: CalendarCheck }], steps: [Megaphone, Compass, Sparkles, Plane] },
      {
        stage: "omni",
        shares: [
          { label: "Itineraries", icon: Route },
          { label: "Package brochures", icon: BookOpen },
          { label: "Visa document checklists", icon: ClipboardList },
        ],
        captures: [name, number, "Destination", "Dates", "Budget"],
        steps: [MessageCircle, Sparkles, ClipboardList, Plane],
      },
    ],
    addons: [
      { kind: "documents", icon: Stamp },
      { kind: "payment", icon: Wallet },
      { kind: "reminder", icon: Plane },
      { kind: "reactivate", icon: Palmtree },
    ],
  },
};
