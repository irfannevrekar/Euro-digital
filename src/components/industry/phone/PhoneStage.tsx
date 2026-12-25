import { AudioLines, Check, Globe, LayoutTemplate, Megaphone, TrendingUp } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ComponentType } from "react";
import type { IndustryDetailedSolution, IndustrySampleCall } from "../../../data/industries";
import type { IndustryVisuals, SolutionVisual } from "../../../data/industryVisuals";
import { FacebookLogo, InstagramLogo, WhatsAppLogo } from "../graphics/BrandLogos";
import { Live, Photo, Unbroken } from "../StoryParts";

type StageProps<Kind extends SolutionVisual["stage"]> = {
  visual: Extract<SolutionVisual, { stage: Kind }>;
  visuals: IndustryVisuals;
  solution: IndustryDetailedSolution;
  call: IndustrySampleCall;
};

const frame = "flex flex-col overflow-hidden rounded-3xl bg-(--ind-navy) p-3 text-white";
const tile = "overflow-hidden rounded-2xl bg-white text-(--ind-navy)";

function TileTitle({ icon: Icon, children }: { icon: LucideIcon; children: string }) {
  return (
    <span className="flex items-center gap-2 px-3 py-2.5 text-[13px] font-semibold leading-4 @max-[278px]:px-2.5 @max-[278px]:text-xs">
      <Icon className="h-4 w-4 shrink-0 text-(--ind-deep)" />
      {children}
    </span>
  );
}

/** The call in one look: who is talking, what was noted and what got booked. */
function CallStage({ visual, visuals, solution, call }: StageProps<"call">) {
  const [, reply] = call.messages;
  const [result, when] = call.outcome.split(" · ");
  const [day, ...time] = (when ?? "").split(" ");
  const [, calling, understood] = solution.steps;
  return (
    <Live className={frame}>
      <span className="flex items-center gap-3 px-1 pb-3">
        <span className="relative flex h-10 w-10 shrink-0">
          <span className="ind-ring absolute inset-0 z-10 rounded-full border-2 border-white" />
          <span className="flex h-full w-full items-center justify-center rounded-full bg-white text-(--ind-navy)"><AudioLines className="h-5 w-5" /></span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-bold leading-5">{calling}</span>
          <span className="block text-[13px] leading-5 text-slate-300">{call.subtitle}</span>
        </span>
      </span>
      <span className="relative block min-h-40 flex-1 overflow-hidden rounded-2xl sm:min-h-72">
        <span className="absolute inset-0"><Photo photo={visuals.photos.call} sizes="100vw" /></span>
        <span className="absolute left-2 top-2 rounded-full bg-(--ind-navy) px-2.5 text-[11px] font-semibold leading-6 text-white">Sample call</span>
      </span>
      <span className="relative -mt-6 mr-2 ml-auto block w-fit max-w-[80%] text-pretty rounded-2xl rounded-br-sm bg-white px-3.5 py-2 text-[15px] font-medium leading-5 text-(--ind-navy) shadow-[0_10px_24px_-10px_rgb(2_6_23/0.7)]">{reply.text}</span>
      <span className={`${tile} mt-3 grid grid-cols-[minmax(0,1fr)_auto]`}>
        <span className="p-3.5 @max-[278px]:p-2.5">
          <span className="block text-[15px] font-bold leading-5"><Unbroken text={understood} /></span>
          <span className="mt-2 grid gap-1">
            {visual.topics.map(({ label }) => (
              <span key={label} className="flex items-start gap-1.5 text-sm leading-5 text-slate-700 @max-[278px]:text-[13px]">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-lime-700" strokeWidth={2.75} />{label}
              </span>
            ))}
          </span>
        </span>
        <span className="flex w-28 flex-col items-center justify-center gap-2 border-l border-slate-200 p-2.5 text-center @max-[278px]:w-24 @max-[278px]:p-2">
          {when ? (
            <span className="block w-full overflow-hidden rounded-lg ring-1 ring-slate-300">
              <span className="block bg-(--ind-navy) text-[13px] font-bold leading-6 text-white">{day}</span>
              <span className="block py-1.5 text-[17px] font-bold leading-6 @max-[278px]:text-[15px]">{time.join(" ")}</span>
            </span>
          ) : (
            <WhatsAppLogo className="h-10 w-10" />
          )}
          <span className="text-balance text-sm font-bold leading-[1.125rem]">{result}</span>
        </span>
      </span>
    </Live>
  );
}

