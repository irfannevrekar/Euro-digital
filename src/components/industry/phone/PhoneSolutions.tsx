import { CheckCircle2, FileAudio, FileText, Gauge, Inbox, LayoutTemplate, Megaphone, MessageSquare, PhoneCall, TrendingUp } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useInView } from "framer-motion";
import { memo, useId, useRef } from "react";
import type { ComponentType, CSSProperties, KeyboardEvent } from "react";
import type { IndustryItem } from "../../../data/industries";
import type { IndustryVisuals, SolutionVisual } from "../../../data/industryVisuals";
import { WhatsAppLogo } from "../graphics/BrandLogos";
import { Unbroken } from "../StoryParts";
import { oneLineSize } from "./headingSize";
import { PhoneHeading, TapToOpen } from "./PhoneParts";
import PhoneStage from "./PhoneStage";
import { useStickyTabs } from "./useStickyTabs";
import { useSwipePanels } from "./useSwipePanels";

const tabIcons: Record<SolutionVisual["stage"], LucideIcon> = { call: PhoneCall, campaign: Megaphone, omni: MessageSquare };

const deliverableIcons: Record<SolutionVisual["stage"], ComponentType<{ className?: string }>[]> = {
  call: [FileText, FileAudio, Gauge],
  campaign: [Megaphone, LayoutTemplate, TrendingUp],
  omni: [MessageSquare, WhatsAppLogo, Inbox],
};

const rowLabel = "text-base font-bold leading-6 text-slate-900";

function Flow({ steps, icons }: { steps: string[]; icons: LucideIcon[] }) {
  // "Appointment" and "Consultation" are wider than a quarter of a small phone.
  const size = steps.some((step) => /\S{11}/.test(step)) ? "tracking-tight @max-[305px]:text-xs @max-[278px]:text-[11px]" : "@max-[278px]:text-xs";
  return (
    <ol className="mt-4 grid grid-cols-4">
      {steps.map((step, index) => {
        const Icon = icons[index];
        const last = index === steps.length - 1;
        return (
          <li key={step} className="relative flex flex-col items-center gap-2 px-1 text-center">
            {!last && <span className="absolute left-[calc(50%+1.75rem)] top-6 h-0.5 w-[calc(100%-3.5rem)] bg-slate-300" aria-hidden="true" />}
            <span className={`flex h-12 w-12 items-center justify-center rounded-full ${last ? "bg-(--ind-good) text-(--ind-navy)" : "bg-(--ind-navy) text-white"}`} aria-hidden="true">
              <Icon className="h-5 w-5" />
            </span>
            <span className={`text-balance text-[13px] font-semibold leading-[1.125rem] text-slate-900 ${size}`}>{step}</span>
          </li>
        );
      })}
    </ol>
  );
}

const place = (index: number) => ({ "--place": index }) as CSSProperties;

const tabBox = "flex flex-col items-start rounded-2xl px-2.5 py-2.5 text-left max-[359px]:px-2";

function TabFace({ icon: Icon, title, folded }: { icon: LucideIcon; title: string; folded: boolean }) {
  return (
    <>
      <Icon className={`w-5 shrink-0 transition-[height,margin,opacity] duration-200 motion-reduce:transition-none ${folded ? "h-0 opacity-0" : "mb-2 h-5"}`} aria-hidden="true" />
      <span data-label className="text-[13px] font-bold leading-[1.0625rem] tracking-[-0.01em] max-[379px]:text-xs max-[359px]:text-[11px] max-[359px]:leading-[0.9375rem]"><Unbroken text={title} /></span>
    </>
  );
}

/** What is inside a panel never changes, so it is not drawn again when the tabs do, in the middle of a swipe. */
const PanelContent = memo(function PanelContent({ industry, visuals, index }: { industry: IndustryItem; visuals: IndustryVisuals; index: number }) {
  const solution = industry.solutions[index];
  const visual = visuals.solutions[index];
  const titleSize = oneLineSize(industry.solutions.map(({ title }) => title));

  return (
    <>
      <div className="pb-4">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-700">Solution {solution.number}</p>
        <h3 style={titleSize} className="mt-1 text-balance font-bold leading-7 tracking-tight text-slate-900"><Unbroken always text={solution.title} /></h3>
      </div>

      <div className="ind-swipe-art @container grid rounded-3xl shadow-[0_22px_40px_-26px_rgb(11_21_56/0.75)]">
        <PhoneStage visual={visual} visuals={visuals} solution={solution} call={industry.sampleCall} />
      </div>

      <div className="self-start pb-12 pt-6">
        <p className="text-balance text-lg font-semibold leading-6 text-slate-800">{solution.subtitle}</p>
        <p className="mt-1.5 text-base leading-6 text-slate-600">{solution.summary}</p>

        <p className={`mt-6 ${rowLabel}`}>How it flows</p>
        <div className="@container"><Flow steps={solution.steps} icons={visual.steps} /></div>

        <div className="mt-7 divide-y divide-slate-200 overflow-hidden rounded-2xl bg-white ring-1 ring-inset ring-slate-200">
          <TapToOpen label={<span className={rowLabel}>What it does</span>}>
            <ul className="grid gap-3">
              {solution.whatItDoes.map((item) => (
                <li key={item} className="flex items-start gap-3 text-base leading-6 text-slate-700">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-(--ind-deep)" aria-hidden="true" />{item}
                </li>
              ))}
            </ul>
          </TapToOpen>
          <TapToOpen label={<span className={rowLabel}>You get</span>}>
            <ul className="grid gap-3">
              {solution.youGet.map((deliverable, item) => {
                const Icon = deliverableIcons[visual.stage][item] ?? FileText;
                return (
                  <li key={deliverable} className="flex items-center gap-3 text-base leading-6 text-slate-700">
                    <Icon className="h-5 w-5 shrink-0 text-(--ind-deep)" aria-hidden="true" />{deliverable}
                  </li>
                );
              })}
            </ul>
          </TapToOpen>
        </div>
      </div>
    </>
  );
});

