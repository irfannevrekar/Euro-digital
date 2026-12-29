import { ArrowLeft, ArrowRight, Check, PhoneCall, Tag } from "lucide-react";
import { Link } from "react-router-dom";
import Breadcrumbs from "../components/Breadcrumbs";
import IndustryStory from "../components/industry/IndustryStory";
import VoiceLiveCard from "../voice/VoiceLiveCard";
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
      {/* Breadcrumb Bar */}
      <div className="border-b border-slate-200 bg-slate-50">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-6 py-3 sm:flex-row sm:items-center sm:justify-between md:px-12">
          <Breadcrumbs
            items={[
              { label: "Home", to: "/" },
              { label: "Services", to: "/services" },
              { label: "Industry-Specific AI", to: "/services/industry-specific" },
              { label: industry.title },
            ]}
            compact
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
      <section className="relative overflow-hidden bg-[#0b1538] py-16 text-white md:py-24">
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-cyan-500/15 blur-3xl"
          aria-hidden="true"
        />
        <div data-agent-id="overview" className="relative mx-auto grid max-w-7xl items-center gap-12 px-6 lg:grid-cols-[1.15fr_0.85fr] md:px-12">
          <div>
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-400/10 px-4 py-1.5 text-xs font-bold uppercase tracking-[0.18em] text-cyan-300">
              {industry.badge}
            </p>
            <h1 className="text-3xl font-bold leading-tight tracking-tight text-white md:text-5xl">
              {industry.heroTitle}
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-8 text-slate-300 md:text-xl">
              {industry.heroDescription}
            </p>

            <ul className="mt-7 flex flex-wrap gap-3">
              {industry.heroHighlights.map((highlight) => (
                <li
                  key={highlight}
                  className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-sm font-medium text-slate-100"
                >
                  <Check className="h-4 w-4 text-cyan-400" aria-hidden="true" />
                  {highlight}
                </li>
              ))}
            </ul>

            <div className="mt-9 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={openBookingModal}
                className="touch-target touch-feedback inline-flex items-center gap-2 rounded-lg bg-cyan-400 px-6 py-3 font-semibold text-slate-950 transition-colors hover:bg-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b1538] cursor-pointer"
              >
                Book a demo
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              {/* The industry's payment page, where the prices are. */}
              <Link
                to={industryPaymentPath(industry.slug)}
                data-testid="industry-pricing-link"
                className="touch-target inline-flex items-center gap-2 rounded-lg border border-cyan-300/60 px-5 py-3 font-semibold text-cyan-200 transition-colors hover:bg-cyan-400/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
              >
                <Tag className="h-4 w-4" aria-hidden="true" />
                View pricing
              </Link>
              <a
                href="#solutions-in-detail"
                className="touch-target inline-flex items-center gap-2 rounded-lg border border-white/25 px-5 py-3 font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
              >
                Explore solutions
              </a>
            </div>
          </div>

          {/* Industries with a live voice demo (voice/config/demos.ts) have it here; the others show a sample call. */}
          {demo ? (
            <VoiceLiveCard demo={demo} />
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
