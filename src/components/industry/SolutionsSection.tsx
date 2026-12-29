import { CheckCircle2, ChevronRight, FileAudio, FileText, Gauge, Inbox, LayoutTemplate, Megaphone, MessageSquare, PhoneCall, TrendingUp } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ComponentType } from "react";
import type { IndustryDetailedSolution, IndustryItem, IndustrySampleCall } from "../../data/industries";
import type { IndustryVisuals, SolutionVisual } from "../../data/industryVisuals";
import { WhatsAppLogo } from "./graphics/BrandLogos";
import SolutionStage from "./graphics/SolutionStage";
import { Live, SectionHeading, Unbroken } from "./StoryParts";

const stageIcons: Record<SolutionVisual["stage"], LucideIcon> = { call: PhoneCall, campaign: Megaphone, omni: MessageSquare };

type IconComponent = ComponentType<{ className?: string }>;

const deliverableIcons: Record<SolutionVisual["stage"], [IconComponent, IconComponent, IconComponent]> = {
  call: [FileText, FileAudio, Gauge],
  campaign: [Megaphone, LayoutTemplate, TrendingUp],
  omni: [MessageSquare, WhatsAppLogo, Inbox],
};

function FlowDiagram({ steps, icons, dark }: { steps: string[]; icons: LucideIcon[]; dark: boolean }) {
  return (
    <ol className="mt-6 grid sm:grid-cols-4">
      {steps.map((step, index) => {
        const Icon = icons[index];
        const last = index === steps.length - 1;
        return (
          <li key={step} className="relative flex items-center gap-4 pb-9 last:pb-0 sm:flex-col sm:gap-4 sm:px-2 sm:pb-0 sm:text-center">
            {!last && (
              <span
                aria-hidden="true"
                className={`absolute left-[31px] top-16 h-9 w-0.5 sm:left-[calc(50%+2.6rem)] sm:top-[31px] sm:h-0.5 sm:w-[calc(100%-5.2rem)] ${dark ? "bg-white/25" : "bg-slate-300"}`}
              >
                <span className="ind-pulse absolute -top-[3px] hidden h-2 w-2 rounded-full bg-(--ind-accent) sm:block" style={{ animationDelay: `${index * 320}ms` }} />
                <ChevronRight className={`absolute -bottom-2 -left-[7px] h-4 w-4 rotate-90 sm:-right-2 sm:bottom-auto sm:left-auto sm:-top-[7px] sm:rotate-0 ${dark ? "text-(--ind-accent)" : "text-slate-500"}`} />
              </span>
            )}
            <span className={`relative flex h-16 w-16 shrink-0 items-center justify-center rounded-full ${last ? "bg-(--ind-good) text-(--ind-navy)" : dark ? "bg-white/10 text-white ring-1 ring-white/25" : "bg-(--ind-navy) text-white"}`}>
              <Icon className="h-6 w-6" aria-hidden="true" />
              <span className={`absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ring-2 ${dark ? "bg-white text-(--ind-navy) ring-(--ind-navy)" : "bg-(--ind-accent) text-(--ind-navy) ring-white"}`}>
                {index + 1}
              </span>
            </span>
            <span className={`text-base font-semibold leading-6 ${dark ? "text-white" : "text-slate-900"}`}>{step}</span>
          </li>
        );
      })}
    </ol>
  );
}

type SolutionProps = { solution: IndustryDetailedSolution; call: IndustrySampleCall; visual: SolutionVisual; visuals: IndustryVisuals; index: number };

