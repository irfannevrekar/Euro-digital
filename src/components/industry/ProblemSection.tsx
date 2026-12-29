import { PhoneMissed } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { IndustryItem } from "../../data/industries";
import type { IndustryVisuals } from "../../data/industryVisuals";
import ChallengeGraphic from "./graphics/ChallengeGraphic";
import Motif from "./graphics/Motif";
import { Photo, SectionHeading } from "./StoryParts";

type SectionProps = { industry: IndustryItem; visuals: IndustryVisuals };

/** An enquiry losing its warmth, one step at a time. */
function ColdTrail({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <div className="absolute inset-x-5 bottom-5 flex items-center sm:inset-x-7 sm:bottom-7 md:inset-x-[9%] md:bottom-28" aria-hidden="true">
      {[1, 0.72, 0.46, 0.26].map((strength, index) => (
        <div key={strength} className="flex flex-1 items-center" style={{ opacity: strength }}>
          <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full sm:h-12 sm:w-12 ${index === 0 ? "bg-(--ind-accent) text-(--ind-navy)" : "border border-white/70 bg-white/15 text-white"}`}>
            <Icon className="h-5 w-5" />
          </span>
          <span className="h-0 flex-1 border-t-2 border-dashed border-white/70" />
        </div>
      ))}
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-dashed border-white/60 bg-(--ind-navy)/70 text-white/80 sm:h-12 sm:w-12">
        <PhoneMissed className="h-5 w-5" />
      </span>
    </div>
  );
}

function ProblemSection({ industry, visuals }: SectionProps) {
  const photo = visuals.photos.problem;
  // A strip is enlarged to fill the frame's height on narrow screens, so it needs a wider file there.
  const sizes = photo.bottomStrip ? "(min-width: 1280px) 1184px, (min-width: 768px) 1100px, 700px" : "(min-width: 1280px) 1184px, 100vw";
  return (
    <section className="relative overflow-hidden bg-white py-16 md:py-24">
      <Motif emblem={visuals.emblem} className="right-0 top-0 h-full max-w-xl text-(--ind-deep) opacity-[0.09] [mask-image:linear-gradient(to_bottom_left,black,transparent_55%)]" />
      <div data-agent-id="problems" className="relative mx-auto max-w-7xl px-6 md:px-12">
        <SectionHeading eyebrow="The problem" title={industry.problemHeading} wide />

        <div className="ind-rise relative mt-10 h-64 overflow-hidden rounded-3xl bg-(--ind-navy) md:mt-12 md:h-[25rem]">
          <Photo photo={photo} sizes={sizes} />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0b1538]/90 via-[#0b1538]/30 to-[#0b1538]/10" aria-hidden="true" />
          <ColdTrail icon={visuals.lead} />
        </div>
        <ul className="relative z-10 mx-auto -mt-1 grid divide-y divide-slate-200 md:-mt-16 md:w-[94%] md:grid-cols-3 md:divide-x md:divide-y-0 md:rounded-2xl md:bg-white md:shadow-[0_24px_60px_-28px_rgb(11_21_56/0.45)] md:ring-1 md:ring-slate-200/80">
          {industry.problems.map((problem, index) => (
            <li key={problem} className="py-7 md:p-7 lg:p-8">
              <div className="mx-auto max-w-[17rem] rounded-2xl bg-slate-50 p-3 md:max-w-none">
                <ChallengeGraphic challenge={visuals.challenges[index]} />
              </div>
              <p className="mt-5 text-lg leading-8 text-slate-700">{problem}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export default ProblemSection;
