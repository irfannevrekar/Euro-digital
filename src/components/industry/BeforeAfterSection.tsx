import { ArrowDown, ArrowRight, Check, X } from "lucide-react";
import type { IndustryItem } from "../../data/industries";
import type { IndustryVisuals } from "../../data/industryVisuals";
import ChallengeGraphic from "./graphics/ChallengeGraphic";
import Motif from "./graphics/Motif";
import { SectionHeading } from "./StoryParts";

function BeforeAfterSection({ industry, visuals }: { industry: IndustryItem; visuals: IndustryVisuals }) {
  const scenes = visuals.shifts ?? visuals.challenges;

  return (
    <section className="bg-slate-50 py-16 md:py-24">
      <div data-agent-id="before-after" className="mx-auto max-w-7xl px-6 md:px-12">
        <SectionHeading eyebrow="Before and after" title="What changes for your team" />

        <div className="relative mt-10 overflow-hidden rounded-3xl bg-white shadow-[0_30px_70px_-40px_rgb(11_21_56/0.55)] ring-1 ring-slate-200 md:mt-12">
          <div className="absolute inset-y-0 left-1/2 right-0 hidden overflow-hidden bg-(--ind-navy) md:block" aria-hidden="true">
            <Motif emblem={visuals.emblem} className="inset-0 text-white opacity-[0.06]" />
          </div>

          <div className="relative grid grid-cols-2 text-base font-bold">
            <div className="flex items-center border-b border-slate-200 bg-slate-200/70 px-5 py-4 text-slate-700 md:px-8 md:py-5">Today</div>
            <div className="flex items-center border-b border-white/15 bg-(--ind-navy) px-5 py-4 text-white md:bg-transparent md:px-8 md:py-5">With Euro Digital</div>
          </div>

          {industry.beforeAfter.map((row, index) => (
            <div key={row.today} className="relative grid border-b border-slate-200 last:border-b-0 md:grid-cols-2 md:border-b-0">
              <div className={`grid items-center gap-5 bg-slate-100/60 px-5 pb-10 pt-7 md:py-8 md:pl-8 md:pr-12 lg:grid-cols-[13rem_1fr] lg:gap-7 ${index ? "md:border-t md:border-slate-200" : ""}`}>
                <div className="mx-auto w-full max-w-[14rem] opacity-90 grayscale">
                  <ChallengeGraphic challenge={scenes[index]} />
                </div>
                <div className="flex items-start gap-3 text-lg leading-7 text-slate-600">
                  <X className="mt-1 h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />
                  <span>{row.today}</span>
                </div>
              </div>

              <span className="absolute left-1/2 top-1/2 z-10 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-(--ind-accent) text-(--ind-navy) ring-4 ring-white" aria-hidden="true">
                <ArrowRight className="hidden h-5 w-5 md:block" />
                <ArrowDown className="h-5 w-5 md:hidden" />
              </span>

              <div className={`grid items-center gap-5 bg-(--ind-navy) px-5 pb-8 pt-10 md:bg-transparent md:py-8 md:pl-12 md:pr-8 lg:grid-cols-[13rem_1fr] lg:gap-7 ${index ? "md:border-t md:border-white/15" : ""}`}>
                <div className="mx-auto w-full max-w-[14rem]">
                  <ChallengeGraphic challenge={scenes[index]} resolved tone="dark" />
                </div>
                <div className="flex items-start gap-3 text-lg font-semibold leading-7 text-white">
                  <Check className="mt-1 h-5 w-5 shrink-0 text-(--ind-good)" aria-hidden="true" />
                  <span>{row.withEuroDigital}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default BeforeAfterSection;
