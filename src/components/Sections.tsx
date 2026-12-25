import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  Bot,
  Building2,
  CalendarCheck,
  ContactRound,
  HeartHandshake,
  LayoutGrid,
  Megaphone,
  MessageCircle,
  PanelsTopLeft,
  Pause,
  PhoneCall,
  Play,
  Puzzle,
  TrendingUp,
  Users,
  Workflow,
  Zap,
} from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type ElementType, type PointerEvent as ReactPointerEvent } from "react";
import BunnyStreamPlayer from "./BunnyStreamPlayer";
import TestimonialsSection from "./TestimonialsSection";
import { phoneTitle } from "./industry/phone/headingSize";
import PhoneActions from "./phone/PhoneActions";
import PhoneMore from "./phone/PhoneMore";
import PhoneRow from "./phone/PhoneRow";
import SmallPicture from "./phone/SmallPicture";
import { isBunnyStreamUrl } from "../utils/bunnyStream";
import { SERVICE_BOOKING_URLS } from "../constants/booking";
import { industries, industryPath } from "../data/industries";
import { solutionGroups } from "../data/solutions";

interface Card {
  title: string;
  desc: string;
  highlight: string;
  category: "growth" | "engagement" | "automation";
  video?: string;
  /** On phones, how far to zoom in on the still picture of the video, and from where, so no black bar or half subtitle shows. */
  still?: { zoom: number; from: string };
  image?: string;
  link: string;
  bookingUrl?: string;
  details: string[];
  icon: typeof Workflow;
}

const withoutBars = { zoom: 1.2, from: "center" };

const serviceDescriptions = new Map(
  solutionGroups.flatMap((group) =>
    group.services.map((service) => [service.title, service.description]),
  ),
);

const getServiceDescription = (title: string) => serviceDescriptions.get(title) ?? "";
const detailIcons = [Zap, Users, TrendingUp] as const;
const categoryPillStyles = {
  growth: {
    label: "Growth",
    icon: TrendingUp,
    className: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  },
  engagement: {
    label: "Engagement",
    icon: MessageCircle,
    className: "bg-violet-50 text-violet-700 ring-violet-200",
  },
  automation: {
    label: "Automation",
    icon: Workflow,
    className: "bg-cyan-50 text-cyan-700 ring-cyan-200",
  },
} as const;

function HoverProximityText({
  text,
  as: TextElement = "h2",
  className = "text-3xl font-semibold text-balance md:text-[3.25rem] lg:text-[3.5rem]",
  baseColor = "var(--text-primary)",
  hoverColor = "var(--primary-blue)",
  highlight,
}: {
  text: string;
  as?: ElementType;
  className?: string;
  baseColor?: string;
  hoverColor?: string;
  highlight?: string;
}) {
  const headingRef = useRef<HTMLElement>(null);
  const pendingPointerRef = useRef<{ x: number; y: number } | null>(null);
  const frameRef = useRef<number | null>(null);
  const [strengths, setStrengths] = useState<number[]>([]);

  const handlePointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    pendingPointerRef.current = { x: event.clientX, y: event.clientY };
    if (frameRef.current !== null) return;

    frameRef.current = window.requestAnimationFrame(() => {
      const pointer = pendingPointerRef.current;
      const heading = headingRef.current;
      if (!pointer || !heading) {
        frameRef.current = null;
        return;
      }

      const radius = 125;
      const nextStrengths = Array.from(heading.querySelectorAll<HTMLElement>("[data-hover-letter]"), (letter) => {
        const rect = letter.getBoundingClientRect();
        const distance = Math.hypot(pointer.x - (rect.left + rect.width / 2), pointer.y - (rect.top + rect.height / 2));
        return Math.max(0, 1 - distance / radius) ** 1.5;
      });
      setStrengths(nextStrengths);
      frameRef.current = null;
    });
  };

  useEffect(() => () => {
    if (frameRef.current !== null) window.cancelAnimationFrame(frameRef.current);
  }, []);

  const characters = Array.from(text);
  const highlightStart = highlight ? Array.from(text.slice(0, text.indexOf(highlight))).length : -1;
  const highlightEnd = highlightStart >= 0 ? highlightStart + Array.from(highlight ?? "").length : -1;

  return (
    <TextElement
      ref={headingRef}
      className={className}
      style={{ ...(TextElement === "h1" && phoneTitle(text)), color: baseColor }}
      aria-label={text}
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setStrengths([])}
    >
      {characters.map((character, index) => {
        const strength = strengths[index] ?? 0;
        const letter = (
          <span
            key={index}
            data-hover-letter
            aria-hidden="true"
            className="transition-colors duration-100 motion-reduce:transition-none"
            style={strength > 0 ? { color: `color-mix(in srgb, ${hoverColor} ${Math.round(strength * 100)}%, ${baseColor})` } : undefined}
          >
            {character}
          </span>
        );
        return highlightStart >= 0 && index >= highlightStart && index < highlightEnd
          ? <strong key={index} className="font-semibold text-[var(--primary-green-darker)]">{letter}</strong>
          : letter;
      })}
    </TextElement>
  );
}

