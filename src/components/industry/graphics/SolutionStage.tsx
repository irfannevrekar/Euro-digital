import {
  ArrowDown, AudioLines, CalendarCheck, Check, Globe, LayoutTemplate, Megaphone, Mic, TrendingUp,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ComponentType } from "react";
import type { IndustryDetailedSolution } from "../../../data/industries";
import type { IndustryVisuals, SolutionVisual } from "../../../data/industryVisuals";
import { Live, Photo } from "../StoryParts";
import { FacebookLogo, InstagramLogo, WhatsAppLogo } from "./BrandLogos";
import EmblemGraphic from "./EmblemGraphic";
import Motif from "./Motif";

type StageProps<Kind extends SolutionVisual["stage"]> = {
  visual: Extract<SolutionVisual, { stage: Kind }>;
  visuals: IndustryVisuals;
  solution: IndustryDetailedSolution;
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

/** The call: a live line, the topics it covers, and what gets booked at the end. */
function CallStage({ visual, visuals, solution, dark }: StageProps<"call">) {
  const Booked = visual.steps[3];
  const Record = visual.record ?? CalendarCheck;
  return (
    <Live className={`relative overflow-hidden rounded-3xl p-5 text-white shadow-[0_30px_70px_-35px_rgb(11_21_56/0.8)] ring-1 ring-white/15 sm:p-7 ${dark ? "bg-[#16244f]" : "bg-(--ind-navy)"}`}>
      <Motif emblem={visuals.emblem} className="inset-0 text-white opacity-[0.07]" />
      <div className="relative">
        <div className="flex items-center gap-3 sm:gap-4">
          <span className="relative flex h-14 w-14 shrink-0 sm:h-16 sm:w-16">
            <span className="ind-ring absolute inset-0 rounded-full border-2 border-(--ind-accent)" />
            <Bubble icon={AudioLines} className="h-full w-full bg-(--ind-accent) text-(--ind-navy)" />
          </span>
          <span className="flex h-12 min-w-0 flex-1 items-center justify-between gap-[2px] overflow-hidden">
            {wave.map((height, index) => (
              <span
                key={index}
                className="ind-bar w-1 shrink rounded-full bg-(--ind-accent)"
                style={{ height: `${height}%`, opacity: 0.4 + height / 170, animationDelay: `${(index % 7) * 90}ms` }}
              />
            ))}
          </span>
          <Bubble icon={visuals.lead} className="h-14 w-14 border border-white/30 bg-white/10 text-white sm:h-16 sm:w-16" />
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-[1.1fr_1fr] sm:gap-4">
          <div className="flex items-center justify-center rounded-2xl bg-gradient-to-b from-white/[0.12] to-white/[0.03] p-5 ring-1 ring-white/10 sm:p-4">
            <EmblemGraphic emblem={visuals.emblem} tone="dark" className="max-w-[17rem]" />
          </div>
          <div className="grid content-center gap-2.5 min-[380px]:grid-cols-2 sm:grid-cols-1">
            {visual.topics.map(({ label, icon: Icon }) => (
              <span key={label} className="flex items-center gap-2.5 rounded-xl bg-white/[0.08] px-3 py-2.5 text-sm font-medium leading-5 text-slate-100 ring-1 ring-white/10 sm:px-3.5">
                <Icon className="h-4 w-4 shrink-0 text-(--ind-accent)" />
                <span className="min-w-0 flex-1">{label}</span>
                <Check className="hidden h-4 w-4 shrink-0 text-(--ind-good) sm:block" />
              </span>
            ))}
          </div>
        </div>

        <span className="mx-auto my-1.5 flex h-9 w-9 items-center justify-center text-(--ind-accent)">
          <ArrowDown className="h-5 w-5" />
        </span>

        <div className="flex items-center gap-4 rounded-2xl bg-white p-3.5 text-(--ind-navy) sm:p-4">
          <Bubble icon={Booked} className="h-12 w-12 bg-(--ind-good) text-(--ind-navy)" />
          <span className="flex-1 text-lg font-bold leading-6">{solution.steps[3]}</span>
          <span className="flex h-12 items-center border-l-2 border-dashed border-slate-300 pl-4 pr-1.5 text-(--ind-deep)">
            <Record className="h-6 w-6" />
          </span>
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
    <Live className="relative overflow-hidden rounded-3xl bg-(--ind-soft) p-4 ring-1 ring-slate-200 sm:p-8">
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

        <div className="ml-4 rounded-2xl bg-white p-4 shadow-[0_24px_50px_-30px_rgb(11_21_56/0.6)] ring-1 ring-slate-200 sm:ml-6 sm:p-5">
          <span className="flex items-center gap-3 border-b border-slate-100 pb-3.5">
            <Bubble icon={visuals.lead} className="h-10 w-10 bg-(--ind-navy) text-white" />
            <span className="min-w-0 flex-1 space-y-1.5"><Stroke className="w-24 max-w-full" /><Stroke className="w-14 max-w-[60%]" /></span>
            <Bubble icon={Mic} className="h-10 w-10 bg-(--ind-accent) text-(--ind-navy)" />
          </span>
          <span className="ml-auto mt-4 block w-3/5 space-y-1.5 rounded-2xl rounded-br-sm bg-slate-100 p-3"><Stroke className="bg-slate-300" /><Stroke className="w-2/3 bg-slate-300" /></span>
          <span className="mt-3 block rounded-2xl rounded-bl-sm bg-(--ind-navy) p-3">
            <span className="mb-2 block h-28 overflow-hidden rounded-lg bg-white/10 sm:h-36">
              <Photo photo={visuals.photos.share} sizes="380px" />
            </span>
            <span className="grid gap-2">
              {visual.shares.map(({ label, icon: Icon }) => (
                <span key={label} className="flex items-center gap-2.5 rounded-lg bg-white/10 px-3 py-2 text-[13px] font-medium leading-5 text-white sm:text-sm">
                  <Icon className="h-4 w-4 shrink-0 text-(--ind-accent)" />{label}
                </span>
              ))}
            </span>
          </span>
          <span className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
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
