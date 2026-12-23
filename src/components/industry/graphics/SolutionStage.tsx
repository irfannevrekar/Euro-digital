import {
  AudioLines, Check, Globe, LayoutTemplate, Megaphone, Mic, TrendingUp,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ComponentType } from "react";
import type { IndustryDetailedSolution, IndustrySampleCall } from "../../../data/industries";
import type { IndustryVisuals, SolutionVisual } from "../../../data/industryVisuals";
import { Live, Photo, Unbroken } from "../StoryParts";
import { FacebookLogo, InstagramLogo, WhatsAppLogo } from "./BrandLogos";
import Motif from "./Motif";

type StageProps<Kind extends SolutionVisual["stage"]> = {
  visual: Extract<SolutionVisual, { stage: Kind }>;
  visuals: IndustryVisuals;
  solution: IndustryDetailedSolution;
  call: IndustrySampleCall;
  dark: boolean;
};

const wave = [30, 55, 80, 45, 95, 60, 35, 75, 100, 50, 85, 40, 65, 90, 45, 70, 30, 55, 80, 40];

function Bubble({ icon: Icon, className = "" }: { icon: LucideIcon; className?: string }) {
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-full ${className}`}>
      <Icon className="h-[46%] w-[46%]" />
    </span>
  );
}

function Stroke({ className = "" }: { className?: string }) {
  return <span className={`block h-2 rounded-full bg-slate-200 ${className}`} />;
}

/** The day and time a call was booked for, as a page torn off a calendar. */
function BookedFor({ when }: { when: string }) {
  const [day, ...time] = when.split(" ");
  return (
    <span className="block w-[6.5rem] shrink-0 overflow-hidden rounded-lg bg-white text-center shadow-[0_10px_24px_-12px_rgb(11_21_56/0.6)] ring-1 ring-slate-300">
      <span className="block bg-(--ind-navy) py-0.5 text-[13px] font-bold leading-5 text-white">{day}</span>
      <span className="block py-1.5 text-lg font-bold leading-6">{time.join(" ")}</span>
    </span>
  );
}

/** The call as it happens: who is on the line, what they say, what the agent notes down and what gets booked. */
function CallStage({ visual, visuals, solution, call, dark }: StageProps<"call">) {
  const [, reply, offer] = call.messages;
  const [result, when] = call.outcome.split(" · ");
  const [, calling, understood] = solution.steps;
  return (
    <Live className={`@container relative overflow-hidden rounded-3xl text-white shadow-[0_30px_70px_-35px_rgb(11_21_56/0.8)] ring-1 ring-white/15 ${dark ? "bg-[#16244f]" : "bg-(--ind-navy)"}`}>
      <div className="flex items-center gap-3 px-4 py-3 sm:gap-4 sm:px-6">
        <span className="relative flex h-10 w-10 shrink-0 @xs:h-11 @xs:w-11">
          <span className="ind-ring absolute inset-0 rounded-full border-2 border-white" />
          <Bubble icon={AudioLines} className="h-full w-full bg-white text-(--ind-navy)" />
        </span>
        <span className="min-w-0 flex-1 @lg:flex-none">
          <span className="block font-bold leading-6">{calling}</span>
          <span className="block text-[13px] leading-5 text-slate-300">{call.subtitle}</span>
        </span>
        <span className="hidden h-9 min-w-0 flex-1 items-center justify-between gap-[2px] overflow-hidden @lg:flex">
          {wave.map((height, index) => (
            <span
              key={index}
              className="ind-bar w-[3px] shrink rounded-full bg-white"
              style={{ height: `${height}%`, animationDelay: `${(index % 7) * 90}ms` }}
            />
          ))}
        </span>
        <span className="shrink-0 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold leading-5 text-slate-200">Sample call</span>
      </div>

      <div className="h-48 bg-white/10 sm:h-52 @2xl:h-80">
        <Photo photo={visuals.photos.call} sizes="(min-width: 1024px) 560px, 100vw" />
      </div>

      <div className="relative px-4 pb-4 sm:px-6 sm:pb-5">
        <span className="relative -mt-8 ml-auto block w-fit max-w-[85%] text-pretty rounded-2xl rounded-br-sm bg-white px-4 py-2.5 text-[15px] font-medium leading-[1.375rem] text-(--ind-navy) shadow-[0_14px_30px_-14px_rgb(2_6_23/0.8)]">
          {reply.text}
        </span>
        <span className="mt-2.5 flex items-end gap-2.5">
          <Bubble icon={AudioLines} className="h-8 w-8 bg-white text-(--ind-navy)" />
          <span className="max-w-[88%] text-pretty rounded-2xl rounded-bl-sm bg-white/[0.14] px-4 py-2.5 text-[15px] leading-[1.375rem]">{offer.text}</span>
        </span>

        <div className="mt-4 grid rounded-2xl bg-white text-(--ind-navy) @xs:grid-cols-[minmax(0,1fr)_auto]">
          <div className="self-center p-4">
            <span className="block text-[15px] font-bold leading-6"><Unbroken text={understood} /></span>
            <span className="mt-1.5 grid gap-x-4 gap-y-1 @lg:grid-cols-[auto_auto] @lg:justify-start">
              {visual.topics.map(({ label }) => (
                <span key={label} className="flex items-start gap-1.5 text-sm leading-5 text-slate-700">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-lime-700" strokeWidth={2.75} />{label}
                </span>
              ))}
            </span>
          </div>
          <div className="flex items-center gap-4 border-t border-slate-200 p-4 @xs:w-36 @xs:flex-col @xs:justify-center @xs:gap-2 @xs:border-l @xs:border-t-0 @xs:p-3 @xs:text-center @lg:w-44 @lg:px-2">
            {when ? <BookedFor when={when} /> : <WhatsAppLogo className="h-11 w-11 shrink-0" />}
            <span className="text-balance text-[15px] font-bold leading-5">{result}</span>
          </div>
        </div>
      </div>
    </Live>
  );
}

/** Sample lines for the weekly report. They carry no figures. */
const trends = [
  "M0 22C12 17 22 26 34 21S56 16 68 20S88 15 100 17",
  "M0 29C10 26 18 14 30 18S48 29 60 22S84 9 100 13",
  "M0 31C14 31 20 21 32 23S50 14 62 18S84 19 100 10",
  "M0 33C14 29 22 31 34 25S54 25 66 16S88 11 100 6",
];

/** The campaign, as the three things handed over: the ads, the landing page and the weekly report. */
function CampaignStage({ visual, visuals, solution }: StageProps<"campaign">) {
  const { page, report } = visual;
  const [, landingPage, weeklyReport] = solution.youGet;
  const card = "relative rounded-2xl bg-white text-(--ind-navy) shadow-[0_28px_60px_-24px_rgb(2_6_23/0.75)] ring-1 ring-slate-200";
  const heading = "flex items-center gap-2 px-3.5 py-2.5 text-[13px] font-semibold leading-[1.15rem] sm:px-4 sm:text-sm sm:leading-5";
  return (
    <div aria-hidden="true" className="select-none">
      <div className="grid grid-cols-12">
        <div className={`${card} col-start-1 col-end-9 row-start-1 flex flex-col overflow-hidden`}>
          <span className={heading}>
            <Megaphone className="h-4 w-4 shrink-0 text-(--ind-deep)" />Meta and Google ad campaigns
          </span>
          <span className="relative block flex-1 bg-slate-200">
            <span className="absolute inset-0"><Photo photo={visuals.photos.campaign} sizes="(min-width: 640px) 660px, 540px" /></span>
          </span>
        </div>

        <div className={`${card} col-start-6 col-end-13 row-start-1 mb-12 mt-20 overflow-hidden sm:col-start-7 sm:mt-16`}>
          <span className={heading}>
            <LayoutTemplate className="h-4 w-4 shrink-0 text-(--ind-deep)" />{landingPage}
          </span>
          <span className="block h-24 overflow-hidden bg-slate-200 sm:h-28">
            <Photo photo={visuals.photos.closing} sizes="320px" />
          </span>
          <span className="grid gap-2 p-3.5 sm:grid-cols-2 sm:p-4">
            <span className="text-[15px] font-bold leading-6 sm:col-span-2">{page.heading}</span>
            {page.fields.map((field, index) => (
              <span key={field} className={`rounded-md border border-slate-300 bg-slate-50 px-3 py-1.5 text-[13px] leading-5 text-slate-600 ${index === 2 ? "sm:col-span-2" : ""}`}>{field}</span>
            ))}
            <span className="mt-1 rounded-md bg-(--ind-accent) px-3 py-2 text-center text-sm font-bold leading-5 sm:col-span-2">{page.action}</span>
          </span>
        </div>
      </div>

      <div className={`${card} -mt-8 p-4 sm:p-5`}>
        <span className="flex items-center gap-2 text-sm font-semibold leading-5">
          <TrendingUp className="h-4 w-4 shrink-0 text-(--ind-deep)" />{weeklyReport}
        </span>
        <span className={`mt-4 grid gap-2 sm:gap-2.5 ${report.length === 3 ? "grid-cols-2 min-[360px]:grid-cols-[1fr_1fr_1.35fr] sm:grid-cols-3" : "grid-cols-2 sm:grid-cols-4"}`}>
          {report.map(({ label, icon: Icon }, index) => {
            const result = index === report.length - 1;
            const trend = trends[index + trends.length - report.length];
            return (
              <span key={label} className={`flex min-w-0 flex-col overflow-hidden rounded-xl ${result ? "bg-(--ind-navy) text-white" : "bg-slate-100"} ${result && report.length === 3 ? "max-[359px]:col-span-2" : ""}`}>
                <span className="flex flex-1 flex-col gap-2 px-2 pt-3 sm:px-3">
                  <Icon className={`h-[1.125rem] w-[1.125rem] ${result ? "text-(--ind-accent)" : "text-slate-500"}`} />
                  <span className="text-xs font-semibold leading-4 sm:text-[13px] sm:leading-[1.05rem]">{label}</span>
                </span>
                <svg viewBox="0 0 100 40" preserveAspectRatio="none" fill="none" className={`mt-1.5 block h-9 w-full ${result ? "text-(--ind-accent)" : "text-(--ind-navy)"}`}>
                  <path d={`${trend}V40H0Z`} fill="currentColor" opacity={result ? 0.22 : 0.08} />
                  <path d={trend} stroke="currentColor" strokeWidth={2} vectorEffect="non-scaling-stroke" />
                </svg>
              </span>
            );
          })}
        </span>
      </div>
    </div>
  );
}

const channels: { label: string; icon: ComponentType<{ className?: string }> }[] = [
  { label: "Instagram", icon: InstagramLogo },
  { label: "Facebook", icon: FacebookLogo },
  { label: "WhatsApp", icon: WhatsAppLogo },
  { label: "Website", icon: Globe },
];

/** The assistant: four channels feeding one conversation. */
function OmniStage({ visual, visuals }: StageProps<"omni">) {
  return (
    <Live className="relative overflow-hidden rounded-3xl bg-(--ind-soft) p-4 ring-1 ring-slate-200 sm:p-6">
      <Motif emblem={visuals.emblem} className="inset-0 text-(--ind-deep) opacity-[0.1]" />
      <div className="relative grid grid-cols-[4.25rem_minmax(0,1fr)] sm:grid-cols-[7rem_minmax(0,1fr)]">
        <div className="relative flex flex-col py-4">
          <span className="absolute left-full top-[calc(50%-0.6rem)] h-0.5 w-4 bg-(--ind-accent) sm:w-6" />
          {channels.map(({ label, icon: Icon }, index) => (
            <span key={label} className="relative flex flex-1 items-center py-2">
              {/* The upright line, drawn row by row so it starts and stops exactly at the first and last channel */}
              <span className={`absolute right-0 w-0.5 bg-(--ind-accent) ${index === 0 ? "top-[calc(50%-0.6875rem)]" : "top-0"} ${index === channels.length - 1 ? "bottom-[calc(50%+0.5625rem)]" : "bottom-0"}`} />
              <span className="flex w-12 flex-col items-center gap-1 sm:w-20">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-(--ind-navy) shadow-md ring-1 ring-slate-200 sm:h-12 sm:w-12"><Icon className="h-6 w-6 sm:h-[1.625rem] sm:w-[1.625rem]" /></span>
                <span className="text-[11px] font-semibold text-slate-600 sm:text-xs">{label}</span>
              </span>
              <span className="relative mb-5 h-0.5 flex-1 bg-(--ind-accent)">
                <span className="ind-pulse absolute -top-[3px] h-2 w-2 rounded-full bg-(--ind-navy)" />
              </span>
            </span>
          ))}
        </div>

        <div className="ml-4 rounded-2xl bg-white p-4 shadow-[0_24px_50px_-30px_rgb(11_21_56/0.6)] ring-1 ring-slate-200 sm:ml-6">
          <span className="flex items-center gap-3 border-b border-slate-100 pb-3.5 sm:pb-3">
            <Bubble icon={visuals.lead} className="h-10 w-10 bg-(--ind-navy) text-white" />
            <span className="min-w-0 flex-1 space-y-1.5"><Stroke className="w-24 max-w-full" /><Stroke className="w-14 max-w-[60%]" /></span>
            <Bubble icon={Mic} className="h-10 w-10 bg-(--ind-accent) text-(--ind-navy)" />
          </span>
          <span className="ml-auto mt-4 block w-3/5 space-y-1.5 rounded-2xl rounded-br-sm bg-slate-100 p-3 sm:mt-3 sm:p-2.5"><Stroke className="bg-slate-300" /><Stroke className="w-2/3 bg-slate-300" /></span>
          <span className="mt-3 block rounded-2xl rounded-bl-sm bg-(--ind-navy) p-3">
            <span className={`mb-2 block h-28 overflow-hidden rounded-lg bg-white/10 ${visual.shares.length > 3 ? "" : "sm:h-32"}`}>
              <Photo photo={visuals.photos.share} sizes="380px" />
            </span>
            <span className="grid gap-2 sm:gap-1.5">
              {visual.shares.map(({ label, icon: Icon }) => (
                <span key={label} className="flex items-center gap-2.5 rounded-lg bg-white/10 px-3 py-2 text-[13px] font-medium leading-5 text-white sm:py-1.5 sm:text-sm">
                  <Icon className="h-4 w-4 shrink-0 text-(--ind-accent)" />{label}
                </span>
              ))}
            </span>
          </span>
          <span className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4 sm:mt-3 sm:pt-3">
            {visual.captures.map((label) => (
              <span key={label} className="inline-flex items-center gap-1.5 rounded-md bg-lime-50 px-2.5 py-1.5 text-xs font-semibold text-(--ind-navy) ring-1 ring-lime-200 sm:text-[13px]">
                <Check className="h-3.5 w-3.5 text-lime-700" />{label}
              </span>
            ))}
          </span>
        </div>
      </div>
    </Live>
  );
}

function SolutionStage({ visual, ...rest }: Omit<StageProps<"call">, "visual"> & { visual: SolutionVisual }) {
  if (visual.stage === "call") return <CallStage visual={visual} {...rest} />;
  if (visual.stage === "campaign") return <CampaignStage visual={visual} {...rest} />;
  return <OmniStage visual={visual} {...rest} />;
}

export default SolutionStage;