/** One solution at a time, changed by swiping or with the tabs, so nobody scrolls past the two they don't need. */
function PhoneSolutions({ industry, visuals }: { industry: IndustryItem; visuals: IndustryVisuals }) {
  const { start, tabs, frame, track, active, resting, openPanel } = useSwipePanels();
  const sticky = useRef<HTMLDivElement>(null);
  useStickyTabs(sticky);
  // Nothing below the screen counts as "out of view", so this turns true only once the tabs reach the top.
  const stuck = !useInView(start, { initial: true, margin: "0px 0px 100000px 0px" });
  const id = useId();
  const { solutions } = industry;

  const open = (index: number) => {
    tabs.current?.querySelectorAll<HTMLButtonElement>("[role=tab]")[index]?.focus({ preventScroll: true });
    openPanel.current(index);
  };

  const handleKeys = (event: KeyboardEvent) => {
    const last = solutions.length - 1;
    const next = { ArrowRight: active === last ? 0 : active + 1, ArrowLeft: active === 0 ? last : active - 1, Home: 0, End: last }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    open(next);
  };

  return (
    <section id="solutions-in-detail" data-agent-id="solutions" className="-scroll-mt-20 flow-root overflow-clip bg-slate-50 px-5 pt-12">
      <PhoneHeading eyebrow="What we build for you" title="Three solutions, set up, trained and managed by our team" />

      <div ref={start} className="mt-4" aria-hidden="true" />
      {/* While stuck, the icons fold away. The margin grows by the same 28px (FOLD in use-island-place.ts), so the text below never jumps. */}
      <div ref={sticky} className="ind-tabs pointer-events-none z-30 -mx-5 flow-root">
        <div
          ref={tabs}
          role="tablist"
          aria-label="What we build for you"
          data-stuck={stuck}
          onKeyDown={handleKeys}
          className={`pointer-events-auto relative grid grid-cols-3 gap-(--gap) bg-slate-50 px-5 py-2 transition-[margin,box-shadow] duration-200 [--gap:0.5rem] motion-reduce:transition-none max-[359px]:[--gap:0.375rem] ${stuck ? "mb-7 shadow-[0_14px_20px_-18px_rgb(11_21_56/0.6)]" : ""}`}
        >
          {solutions.map((solution, index) => {
            const selected = index === active;
            return (
              <button
                key={solution.number}
                type="button"
                role="tab"
                id={`${id}-tab-${index}`}
                aria-selected={selected}
                aria-controls={`${id}-panel-${index}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => open(index)}
                className={`touch-feedback cursor-pointer bg-white text-(--ind-navy) ring-1 ring-slate-200 ${tabBox} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-600 focus-visible:ring-offset-2`}
              >
                <TabFace icon={tabIcons[visuals.solutions[index].stage]} title={solution.title} folded={stuck} />
              </button>
            );
          })}
          <div className="ind-tabs-lit pointer-events-none absolute inset-y-2 left-5 overflow-hidden rounded-2xl bg-(--ind-navy) text-white" aria-hidden="true">
            <div className="grid grid-cols-3 gap-(--gap)">
              {solutions.map((solution, index) => (
                <div key={solution.number} className={tabBox}>
                  <TabFace icon={tabIcons[visuals.solutions[index].stage]} title={solution.title} folded={stuck} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* The picture is the card that slides. The words below it have no box of their own, so nothing looks tall and narrow. */}
      <div ref={frame} className="@container -mx-5 overflow-hidden">
        <div ref={track} className="ind-swipe scrollbar-hide relative isolate snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain">
          {solutions.map((solution, index) => (
            <span key={solution.number} data-stop style={place(index)} aria-hidden="true" />
          ))}
          {/* Three rows shared by all solutions: the tallest title and picture set the size, so every card is the same. */}
          <div data-row className="grid w-max auto-cols-[calc(100cqw-3.5rem)] grid-flow-col grid-rows-[auto_auto_auto] gap-x-2 pl-5 pr-9">
            {solutions.map((solution, index) => (
              <div key={solution.number} role="tabpanel" data-agent-id={`solution-${index + 1}`} id={`${id}-panel-${index}`} aria-labelledby={`${id}-tab-${index}`} inert={index !== resting} className="row-span-3 grid grid-rows-subgrid pt-4">
                <PanelContent industry={industry} visuals={visuals} index={index} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export default PhoneSolutions;
