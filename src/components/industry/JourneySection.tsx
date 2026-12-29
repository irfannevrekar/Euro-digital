import { Cable, MicVocal, Rocket, ScanSearch } from "lucide-react";
import { gettingStartedSteps } from "../../data/industries";
import type { IndustryVisuals } from "../../data/industryVisuals";
import Motif from "./graphics/Motif";
import { SectionHeading } from "./StoryParts";

const icons = [ScanSearch, MicVocal, Cable, Rocket];
/** The path climbs a little with every step. */
const heights = ["lg:mt-[104px]", "lg:mt-[72px]", "lg:mt-[36px]", "lg:mt-0"];

function JourneySection({ visuals }: { visuals: IndustryVisuals }) {
  return (
    <section className="relative overflow-hidden bg-white py-16 md:py-24">
      <Motif emblem={visuals.emblem} className="bottom-0 left-0 h-3/5 text-(--ind-deep) opacity-[0.08] [mask-image:linear-gradient(to_top,black,transparent)]" />
      <div data-agent-id="getting-started" className="relative mx-auto max-w-7xl px-6 md:px-12">
        <SectionHeading eyebrow="Getting started" title="Live in four steps" />

        <div className="relative mt-12 lg:mt-6">
          <svg viewBox="0 0 1000 176" preserveAspectRatio="none" className="absolute inset-x-0 top-0 hidden h-[176px] w-full lg:block" fill="none" aria-hidden="true">
            <path d="M36 140C140 140 190 108 286 108S440 72 536 72S690 36 786 36H1000" stroke="var(--ind-accent)" strokeWidth={3} vectorEffect="non-scaling-stroke" />
          </svg>
          <ol className="relative grid gap-0 sm:grid-cols-2 sm:gap-x-10 sm:gap-y-12 lg:grid-cols-4 lg:gap-x-8">
            {gettingStartedSteps.map((step, index) => {
              const Icon = icons[index] ?? Rocket;
              const last = index === gettingStartedSteps.length - 1;
              return (
                <li key={step.step} className={`relative flex gap-5 pb-10 last:pb-0 sm:pb-0 lg:block ${heights[index]}`}>
                  {!last && <span className="absolute bottom-0 left-9 top-0 w-0.5 bg-(--ind-accent) sm:hidden" aria-hidden="true" />}
                  <span className={`relative flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-full text-(--ind-navy) ring-8 ring-white ${last ? "bg-(--ind-good)" : "bg-(--ind-accent)"}`} aria-hidden="true">
                    <Icon className="h-7 w-7" />
                  </span>
                  <div className="lg:mt-6 lg:pr-4">
                    <p className="text-xs font-bold uppercase tracking-[0.16em] text-cyan-800">{step.step}</p>
                    <h3 className="mt-1.5 text-xl font-bold text-slate-900 md:text-2xl">{step.title}</h3>
                    <p className="mt-2 leading-7 text-slate-600">{step.description}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}

export default JourneySection;
