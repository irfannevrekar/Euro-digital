import { ArrowLeft, ArrowRight, Check, PhoneCall, Tag } from "lucide-react";
import Link from "../components/region/Link";
import Breadcrumbs from "../components/Breadcrumbs";
import { phoneTitle } from "../components/industry/phone/headingSize";
import IndustryStory from "../components/industry/IndustryStory";
import VoiceHero from "../voice/VoiceHero";
import { demoFor } from "../voice/config/demos";
import { openBookingModal } from "../constants/booking";
import { getIndustryBySlug } from "../data/industries";
import { industryPaymentPath } from "../utils/industryQuote";

type IndustryDetailPageProps = {
  slug: string;
};

function IndustryDetailPage({ slug }: IndustryDetailPageProps) {
  const industry = getIndustryBySlug(slug);

  if (!industry) return null;
  const demo = demoFor(industry.slug);

  return (
    <div className="bg-white text-slate-900">
      {/* Breadcrumb Bar; on phones only the way back, on the colour of the top section (voice/hero.css) */}
      <div className="jini-bar border-b border-slate-200 bg-slate-50">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-6 py-3 sm:flex-row sm:items-center sm:justify-between md:px-12">
          <Breadcrumbs
            items={[
              { label: "Home", to: "/" },
              { label: "Services", to: "/services" },
              { label: "Industry-Specific AI", to: "/services/industry-specific" },
              { label: industry.title },
            ]}
            compact
            className="max-md:hidden"
          />
          <Link
            to="/services/industry-specific"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 transition-colors hover:text-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-600 rounded"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            All industries
          </Link>
        </div>
      </div>

      {/* Hero Section */}
      <section className="jini-hero">
        <div data-agent-id="overview" className="jini-layout">
          <div className="jini-words">
            <p className="jini-badge mb-4 inline-flex w-fit items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-400/10 px-4 py-1.5 text-xs font-bold uppercase tracking-[0.18em] text-cyan-300">
              {industry.badge}
            </p>
            <h1 style={phoneTitle(industry.heroTitle)} className="ph-title text-balance text-3xl font-bold leading-[1.18] tracking-tight text-white md:text-[2.75rem] min-[75rem]:max-[90rem]:text-[2.5rem]">
              {industry.heroTitle}
            </h1>
            <p className="jini-about mt-4 max-w-2xl text-pretty min-[75rem]:pr-7 text-base leading-7 text-slate-300 md:text-lg md:leading-8 min-[75rem]:max-[90rem]:text-base min-[75rem]:max-[90rem]:leading-7">
              {industry.heroDescription}
            </p>

            <ul className="mt-6 min-[75rem]:max-[90rem]:mt-5 flex flex-wrap gap-2.5 max-md:order-last min-[75rem]:max-[90rem]:gap-2">
              {industry.heroHighlights.map((highlight) => (
                <li
                  key={highlight}
                  className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-sm font-medium text-slate-100 min-[75rem]:max-[90rem]:gap-1.5 min-[75rem]:max-[90rem]:px-3 min-[75rem]:max-[90rem]:text-[13px]"
                >
                  <Check className="h-4 w-4 text-cyan-400" aria-hidden="true" />
                  {highlight}
                </li>
              ))}
            </ul>

            {/* On phones "Book a demo" stands under the messages to EuroJini (VoiceHero). */}
            <div className="jini-links mt-7 flex flex-wrap items-center gap-3 min-[75rem]:gap-2.5 min-[75rem]:max-[90rem]:gap-2 min-[75rem]:max-[90rem]:mt-6">
              <button
                type="button"
                onClick={openBookingModal}
                className={`${demo ? "max-md:hidden " : ""}touch-target touch-feedback inline-flex items-center gap-2 rounded-lg bg-cyan-400 px-5 min-[75rem]:px-4 min-[75rem]:max-[90rem]:px-3 py-3 font-semibold text-slate-950 transition-colors hover:bg-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b1538] cursor-pointer`}
              >
                Book a demo
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              {/* The industry's payment page, where the prices are. */}
              <Link
                to={industryPaymentPath(industry.slug)}
                data-testid="industry-pricing-link"
                className="touch-target inline-flex items-center gap-2 rounded-lg border border-cyan-300/60 px-4 min-[75rem]:max-[90rem]:px-3 py-3 font-semibold text-cyan-200 transition-colors hover:bg-cyan-400/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
              >
                <Tag className="h-4 w-4" aria-hidden="true" />
                View pricing
              </Link>
              <a
                href="#solutions-in-detail"
                className="touch-target inline-flex items-center gap-2 rounded-lg border border-white/25 px-4 min-[75rem]:max-[90rem]:px-3 py-3 font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
              >
                Explore solutions
              </a>
            </div>
          </div>

          {/* Industries with a live voice demo (voice/config/demos.ts) have EuroJini here; the others show a sample call. */}
          {demo ? (
            <VoiceHero demo={demo} />
          ) : (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-cyan-50 text-cyan-700">
                  <PhoneCall className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-bold text-slate-900">AI agent</p>
                  <p className="text-xs text-slate-500">{industry.sampleCall.subtitle}</p>
                </div>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                Sample call
              </span>
            </div>

            <div className="mt-5 space-y-3">
              {industry.sampleCall.messages.map((message, index) => (
                <div
                  key={`${message.sender}-${index}`}
                  className={`flex ${message.sender === "user" ? "justify-end" : "justify-start"}`}
                >
                  <p
                    className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-6 ${
                      message.sender === "user"
                        ? "border border-slate-200 bg-white text-slate-800 shadow-sm"
                        : "bg-slate-100 text-slate-800"
                    }`}
                  >
                    {message.text}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-5 flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-800">
              <Check className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              {industry.sampleCall.outcome}
            </div>
          </div>
          )}
        </div>
      </section>

      <IndustryStory industry={industry} />
    </div>
  );
}

export default IndustryDetailPage;
