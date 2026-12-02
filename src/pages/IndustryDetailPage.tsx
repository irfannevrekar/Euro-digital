import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Globe,
  Mail,
  Megaphone,
  MessageCircle,
  MessageSquare,
  Phone,
  PhoneCall,
  RefreshCw,
  Sparkles,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import Breadcrumbs from "../components/Breadcrumbs";
import { openBookingModal } from "../constants/booking";
import {
  getIndustryBySlug,
  gettingStartedSteps,
  integrationTools,
  standardBuildItems,
} from "../data/industries";

const problemIcons = [Clock, PhoneCall, RefreshCw];
const solutionIcons = [PhoneCall, Megaphone, MessageSquare];

const integrationIcons: Record<string, typeof PhoneCall> = {
  "Your CRM": Sparkles,
  Calendar: Calendar,
  WhatsApp: MessageCircle,
  Email: Mail,
  Telephony: Phone,
  Website: Globe,
};

type IndustryDetailPageProps = {
  slug: string;
};

function IndustryDetailPage({ slug }: IndustryDetailPageProps) {
  const industry = getIndustryBySlug(slug);

  if (!industry) return null;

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
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-6 lg:grid-cols-[1.15fr_0.85fr] md:px-12">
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
              <a
                href="#solutions-in-detail"
                className="touch-target inline-flex items-center gap-2 rounded-lg border border-white/25 px-5 py-3 font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
              >
                Explore solutions
              </a>
            </div>
          </div>

          {/* Sample Call Card */}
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
        </div>
      </section>

      {/* The Problem */}
      <section className="py-16 md:py-20">
        <div className="mx-auto max-w-7xl px-6 md:px-12">
          <div className="max-w-3xl">
            <p className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-blue-700">
              The problem
            </p>
            <h2
              className="text-3xl font-bold md:text-4xl"
              style={{ color: "var(--primary-navy)" }}
            >
              {industry.problemHeading}
            </h2>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {industry.problems.map((problem, index) => {
              const Icon = problemIcons[index] ?? Clock;
              return (
                <div
                  key={problem}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                >
                  <span className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-50 text-cyan-700">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <p className="text-base leading-7 text-slate-700">{problem}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Solutions in Detail */}
      <section id="solutions-in-detail" className="scroll-mt-24 bg-slate-50 py-16 md:py-24">
        <div className="mx-auto max-w-7xl px-6 md:px-12">
          <div className="max-w-3xl">
            <p className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-blue-700">
              What we build for you
            </p>
            <h2
              className="text-3xl font-bold md:text-4xl"
              style={{ color: "var(--primary-navy)" }}
            >
              Three solutions, set up, trained and managed by our team
            </h2>
          </div>

          <div className="mt-12 space-y-8">
            {industry.solutions.map((solution, index) => {
              const Icon = solutionIcons[index] ?? PhoneCall;
              return (
                <article
                  key={solution.number}
                  className="rounded-3xl border border-slate-200 bg-white p-7 shadow-sm md:p-10"
                >
                  <div className="grid gap-8 lg:grid-cols-[1.25fr_0.75fr]">
                    <div>
                      <div className="flex items-center gap-3">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0b1538] text-white">
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <div>
                          <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-700">
                            Solution {solution.number}
                          </p>
                          <h3 className="text-2xl font-bold text-slate-900">{solution.title}</h3>
                        </div>
                      </div>

                      <p className="mt-4 text-lg font-semibold text-slate-800">
                        {solution.subtitle}
                      </p>
                      <p className="mt-2 leading-7 text-slate-600">{solution.summary}</p>

                      <p className="mt-6 text-xs font-bold uppercase tracking-[0.16em] text-slate-500">
                        What it does
                      </p>
                      <ul className="mt-3 space-y-2.5">
                        {solution.whatItDoes.map((item) => (
                          <li key={item} className="flex items-start gap-2.5 text-slate-700">
                            <CheckCircle2
                              className="mt-0.5 h-5 w-5 shrink-0 text-cyan-600"
                              aria-hidden="true"
                            />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="flex flex-col justify-between gap-6 rounded-2xl border border-slate-100 bg-slate-50 p-6">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500">
                          You get
                        </p>
                        <ul className="mt-3 flex flex-wrap gap-2">
                          {solution.youGet.map((deliverable) => (
                            <li
                              key={deliverable}
                              className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-700"
                            >
                              {deliverable}
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div>
                        <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500">
                          How it flows
                        </p>
                        <ol className="mt-3 grid grid-cols-2 gap-3">
                          {solution.steps.map((step, stepIndex) => (
                            <li
                              key={step}
                              className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-800"
                            >
                              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0b1538] text-xs font-bold text-white">
                                {stepIndex + 1}
                              </span>
                              <span>{step}</span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Before and After */}
      <section className="py-16 md:py-20">
        <div className="mx-auto max-w-7xl px-6 md:px-12">
          <div className="max-w-3xl">
            <p className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-blue-700">
              Before and after
            </p>
            <h2
              className="text-3xl font-bold md:text-4xl"
              style={{ color: "var(--primary-navy)" }}
            >
              What changes for your team
            </h2>
          </div>

          <div className="mt-10 overflow-hidden rounded-2xl border border-slate-200">
            <div className="grid bg-slate-100 text-sm font-bold text-slate-800 md:grid-cols-2">
              <div className="px-6 py-4">Today</div>
              <div className="bg-[#0b1538] px-6 py-4 text-white">With Euro Digital</div>
            </div>
            <div className="divide-y divide-slate-200 bg-white">
              {industry.beforeAfter.map((row) => (
                <div key={row.today} className="grid md:grid-cols-2">
                  <div className="flex items-start gap-3 px-6 py-4 text-slate-600">
                    <X className="mt-0.5 h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />
                    <span>{row.today}</span>
                  </div>
                  <div className="flex items-start gap-3 border-t border-slate-100 bg-cyan-50/40 px-6 py-4 font-semibold text-slate-900 md:border-l md:border-t-0">
                    <Check
                      className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600"
                      aria-hidden="true"
                    />
                    <span>{row.withEuroDigital}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Add-ons */}
      <section className="bg-slate-50 py-16 md:py-20">
        <div className="mx-auto max-w-7xl px-6 md:px-12">
          <div className="max-w-3xl">
            <p className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-blue-700">
              Add-ons
            </p>
            <h2
              className="text-3xl font-bold md:text-4xl"
              style={{ color: "var(--primary-navy)" }}
            >
              Add when you are ready
            </h2>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {industry.addons.map((addon) => (
              <div
                key={addon.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <h3 className="text-xl font-bold text-slate-900">{addon.title}</h3>
                <p className="mt-2 leading-7 text-slate-600">{addon.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Included in Every Build & Integrations */}
      <section className="py-16 md:py-20">
        <div className="mx-auto grid max-w-7xl gap-10 px-6 lg:grid-cols-[1.2fr_0.8fr] md:px-12">
          <div>
            <p className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-blue-700">
              Standard
            </p>
            <h2
              className="text-3xl font-bold md:text-4xl"
              style={{ color: "var(--primary-navy)" }}
            >
              Included in every build
            </h2>
            <ul className="mt-8 grid gap-4 sm:grid-cols-2">
              {standardBuildItems.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-slate-700">
                  <CheckCircle2
                    className="mt-0.5 h-5 w-5 shrink-0 text-cyan-600"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-blue-700">
              Integrations
            </p>
            <h2
              className="text-3xl font-bold md:text-4xl"
              style={{ color: "var(--primary-navy)" }}
            >
              Works with your tools
            </h2>
            <div className="mt-8 grid grid-cols-2 gap-3">
              {integrationTools.map((tool) => {
                const Icon = integrationIcons[tool] ?? Sparkles;
                return (
                  <div
                    key={tool}
                    className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-800"
                  >
                    <Icon className="h-4 w-4 shrink-0 text-blue-700" aria-hidden="true" />
                    <span>{tool}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Getting Started */}
      <section className="bg-slate-50 py-16 md:py-20">
        <div className="mx-auto max-w-7xl px-6 md:px-12">
          <div className="max-w-3xl">
            <p className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-blue-700">
              Getting started
            </p>
            <h2
              className="text-3xl font-bold md:text-4xl"
              style={{ color: "var(--primary-navy)" }}
            >
              Live in four steps
            </h2>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {gettingStartedSteps.map((step) => (
              <div
                key={step.step}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-cyan-700">
                  {step.step}
                </p>
                <h3 className="mt-2 text-xl font-bold text-slate-900">{step.title}</h3>
                <p className="mt-2 leading-7 text-slate-600">{step.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Questions */}
      <section className="py-16 md:py-20">
        <div className="mx-auto max-w-7xl px-6 md:px-12">
          <div className="max-w-3xl">
            <p className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-blue-700">
              Questions
            </p>
            <h2
              className="text-3xl font-bold md:text-4xl"
              style={{ color: "var(--primary-navy)" }}
            >
              Common questions
            </h2>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {industry.faqs.map((faq) => (
              <div
                key={faq.question}
                className="rounded-2xl border border-slate-200 bg-slate-50 p-6"
              >
                <h3 className="text-lg font-bold text-slate-900">{faq.question}</h3>
                <p className="mt-3 leading-7 text-slate-600">{faq.answer}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Industry CTA */}
      <section className="bg-[#0b1538] py-16 text-white md:py-20">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-8 px-6 md:flex-row md:items-center md:px-12">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-bold md:text-4xl">{industry.ctaHeading}</h2>
            <p className="mt-4 text-lg leading-8 text-slate-300">{industry.ctaDescription}</p>
          </div>
          <button
            type="button"
            onClick={openBookingModal}
            className="touch-target touch-feedback inline-flex w-fit items-center gap-2 rounded-lg bg-cyan-400 px-6 py-3 font-semibold text-slate-950 transition-colors hover:bg-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 cursor-pointer"
          >
            Book a demo
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </section>
    </div>
  );
}

export default IndustryDetailPage;