function Solution({ solution, call, visual, visuals, index }: SolutionProps) {
  const dark = index === 1;
  const artFirst = index === 1;
  const Icon = stageIcons[visual.stage];
  const label = `text-xs font-bold uppercase tracking-[0.16em] ${dark ? "text-cyan-300" : "text-slate-500"}`;

  return (
    <article data-agent-id={`solution-${index + 1}`} className={dark ? "bg-(--ind-navy) text-white" : index === 2 ? "bg-white" : ""}>
      <div className={`mx-auto max-w-7xl px-6 md:px-12 ${index === 0 ? "pb-16 pt-12 md:pb-24" : "py-16 md:py-24"}`}>
        <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
          <div className={artFirst ? "lg:order-2" : ""}>
            <div className="flex items-center gap-4">
              <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${dark ? "bg-(--ind-accent) text-(--ind-navy)" : "bg-(--ind-navy) text-white"}`}>
                <Icon className="h-6 w-6" aria-hidden="true" />
              </span>
              <div>
                <p className={`text-xs font-bold uppercase tracking-[0.16em] ${dark ? "text-cyan-300" : "text-blue-700"}`}>
                  Solution {solution.number}
                </p>
                <h3 className={`mt-1 text-balance text-2xl font-bold leading-tight md:text-[1.75rem] ${dark ? "text-white" : "text-slate-900"}`}><Unbroken text={solution.title} /></h3>
              </div>
            </div>
            <p className={`mt-6 text-xl font-semibold leading-8 ${dark ? "text-white" : "text-slate-800"}`}>{solution.subtitle}</p>
            <p className={`mt-2 leading-7 ${dark ? "text-slate-300" : "text-slate-600"}`}>{solution.summary}</p>

            <p className={`mt-8 ${label}`}>What it does</p>
            <ul className={`mt-2 divide-y ${dark ? "divide-white/10" : "divide-slate-200"}`}>
              {solution.whatItDoes.map((item) => (
                <li key={item} className={`flex items-start gap-3 py-3 leading-6 ${dark ? "text-slate-100" : "text-slate-700"}`}>
                  <CheckCircle2 className={`mt-0.5 h-5 w-5 shrink-0 ${dark ? "text-(--ind-accent)" : "text-(--ind-deep)"}`} aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className={`ind-rise min-w-0 ${artFirst ? "lg:order-1" : ""}`}>
            <SolutionStage visual={visual} visuals={visuals} solution={solution} call={call} dark={dark} />
          </div>
        </div>

        <div className={`mt-12 grid gap-10 border-t pt-10 md:mt-16 lg:grid-cols-[18rem_1fr] lg:gap-14 ${dark ? "border-white/15" : "border-slate-200"}`}>
          <div>
            <p className={label}>You get</p>
            <ul className="mt-5 grid gap-4 sm:grid-cols-3 lg:grid-cols-1">
              {solution.youGet.map((deliverable, item) => {
                const DeliverableIcon = deliverableIcons[visual.stage][item] ?? FileText;
                return (
                  <li key={deliverable} className={`flex items-center gap-3 font-medium leading-6 ${dark ? "text-white" : "text-slate-800"}`}>
                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${dark ? "bg-white/10 text-(--ind-accent)" : "bg-(--ind-soft) text-(--ind-deep) ring-1 ring-slate-200"}`}>
                      <DeliverableIcon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    {deliverable}
                  </li>
                );
              })}
            </ul>
          </div>
          <div>
            <p className={label}>How it flows</p>
            <Live decorative={false}>
              <FlowDiagram steps={solution.steps} icons={visual.steps} dark={dark} />
            </Live>
          </div>
        </div>
      </div>
    </article>
  );
}

function SolutionsSection({ industry, visuals }: { industry: IndustryItem; visuals: IndustryVisuals }) {
  return (
    <section id="solutions-in-detail" className="scroll-mt-24 bg-slate-50">
      <div data-agent-id="solutions" className="mx-auto max-w-7xl px-6 pt-16 md:px-12 md:pt-24">
        <SectionHeading eyebrow="What we build for you" title="Three solutions, set up, trained and managed by our team" wide />
      </div>
      {industry.solutions.map((solution, index) => (
        <Solution key={solution.number} solution={solution} call={industry.sampleCall} visual={visuals.solutions[index]} visuals={visuals} index={index} />
      ))}
    </section>
  );
}

export default SolutionsSection;