const cards: Card[] = [
  {
    title: "AI Business Automation",
    category: "automation",
    desc: getServiceDescription("AI Business Automation"),
    highlight: "AI agents specific to your industry",
    video:
      "https://player.mediadelivery.net/play/661416/aba8e1cb-c5df-4c8e-8d47-a8bf6d066411",
    still: { zoom: 1.27, from: "top" },
    link: "/services/ai-business-automation",
    bookingUrl: SERVICE_BOOKING_URLS.aiBusinessAutomation,
    details: ["Lead routing", "Connected CRM and ERP workflows"],
    icon: Workflow,
  },
  {
    title: "AI Business Promotion",
    category: "growth",
    desc: getServiceDescription("AI Business Promotion"),
    highlight: "professional-quality ads",
    video:
      "https://player.mediadelivery.net/play/661416/02126d15-3c9d-4d94-a8ac-1d8bbc37332e",
    link: "/services/ai-business-promotion",
    bookingUrl: SERVICE_BOOKING_URLS.aiBusinessPromotion,
    details: ["AI-generated campaigns", "Audience-ready creative"],
    icon: Megaphone,
  },
  {
    title: "AI Agent Talk Time",
    category: "engagement",
    desc: getServiceDescription("AI Agent Talk Time"),
    highlight: "Uninterrupted voice agents",
    image: "/backgroundImages/ai_automation.png",
    link: "/services/ai-agent-talk-time",
    details: ["Inbound and outbound calls", "Lead qualification"],
    icon: PhoneCall,
  },
  {
    title: "AI Automated Chatbot",
    category: "engagement",
    desc: getServiceDescription("AI Automated Chatbot"),
    highlight: "live on your website and social channels",
    video:
      "https://player.mediadelivery.net/play/661416/c564b724-82f9-4426-b62e-079b3a1b8fb4",
    still: { zoom: 1.2, from: "top left" },
    link: "/services/ai-automated-chatbot",
    bookingUrl: SERVICE_BOOKING_URLS.aiAutomatedChatbot,
    details: ["Website and social chat", "FAQ and support flows"],
    icon: Bot,
  },
  {
    title: "AI Add-on Services",
    category: "automation",
    desc: getServiceDescription("AI Add-on Services"),
    highlight: "Tailor-made add-ons",
    video:
      "https://player.mediadelivery.net/play/661416/0547118b-9fd8-4aae-864f-77f5f0690710",
    still: { zoom: 1.4, from: "30% top" },
    link: "/services/ai-addon-services",
    bookingUrl: SERVICE_BOOKING_URLS.aiAddon,
    details: ["Custom system integrations", "Intelligent decision support"],
    icon: Puzzle,
  },
  {
    title: "Industry-Specific AI",
    category: "automation",
    desc: getServiceDescription("Industry-Specific AI"),
    highlight: "Every industry works differently",
    video:
      "https://player.mediadelivery.net/play/661416/78158008-7515-443f-a183-a54a8d3b3a3f",
    still: withoutBars,
    link: "/services/industry-specific",
    details: ["Industry-tailored workflows", "Purpose-built use cases"],
    icon: Building2,
  },
  {
    title: "AI Website Builder",
    category: "growth",
    desc: getServiceDescription("AI Website Builder"),
    highlight: "professional-quality corporate websites and apps",
    video:
      "https://player.mediadelivery.net/play/661416/2fbe2f5c-3f7c-4ebd-8121-5312b7173497",
    still: withoutBars,
    link: "/products/website-builder",
    bookingUrl: SERVICE_BOOKING_URLS.aiWebsiteBuilder,
    details: ["Conversion-ready websites", "AI-assisted content", "Mobile-first experiences"],
    icon: PanelsTopLeft,
  },
  {
    title: "ED-CRM",
    category: "growth",
    desc: getServiceDescription("ED-CRM"),
    highlight: "Leads flow in from every channel into one system",
    video:
      "https://player.mediadelivery.net/play/667434/9498cecf-b56b-403f-a713-3551b8f7cf8c",
    still: withoutBars,
    link: "/products/edcrm",
    bookingUrl: SERVICE_BOOKING_URLS.edCrm,
    details: ["One lead pipeline", "Sales visibility"],
    icon: ContactRound,
  },
  {
    title: "Emotion AI",
    category: "engagement",
    desc: getServiceDescription("Emotion AI"),
    highlight: "tone and sentiment",
    video:
      "https://player.mediadelivery.net/play/661416/63fe6a94-5414-484c-b852-3c38c580a74f",
    still: withoutBars,
    link: "/products/emotionai",
    bookingUrl: SERVICE_BOOKING_URLS.emotionAi,
    details: ["Tone-aware conversations", "Customer sentiment insights"],
    icon: HeartHandshake,
  },
  {
    title: "WhatsApp Business API",
    category: "growth",
    desc: getServiceDescription("WhatsApp Business API"),
    highlight: "a full business workflow",
    video:
      "https://player.mediadelivery.net/play/661416/6a61d538-971f-4b67-898e-708a8dfa12ab",
    still: withoutBars,
    link: "https://edcrm.ai/",
    bookingUrl: SERVICE_BOOKING_URLS.whatsappApi,
    details: ["WhatsApp storefronts", "Payment and enquiry flows", "Automated follow-up"],
    icon: MessageCircle,
  },
];

