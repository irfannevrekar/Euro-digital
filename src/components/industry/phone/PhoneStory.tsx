import {
  ArrowRight, Cable, Calendar, Globe, Languages, LifeBuoy, Mail, MessageCircle, MicVocal, MonitorPlay, Phone, Rocket,
  ScanSearch, ScrollText, SlidersHorizontal, Users, Workflow, X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useInView } from "framer-motion";
import { useRef } from "react";
import { openBookingModal } from "../../../constants/booking";
import { gettingStartedSteps, integrationTools, standardBuildItems } from "../../../data/industries";
import type { IndustryItem } from "../../../data/industries";
import type { IndustryVisuals } from "../../../data/industryVisuals";
import AddonGraphic from "../graphics/AddonGraphic";
import { Photo, Unbroken } from "../StoryParts";
import { twoLineSize } from "./headingSize";
import PhoneBeforeAfter from "./PhoneBeforeAfter";
import PhoneDock from "./PhoneDock";
import { PhoneHeading, TapToOpen } from "./PhoneParts";
import PhoneSolutions from "./PhoneSolutions";

const buildIcons: LucideIcon[] = [ScrollText, Languages, Workflow, MonitorPlay, SlidersHorizontal, LifeBuoy];
const toolIcons: Record<string, LucideIcon> = { "Your CRM": Users, Calendar, WhatsApp: MessageCircle, Email: Mail, Telephony: Phone, Website: Globe };
const stepIcons = [ScanSearch, MicVocal, Cable, Rocket];
const card = "overflow-hidden rounded-3xl bg-white shadow-[0_20px_50px_-34px_rgb(11_21_56/0.5)] ring-1 ring-slate-200";

/**
 * The phone version of an industry page, from "The problem" down.
 * It shares its wording and artwork with the laptop version in ../IndustryStory.tsx, and nothing of its layout.
 */
function PhoneStory({ industry, visuals }: { industry: IndustryItem; visuals: IndustryVisuals }) {
  const story = useRef<HTMLDivElement>(null);
  const closing = useRef<HTMLElement>(null);
  const reading = useInView(story, { margin: "0px 0px -40% 0px" });
  const atClosing = useInView(closing);

  return (
    <div ref={story} className="ind-story md:hidden" data-accent={visuals.accent}>
      <section className="bg-white px-5 py-12">
        <PhoneHeading eyebrow="The problem" title={industry.problemHeading} />
        <div className={`mt-6 ${card}`}>
          <div className="h-44 sm:h-72"><Photo photo={visuals.photos.problem} sizes="100vw" /></div>
          <ul className="divide-y divide-slate-200 px-4">
            {industry.problems.map((problem) => (
              <li key={problem} className="flex items-start gap-3 py-4 text-base leading-6 text-slate-700">
                <X className="mt-0.5 h-5 w-5 shrink-0 text-slate-500" aria-hidden="true" />{problem}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <PhoneSolutions industry={industry} visuals={visuals} />

      <PhoneBeforeAfter industry={industry} visuals={visuals} />

      <section className="bg-slate-50 pb-2 pt-12">
        <div className="px-5"><PhoneHeading eyebrow="Add-ons" title="Add when you are ready" /></div>
        {/* The next card always shows at the edge, which is what tells people to swipe. */}
        <div role="region" aria-label="Add-ons" tabIndex={0} className="scrollbar-hide mt-6 snap-x snap-mandatory scroll-px-5 overflow-x-auto pb-12 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cyan-600">
          <ul className="flex w-max gap-3 px-5">
            {industry.addons.map((addon, index) => (
              <li key={addon.title} className={`w-[min(70vw,17rem)] snap-start ${card}`}>
                <div className="border-b border-slate-200 px-6 py-4"><AddonGraphic visual={visuals.addons[index]} /></div>
                <div className="p-4 pb-5">
                  <h3 className="text-lg font-bold leading-6 text-slate-900"><Unbroken text={addon.title} /></h3>
                  <p className="mt-1.5 text-base leading-6 text-slate-600">{addon.description}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="bg-white px-5 py-12">
        <PhoneHeading eyebrow="Standard" title="Included in every build" />
        <ul className="mt-6 grid grid-cols-2 gap-3">
          {standardBuildItems.map((item, index) => {
            const Icon = buildIcons[index] ?? ScrollText;
            return (
              <li key={item} className="rounded-2xl bg-slate-50 p-4 text-[15px] font-semibold leading-5 text-slate-800 ring-1 ring-slate-200">
                <Icon className="mb-3 h-6 w-6 text-(--ind-deep)" aria-hidden="true" />{item}
              </li>
            );
          })}
        </ul>

        <div className="mt-10"><PhoneHeading eyebrow="Integrations" title="Works with your tools" /></div>
        <ul className="mt-6 grid grid-cols-3 gap-y-5 rounded-3xl bg-(--ind-navy) px-3 py-6">
          {integrationTools.map((tool) => {
            const Icon = toolIcons[tool] ?? Workflow;
            return (
              <li key={tool} className="flex flex-col items-center gap-2 text-sm font-semibold leading-5 text-white">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-(--ind-navy)" aria-hidden="true"><Icon className="h-6 w-6" /></span>
                {tool}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="bg-slate-50 px-5 py-12">
        <PhoneHeading eyebrow="Getting started" title="Live in four steps" />
        <ol className="mt-6">
          {gettingStartedSteps.map((step, index) => {
            const Icon = stepIcons[index] ?? Rocket;
            const last = index === gettingStartedSteps.length - 1;
            return (
              <li key={step.step} className="relative flex gap-4 pb-6 last:pb-0">
                {!last && <span className="absolute bottom-0 left-[1.4375rem] top-12 w-0.5 bg-(--ind-accent)" aria-hidden="true" />}
                <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-(--ind-navy) ${last ? "bg-(--ind-good)" : "bg-(--ind-accent)"}`} aria-hidden="true"><Icon className="h-5 w-5" /></span>
                <div>
                  <p className="text-xs font-bold uppercase leading-4 tracking-[0.16em] text-cyan-800">{step.step}</p>
                  <h3 className="mt-0.5 text-lg font-bold leading-6 text-slate-900">{step.title}</h3>
                  <p className="mt-0.5 text-base leading-6 text-slate-600">{step.description}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="bg-white px-5 py-12">
        <PhoneHeading eyebrow="Questions" title="Common questions" />
        <div className={`mt-6 divide-y divide-slate-200 ${card}`}>
          {industry.faqs.map((faq) => (
            <TapToOpen key={faq.question} label={<h3 className="text-base font-bold leading-6 text-slate-900">{faq.question}</h3>}>
              <p className="text-base leading-6 text-slate-600">{faq.answer}</p>
            </TapToOpen>
          ))}
        </div>
      </section>

      <section ref={closing} className="bg-(--ind-navy) text-white">
        <div className="h-48 sm:h-72"><Photo photo={visuals.photos.closing} sizes="100vw" /></div>
        <div className="px-5 pb-12 pt-8">
          <div className="@container"><h2 style={twoLineSize(industry.ctaHeading)} className="text-balance font-bold leading-[1.23] tracking-tight"><Unbroken always text={industry.ctaHeading} /></h2></div>
          <p className="mt-3 text-base leading-6 text-slate-200">{industry.ctaDescription}</p>
          <button
            type="button"
            onClick={openBookingModal}
            className="touch-feedback mt-6 flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-cyan-400 font-bold! text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b1538]"
          >
            Book a demo
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </section>

      <PhoneDock slug={industry.slug} shown={reading && !atClosing} />
    </div>
  );
}

export default PhoneStory;