/** The three things handed over: the ads, the landing page and the weekly report. */
function CampaignStage({ visual, visuals, solution }: StageProps<"campaign">) {
  const [, landingPage, weeklyReport] = solution.youGet;
  return (
    <div className={frame} aria-hidden="true">
      <span className="grid flex-1 grid-cols-2 gap-2.5">
        <span className={`${tile} flex flex-col`}>
          <TileTitle icon={Megaphone}>Meta and Google ad campaigns</TileTitle>
          <span className="relative block flex-1"><span className="absolute inset-0"><Photo photo={visuals.photos.campaign} sizes="320px" /></span></span>
        </span>
        <span className={`${tile} flex flex-col`}>
          <TileTitle icon={LayoutTemplate}>{landingPage}</TileTitle>
          <span className="relative block min-h-16 flex-1"><span className="absolute inset-0"><Photo photo={visuals.photos.closing} sizes="200px" /></span></span>
          <span className="grid gap-1.5 p-2.5">
            <span className="text-sm font-bold leading-5">{visual.page.heading}</span>
            {visual.page.fields.map((field) => (
              <span key={field} className="rounded-md border border-slate-300 px-2.5 py-1 text-[13px] leading-5 text-slate-600">{field}</span>
            ))}
            <span className="rounded-md bg-(--ind-accent) px-2.5 py-1.5 text-center text-[13px] font-bold leading-5">{visual.page.action}</span>
          </span>
        </span>
      </span>
      <span className={`${tile} mt-2.5 block`}>
        <TileTitle icon={TrendingUp}>{weeklyReport}</TileTitle>
        <span className="grid grid-cols-2 border-t border-slate-200">
          {visual.report.map(({ label, icon: Icon }, index) => (
            <span key={label} className={`flex items-center gap-2 px-3 py-3 text-[13px] font-semibold leading-4 @max-[278px]:px-2.5 @max-[278px]:text-xs ${index % 2 ? "border-l border-slate-200" : ""} ${index > 1 ? "border-t border-slate-200" : ""} ${index === visual.report.length - 1 && index % 2 === 0 ? "col-span-2" : ""}`}>
              <Icon className="h-[1.125rem] w-[1.125rem] shrink-0 text-(--ind-deep)" />{label}
            </span>
          ))}
        </span>
      </span>
    </div>
  );
}

const channels: { label: string; icon: ComponentType<{ className?: string }> }[] = [
  { label: "Instagram", icon: InstagramLogo },
  { label: "Facebook", icon: FacebookLogo },
  { label: "WhatsApp", icon: WhatsAppLogo },
  { label: "Website", icon: Globe },
];

/** Four channels, one conversation. */
function OmniStage({ visual, visuals }: StageProps<"omni">) {
  return (
    <div className={frame} aria-hidden="true">
      <span className="grid grid-cols-4 pb-3.5 pt-1">
        {channels.map(({ label, icon: Icon }) => (
          <span key={label} className="flex flex-col items-center gap-1.5 text-xs font-semibold leading-4 @max-[278px]:text-[10px]">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-(--ind-navy)"><Icon className="h-6 w-6" /></span>
            {label}
          </span>
        ))}
      </span>
      <span className={`${tile} flex flex-1 flex-col`}>
        <span className="relative block min-h-36 flex-1 sm:min-h-60"><span className="absolute inset-0"><Photo photo={visuals.photos.sharePhone ?? visuals.photos.share} sizes="100vw" /></span></span>
        <span className="grid grid-cols-2">
          {visual.shares.map(({ label, icon: Icon }, index) => (
            <span key={label} className={`flex items-center gap-2 px-3 py-3 text-[13px] font-semibold leading-4 @max-[278px]:px-2.5 @max-[278px]:text-xs ${index % 2 ? "border-l border-slate-200" : ""} ${index > 1 ? "border-t border-slate-200" : ""} ${index === visual.shares.length - 1 && index % 2 === 0 ? "col-span-2" : ""}`}>
              <Icon className="h-[1.125rem] w-[1.125rem] shrink-0 text-(--ind-deep)" />{label}
            </span>
          ))}
        </span>
        <span className="flex flex-wrap gap-x-4 gap-y-1.5 border-t border-slate-200 px-3 py-3">
          {visual.captures.map((label) => (
            <span key={label} className="inline-flex items-center gap-1.5 text-[13px] font-medium leading-4 text-slate-700">
              <Check className="h-4 w-4 text-lime-700" strokeWidth={2.75} />{label}
            </span>
          ))}
        </span>
      </span>
    </div>
  );
}

function PhoneStage({ visual, ...rest }: Omit<StageProps<"call">, "visual"> & { visual: SolutionVisual }) {
  if (visual.stage === "call") return <CallStage visual={visual} {...rest} />;
  if (visual.stage === "campaign") return <CampaignStage visual={visual} {...rest} />;
  return <OmniStage visual={visual} {...rest} />;
}

export default PhoneStage;
