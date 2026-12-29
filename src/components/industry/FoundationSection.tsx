import { Calendar, Globe, Languages, LifeBuoy, Mail, MessageCircle, MonitorPlay, Phone, ScrollText, SlidersHorizontal, Users, Workflow } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { integrationTools, standardBuildItems } from "../../data/industries";
import type { IndustryVisuals } from "../../data/industryVisuals";
import Motif from "./graphics/Motif";
import { Live, SectionHeading } from "./StoryParts";

const buildIcons: LucideIcon[] = [ScrollText, Languages, Workflow, MonitorPlay, SlidersHorizontal, LifeBuoy];

const toolIcons: Record<string, LucideIcon> = {
  "Your CRM": Users, Calendar, WhatsApp: MessageCircle, Email: Mail, Telephony: Phone, Website: Globe,
};

/** Clockwise from the top left, as percentages of the diagram. */
const spots: [number, number][] = [[20, 15], [50, 11], [80, 15], [80, 77], [50, 81], [20, 77]];

function FoundationSection({ visuals }: { visuals: IndustryVisuals }) {
  const Industry = visuals.lead;

  return (
    <section className="bg-slate-50 py-16 md:py-24">
      <div className="mx-auto grid max-w-7xl items-stretch gap-14 px-6 md:px-12 lg:grid-cols-2 lg:gap-16">
        <div data-agent-id="included">
          <SectionHeading eyebrow="Standard" title="Included in every build" />
          <ul className="mt-8 border-t border-slate-300/80">
            {standardBuildItems.map((item, index) => {
              const Icon = buildIcons[index] ?? ScrollText;
              return (
                <li key={item} className="flex items-center gap-5 border-b border-slate-300/80 py-4 text-lg font-medium leading-7 text-slate-800">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white text-(--ind-deep) shadow-sm ring-1 ring-slate-200">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span>{item}</span>
                </li>
              );
            })}
          </ul>
        </div>

        <div data-agent-id="integrations" className="flex flex-col">
          <SectionHeading eyebrow="Integrations" title="Works with your tools" />
          <Live decorative={false} className="relative mt-8 min-h-[24rem] flex-1 overflow-hidden rounded-3xl bg-(--ind-navy) sm:min-h-[27rem]">
            <Motif emblem={visuals.emblem} className="inset-0 text-white opacity-[0.06]" />
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" fill="none" aria-hidden="true">
              {spots.map(([x, y]) => (
                <path key={`${x}-${y}`} d={`M50 47L${x} ${y}`} stroke="var(--ind-accent)" strokeWidth={1.6} strokeOpacity={0.65} vectorEffect="non-scaling-stroke" />
              ))}
            </svg>
            <span className="absolute left-1/2 top-[47%] h-24 w-24 -translate-x-1/2 -translate-y-1/2 sm:h-28 sm:w-28" aria-hidden="true">
              <span className="ind-ring absolute inset-0 rounded-full border-2 border-(--ind-accent)" />
              <span className="absolute inset-0 flex items-center justify-center rounded-full bg-(--ind-accent) text-(--ind-navy) ring-8 ring-(--ind-navy)">
                <Industry className="h-10 w-10 sm:h-11 sm:w-11" />
              </span>
            </span>
            <ul>
              {integrationTools.map((tool, index) => {
                const Icon = toolIcons[tool] ?? Workflow;
                const [x, y] = spots[index] ?? [50, 50];
                return (
                  <li key={tool} className="group absolute flex w-28 -translate-x-1/2 -translate-y-7 flex-col items-center gap-2 text-center text-sm font-semibold text-white sm:text-base" style={{ left: `${x}%`, top: `${y}%` }}>
                    <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-(--ind-navy) shadow-lg transition-colors duration-300 group-hover:bg-(--ind-good) sm:h-16 sm:w-16">
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </span>
                    {/* The top tool's line runs straight down through its name, so the name also covers the gap above it */}
                    <span className={`rounded bg-(--ind-navy) px-1.5 ${x === 50 && y < 47 ? "-mt-2 pt-2" : ""}`}>{tool}</span>
                  </li>
                );
              })}
            </ul>
          </Live>
        </div>
      </div>
    </section>
  );
}

export default FoundationSection;