/*
const serviceGroups = [
  {
    id: "growth" as const,
    title: "Digital Marketing and Promotions",
    path: "/solutions/digital-marketing-and-promotions",
    description:
      "Bring campaigns, websites, CRM, and WhatsApp follow-up into one practical customer acquisition system.",
  },
  {
    id: "engagement" as const,
    title: "AI Customer Engagement",
    path: "/solutions/ai-customer-engagement",
    description:
      "Give customers faster, more consistent help across phone, chat, and messaging channels.",
  },
  {
    id: "automation" as const,
    title: "AI Business Automation",
    path: "/solutions/ai-business-automation",
    description:
      "Reduce repetitive work and connect the processes your team relies on every day.",
  },
];
*/

// execSteps removed — it was unused and caused a TypeScript compile error

interface SectionsProps {
  onBookDemo: (bookingUrl?: string) => void;
}

function Sections({ onBookDemo }: SectionsProps) {
  const [activeCategory, setActiveCategory] = useState<Card["category"] | "all">("all");
  const [currentlyPlayingIndex, setCurrentlyPlayingIndex] = useState<
    number | null
  >(null);
  const [bufferingVideoIndex, setBufferingVideoIndex] = useState<number | null>(
    null,
  );
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);

  const warmVideo = (index: number) => {
    const video = videoRefs.current[index];
    if (!video) return;

    if (video.preload !== "auto") {
      video.preload = "auto";
      video.load();
    }
  };

  const pauseAllVideos = () => {
    videoRefs.current.forEach((video) => {
      if (video && !video.paused) {
        video.pause();
      }
    });
  };

  const selectCategory = (category: Card["category"] | "all") => {
    pauseAllVideos();
    setCurrentlyPlayingIndex(null);
    setBufferingVideoIndex(null);
    setActiveCategory(category);
  };

  const visibleCards = activeCategory === "all"
    ? cards
    : cards.filter((card) => card.category === activeCategory);

  const handleBunnyVideoActivate = (index: number) => {
    pauseAllVideos();
    setCurrentlyPlayingIndex(index);
    setBufferingVideoIndex(index);
  };

  const handleBunnyVideoDeactivate = (index: number) => {
    if (currentlyPlayingIndex === index) {
      setCurrentlyPlayingIndex(null);
    }
    if (bufferingVideoIndex === index) {
      setBufferingVideoIndex(null);
    }
  };

  const handleVideoPlay = (index: number) => {
    const video = videoRefs.current[index];
    if (!video) return;

    // If this video is currently playing, just pause it
    if (currentlyPlayingIndex === index && !video.paused) {
      video.pause();
      setCurrentlyPlayingIndex(null);
      setBufferingVideoIndex(null);
    } else {
      // Pause all videos first, then play the selected one
      pauseAllVideos();
      warmVideo(index);
      video.muted = false;
      setBufferingVideoIndex(index);
      video
        .play()
        .then(() => {
          setCurrentlyPlayingIndex(index);
        })
        .catch((error) => {
          console.error("Video playback failed:", error);
          setBufferingVideoIndex(null);
        });
    }
  };

  const handleVideoHoverStart = (index: number) => {
    const video = videoRefs.current[index];
    if (!video || !video.paused) return;

    pauseAllVideos();
    warmVideo(index);
    video.muted = true;
    setBufferingVideoIndex(index);
    video.play().catch(() => setBufferingVideoIndex(null));
  };

  const handleVideoHoverEnd = (index: number) => {
    const video = videoRefs.current[index];
    if (video && !video.paused) video.pause();
    setCurrentlyPlayingIndex((playingIndex) => playingIndex === index ? null : playingIndex);
    setBufferingVideoIndex((loadingIndex) => loadingIndex === index ? null : loadingIndex);
  };

  return (
    <div className="bg-[#0b1538] text-white">
      {/* Overview Section - Kept as is */}
      <section className="bg-white" style={{ color: "var(--primary-navy)" }}>
        {/* ... (Overview content) */}
      </section>

      {/* Services grouped by customer outcome and business role */}
      <section
        id="services"
        className="bg-white pt-20 pb-0 max-md:pt-8 md:pt-16 md:pb-0 scroll-mt-32"
        style={{ color: "var(--primary-navy)" }}
      >
        <div className="ph-gutter ph-head max-w-7xl mx-auto px-6 md:px-12 space-y-6 text-center mb-14 md:mb-20">
          <HoverProximityText
            as="h1"
            text="Best AI Automation Company in the UAE for Enterprises"
            className="ph-title text-3xl font-semibold text-balance md:text-[3.25rem] lg:text-[3.5rem]"
          />
          <HoverProximityText
            as="p"
            text="Euro Digital Technologies is one of the leading AI Automation Companies based in Abu Dhabi, UAE, offering end-to-end AI Business Automation solutions for various industries, including real estate, healthcare, consultancy firms, SaaS companies, insurance companies, BFSI, solar companies, digital marketing, ecommerce businesses, education, law firms and many more."
            className="ph-text text-lg md:text-[23px] max-w-5xl mx-auto leading-relaxed"
            baseColor="var(--text-secondary)"
            hoverColor="var(--primary-green-darker)"
          />
          <HoverProximityText
            as="p"
            text="Euro Digital is your one-stop AI Business Solutions Company in the UAE, helping you manage your business with result-oriented services like AI automated chatbots and AI agent talk time, 100% customized to your business needs."
            className="ph-text text-lg md:text-[23px] max-w-5xl mx-auto leading-relaxed"
            baseColor="var(--text-secondary)"
            hoverColor="var(--primary-green-darker)"
          />
        </div>

        <PhoneActions booking="Book Demo" second={{ label: "Contact Us", to: "/contact" }} />

        <div className="ph-gutter mx-auto max-w-7xl space-y-10 px-6 max-md:space-y-8 md:px-12">
          <div className="ph-chips relative z-10 flex flex-wrap items-center justify-center gap-2" aria-label="Filter services by category">
            {([
              { id: "all", label: "All services", icon: LayoutGrid },
              { id: "growth", label: "Growth", icon: TrendingUp },
              { id: "engagement", label: "Engagement", icon: MessageCircle },
              { id: "automation", label: "Automation", icon: Workflow },
            ] as const).map(({ id, label, icon: CategoryIcon }) => {
              const count = id === "all" ? cards.length : cards.filter((card) => card.category === id).length;
              const isActive = activeCategory === id;

              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => selectCategory(id)}
                  aria-pressed={isActive}
                  aria-label={`${label}, ${count} services`}
                  className={`group touch-target touch-feedback inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition-all duration-200 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 focus-visible:ring-offset-2 ${
                    isActive
                      ? "border-slate-900 bg-slate-900 text-white shadow-md"
                      : "border-slate-200 bg-white text-slate-600 hover:border-cyan-300 hover:bg-cyan-50 hover:text-cyan-800"
                  }`}
                >
                  <CategoryIcon className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                  <span>{label}</span>
                  <span className={`max-w-0 scale-75 overflow-hidden whitespace-nowrap rounded-full px-0 py-0.5 text-xs opacity-0 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:max-w-10 group-hover:scale-100 group-hover:px-2 group-hover:opacity-100 group-focus-visible:max-w-10 group-focus-visible:scale-100 group-focus-visible:px-2 group-focus-visible:opacity-100 motion-reduce:transition-none ${isActive ? "bg-white/15 text-white" : "bg-slate-100 text-slate-500"}`} aria-hidden="true">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <PhoneRow label="Services" showing={activeCategory} className="grid items-stretch gap-6 md:grid-cols-2 md:gap-8" aria-live="polite">
            {visibleCards.map((card, cardIndex) => {
                  const index = cards.indexOf(card);
                  const isPlaying = currentlyPlayingIndex === index;
                  const isBuffering = bufferingVideoIndex === index;
                  const ServiceIcon = card.icon;
                  const category = categoryPillStyles[card.category];
                  const CategoryIcon = category.icon;

                  return (
              <div
                key={card.title}
                className={`ph-card ph-service service-card-enter theme-card group relative flex h-full flex-col overflow-hidden rounded-[1.75rem] border border-slate-200/90 p-2 shadow-[0_12px_34px_rgba(15,31,56,0.06)] transition-[background-color,background-image,border-color,box-shadow] duration-300 hover:border-cyan-300 hover:shadow-[0_18px_44px_rgba(15,31,56,0.11)] focus-within:ring-2 focus-within:ring-cyan-400 focus-within:ring-offset-2 md:min-h-[41rem] ${card.title === "AI Automated Chatbot" ? "bg-slate-50/70 hover:bg-slate-100/70 focus-within:bg-slate-100/70" : "bg-gradient-to-br from-white via-white to-cyan-50/40 hover:from-cyan-50/40 hover:via-white hover:to-sky-50/70 focus-within:from-cyan-50/40 focus-within:via-white focus-within:to-sky-50/70"}`}
                style={{ animationDelay: `${(cardIndex % 2) * 60}ms` }}
              >
                {/* Media Area: Supports both Images and Videos */}
                <div
                  data-playing={isPlaying || undefined}
                  className="ph-service-media relative h-64 w-full shrink-0 overflow-hidden rounded-t-[1.1875rem] rounded-b-none bg-slate-100 ring-1 ring-inset ring-slate-900/10 md:h-72"
                  style={card.still && ({ "--ph-zoom": card.still.zoom, "--ph-from": card.still.from } as CSSProperties)}
                  onPointerEnter={(event) => {
                    if (event.pointerType === "mouse" && card.video && !isBunnyStreamUrl(card.video)) {
                      handleVideoHoverStart(index);
                    }
                  }}
                  onPointerLeave={(event) => {
                    if (event.pointerType === "mouse" && card.video && !isBunnyStreamUrl(card.video)) {
                      handleVideoHoverEnd(index);
                    }
                  }}
                >
                  {card.video ? (
                    isBunnyStreamUrl(card.video) ? (
                      <BunnyStreamPlayer
                        sourceUrl={card.video}
                        title={card.title}
                        playOnHover
                        className="h-full rounded-xl"
                        aspectClassName="h-full min-h-0"
                        isActive={
                          currentlyPlayingIndex === null ||
                          currentlyPlayingIndex === index
                        }
                        onActivate={() => handleBunnyVideoActivate(index)}
                        onDeactivate={() => handleBunnyVideoDeactivate(index)}
                      />
                    ) : (
                      <>
                        <video
                          ref={(el) => {
                            videoRefs.current[index] = el;
                          }}
                          src={card.video}
                          muted
                          playsInline
                          preload={
                            isPlaying || isBuffering ? "auto" : "metadata"
                          }
                          className="relative z-10 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.025]"
                          onMouseEnter={() => warmVideo(index)}
                          onTouchStart={() => warmVideo(index)}
                          onCanPlay={() => {
                            if (bufferingVideoIndex === index) {
                              setBufferingVideoIndex(null);
                            }
                          }}
                          onPlaying={() => {
                            setCurrentlyPlayingIndex(index);
                            setBufferingVideoIndex(null);
                          }}
                          onWaiting={() => setBufferingVideoIndex(index)}
                          onStalled={() => setBufferingVideoIndex(index)}
                          onEnded={() => {
                            setCurrentlyPlayingIndex(null);
                            setBufferingVideoIndex(null);
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => handleVideoPlay(index)}
                          disabled={isBuffering}
                          aria-label={`${isPlaying ? "Pause" : "Play"} ${card.title} video`}
                          aria-pressed={isPlaying}
                  className="touch-feedback group/play absolute inset-0 z-20 flex cursor-pointer items-center justify-center bg-black/10 transition-all duration-300 hover:bg-black/30 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-cyan-300 disabled:cursor-wait"
                        >
                          <span className="flex h-16 w-16 items-center justify-center rounded-full border border-white/45 bg-slate-950/40 text-white shadow-lg backdrop-blur-md transition duration-200 group-hover/play:scale-110 group-active/play:scale-95">
                            {isBuffering ? (
                              <span className="h-9 w-9 animate-spin rounded-full border-4 border-white/35 border-t-white" />
                            ) : isPlaying ? (
                              <Pause className="h-8 w-8 fill-white" aria-hidden="true" />
                            ) : (
                              <Play className="ml-1 h-8 w-8 fill-white" aria-hidden="true" />
                            )}
                          </span>
                        </button>
                      </>
                    )
                  ) : card.image ? (
                    <img
                      src={card.image}
                      alt={card.title}
                      className="h-full w-full object-cover"
                      loading="lazy"
                      decoding="async"
                      sizes="(min-width: 768px) 50vw, 100vw"
                    />
                  ) : null}
                  <div className="ph-service-shade pointer-events-none absolute inset-0 z-10 bg-gradient-to-t from-slate-950/45 via-transparent to-slate-950/5" />
                  {card.video && !isPlaying && (
                    <div className="ph-service-watch pointer-events-none absolute bottom-3 left-3 z-20 inline-flex items-center gap-2 rounded-full border border-white/25 bg-slate-950/45 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-white shadow-lg backdrop-blur-md">
                      <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                      Watch overview
                    </div>
                  )}
                </div>

                {/* Content Area: flex-grow ensures this fills space to push buttons down */}
                <div className="ph-service-body flex flex-grow flex-col px-1 pb-1 pt-4 md:px-2 md:pt-5">
                  <h4
                    className="ph-service-title theme-card-heading mb-4 flex items-center justify-between gap-3 text-2xl font-bold leading-tight tracking-[-0.025em] text-balance md:mb-5 md:text-[1.7rem]"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-50 to-sky-100 text-cyan-700 shadow-sm ring-1 ring-inset ring-cyan-200/70 transition duration-300 group-hover:scale-105 group-hover:shadow-md">
                        <ServiceIcon className="h-5 w-5" strokeWidth={2.2} aria-hidden="true" />
                      </span>
                      <span>{card.title}</span>
                    </span>
                    <img
                      src="/logo/logo.svg"
                      alt="Euro Digital Technologies"
                      className="h-7 w-[4.7rem] shrink-0 object-contain object-right max-md:hidden"
                      loading="lazy"
                    />
                  </h4>

                  {/* Description area */}
                  <div className="ph-service-words -mx-3 flex items-center border-y border-slate-200/80 bg-slate-50/70 px-3 md:-mx-4 md:min-h-40 md:px-4">
                    <HoverProximityText
                      as="p"
                      text={card.desc}
                      highlight={card.highlight}
                      className="ph-service-text theme-card-description theme-card-copy min-h-0 py-2 text-justify text-[0.98rem] leading-7 md:min-h-[7rem]"
                      baseColor="var(--text-secondary)"
                      hoverColor="var(--primary-green-darker)"
                    />
                  </div>

                  <div
                    className={`ph-service-details -mx-1 grid grid-cols-1 divide-y divide-slate-300 border border-slate-300 bg-slate-100 sm:min-h-20 sm:items-stretch md:-mx-2 ${card.details.length === 2 ? "sm:grid-cols-2 sm:divide-x-2 sm:divide-y-0" : "sm:grid-cols-3 sm:divide-x-2 sm:divide-y-0"}`}
                  >
                    {card.details.map((detail, detailIndex) => {
                      const DetailIcon = detailIcons[detailIndex % detailIcons.length];

                      return (
                        <div
                          key={detail}
                          className="flex min-h-10 items-center justify-center gap-2 px-3 py-2 text-center text-sm font-medium leading-5 text-slate-700"
                        >
                          <span className="theme-card-detail inline-flex shrink-0">
                            <DetailIcon
                              className={`h-4 w-4 text-cyan-700 ${DetailIcon === Zap ? "feature-icon-zap" : DetailIcon === Users ? "feature-icon-users" : ""}`}
                              strokeWidth={2.2}
                              aria-hidden="true"
                            />
                          </span>
                          <span>{detail}</span>
                        </div>
                      );
                    })}
                  </div>

                  <PhoneMore about={card.title}>
                    <img src="/logo/logo.svg" alt="Euro Digital Technologies" loading="lazy" />
                  </PhoneMore>

                  <div className="ph-service-buttons theme-card-divider relative mt-auto flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                    <Link
                      to={card.link}
                      className="service-card-cta service-card-cta--learn touch-target touch-feedback theme-card-primary-action group/learn inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-2xl border border-[var(--primary-blue-dark)] bg-[var(--primary-blue)] px-4 text-sm font-bold text-white transition-colors duration-200 hover:border-[var(--primary-blue-dark)] hover:bg-[var(--primary-blue-dark)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-blue)] focus-visible:ring-offset-2"
                    >
                      <span className="service-card-cta__content" aria-hidden="true">
                        Learn More
                        <ArrowUpRight className="h-4 w-4" />
                      </span>
                      <span className="sr-only"> about {card.title}</span>
                    </Link>
                    <span
                      className={`theme-card-category max-md:hidden absolute left-1/2 inline-flex h-8 max-w-0 -translate-x-1/2 shrink-0 items-center gap-1.5 overflow-hidden whitespace-nowrap rounded-full px-0 text-[10px] font-extrabold uppercase tracking-[0.16em] opacity-0 ring-1 ring-inset transition-[max-width,padding,opacity] duration-300 ease-out group-hover:max-w-36 group-hover:px-3 group-hover:opacity-100 group-focus-within:max-w-36 group-focus-within:px-3 group-focus-within:opacity-100 motion-reduce:transition-none ${category.className}`}
                      aria-hidden="true"
                    >
                      <CategoryIcon className="h-3 w-3 shrink-0" strokeWidth={2.4} aria-hidden="true" />
                      {category.label}
                    </span>
                    <button
                        type="button"
                        onClick={() => onBookDemo(card.bookingUrl)}
                        className="service-card-cta service-card-cta--demo touch-target touch-feedback ml-auto inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-2xl border border-[var(--primary-green-darker)] bg-[var(--primary-green-dark)] px-4 text-sm font-bold text-white transition-colors duration-200 hover:border-[var(--primary-green-darker)] hover:bg-[var(--primary-green-darker)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary-green)] focus-visible:ring-offset-2"
                    >
                      <span className="service-card-cta__content" aria-hidden="true">
                        <CalendarCheck className="h-4 w-4" aria-hidden="true" />
                        Book Demo
                      </span>
                    </button>
                  </div>
                </div>
            </div>
                );
              })}
          </PhoneRow>
          <div
            className="ph-together mx-auto max-w-5xl rounded-3xl px-6 py-10 text-center shadow-[0_18px_50px_rgba(15,31,56,0.16)] md:px-12 md:py-14"
            style={{ backgroundColor: "var(--primary-navy)" }}
          >
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-cyan-300/30 bg-cyan-300/10 px-4 py-2 text-sm font-bold uppercase tracking-[0.18em] text-cyan-200 max-md:mb-4 max-md:px-3.5 max-md:py-1.5 max-md:text-xs max-md:tracking-[0.1em]">
              <span className="h-2 w-2 rounded-full bg-cyan-300 shadow-[0_0_12px_rgba(103,232,249,0.9)]" />
              Built to work together
            </div>
            <h3 className="ph-title mx-auto max-w-none text-3xl font-semibold leading-tight text-white md:whitespace-nowrap md:text-4xl lg:text-5xl" style={phoneTitle("End-to-End AI Business Automation")}>
              End-to-End AI Business Automation
            </h3>
            <p className="ph-text mx-auto mt-6 max-w-4xl text-lg font-medium leading-8 text-white md:text-xl md:leading-9">
              Every one of these solutions works together. Contact us today,
              and we&apos;ll design a solution tailor-made for you.
            </p>
            <Link
              to="/contact"
                  className="ph-button touch-target touch-feedback mt-8 inline-flex items-center justify-center rounded-lg px-6 py-3 text-sm font-semibold text-black transition-transform hover:-translate-y-0.5"
              style={{ backgroundColor: "var(--primary-blue-light)" }}
            >
              Contact Us
            </Link>
          </div>
        </div>
      </section>

      {/* Industry specific AI use cases - UPDATED FOR CONSISTENCY */}
      <section
        className="ph-section bg-white py-20 max-md:[--ph-bleed:0px] md:py-20"
        style={{ color: "var(--primary-navy)" }}
      >
        <div className="ph-gutter ph-head max-w-7xl mx-auto px-6 md:px-12 space-y-6 text-center mb-14 md:mb-20">
          <h2
            className="ph-title text-4xl md:text-6xl lg:text-6xl font-semibold text-balance"
            style={{ ...phoneTitle("AI Business Automation Solution for Industry-Specific AI Use Cases"), color: "var(--text-primary)" }}
          >
            AI Business Automation Solution for Industry-Specific AI Use Cases
          </h2>
          <p
            className="ph-text text-base md:text-[19px] max-w-4xl mx-auto leading-relaxed"
            style={{ color: "var(--text-secondary)" }}
          >
            As one of the leading AI Business Automation Companies in the UAE, we have delivered proven, practical and measurable impact across different business domains.
          </p>
        </div>

        <PhoneRow label="Industries" stacked className="mx-auto grid max-w-7xl gap-6 px-6 md:grid-cols-3 md:gap-8 md:px-12">
          {industries.map((industry) => (
            <div
              key={industry.title}
              className="ph-photo theme-card group flex h-full flex-col overflow-hidden rounded-[1.5rem] border border-slate-200/90 bg-white shadow-[0_12px_34px_rgba(15,31,56,0.07)] transition-all duration-300 hover:-translate-y-1 hover:border-cyan-200 hover:shadow-[0_22px_50px_rgba(15,31,56,0.14)]"
              style={{
                color: "var(--primary-navy)",
              }}
            >
              <div className="ph-photo-part relative h-56 shrink-0 overflow-hidden md:h-64">
                <SmallPicture src={industry.image}>
                  <img
                    src={industry.image}
                    alt={industry.title}
                    className="h-full w-full object-cover"
                    loading="lazy"
                    decoding="async"
                    sizes="(min-width: 768px) 33vw, 100vw"
                  />
                </SmallPicture>
                <div className="absolute inset-0 bg-slate-950/10 transition-colors duration-300 group-hover:bg-slate-950/20 max-md:hidden" />
                <span className="absolute left-4 top-4 rounded-full border border-white/60 bg-white/90 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.16em] text-slate-800 shadow-sm backdrop-blur-sm max-md:hidden">
                  Industry solution
                </span>
              </div>
              <div
                className="ph-photo-part flex flex-grow flex-col px-6 pb-6 pt-6 md:px-7 md:pb-7"
              >
                <div className="mb-4 h-1 w-10 rounded-full bg-cyan-400 transition-all duration-300 group-hover:w-16 max-md:hidden" />
                <h3 className="theme-card-heading text-xl font-bold leading-snug tracking-[-0.02em] md:text-2xl">
                  {industry.title}
                </h3>
                <p
                  className="theme-card-copy mt-3 flex-grow text-sm leading-6"
                >
                  {industry.homeDescription}
                </p>
                <Link
                  to={industryPath(industry.slug)}
                  className="touch-target touch-feedback mt-6 inline-flex w-fit items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-800 transition-all hover:-translate-y-0.5 hover:border-cyan-300 hover:bg-cyan-50 hover:text-cyan-700"
                >
                  Learn More
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          ))}
        </PhoneRow>
      </section>

      <TestimonialsSection />

    </div>
  );
}

export default Sections;
