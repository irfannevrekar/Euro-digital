import { Plus } from "lucide-react";
import type { IndustryItem } from "../../data/industries";
import type { IndustryVisuals } from "../../data/industryVisuals";
import EmblemGraphic from "./graphics/EmblemGraphic";
import { SectionHeading } from "./StoryParts";

function QuestionsSection({ industry, visuals }: { industry: IndustryItem; visuals: IndustryVisuals }) {
  return (
    <section className="bg-slate-50 py-16 md:py-24">
      <div data-agent-id="faqs" className="mx-auto grid max-w-7xl gap-10 px-6 md:px-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
        <div>
          <SectionHeading eyebrow="Questions" title="Common questions" />
          <div className="mt-8 hidden max-w-xs lg:block" aria-hidden="true">
            <EmblemGraphic emblem={visuals.emblem} />
          </div>
        </div>
        <div className="divide-y divide-slate-300/80 border-y border-slate-300/80">
          {industry.faqs.map((faq, index) => (
            <details key={faq.question} open={index === 0} className="ind-question group">
              <summary className="flex cursor-pointer items-center justify-between gap-6 rounded py-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-600 focus-visible:ring-offset-4 focus-visible:ring-offset-slate-50 md:py-7">
                <h3 className="text-xl font-bold leading-7 text-slate-900 transition-colors group-hover:text-(--ind-deep) md:text-[1.375rem] md:leading-8">{faq.question}</h3>
                <span className="ind-question-sign flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-(--ind-navy) ring-1 ring-slate-300 transition-[transform,background-color,color] duration-200" aria-hidden="true">
                  <Plus className="h-5 w-5" />
                </span>
              </summary>
              <p className="max-w-2xl pb-7 text-lg leading-8 text-slate-600 md:pb-8">{faq.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export default QuestionsSection;
