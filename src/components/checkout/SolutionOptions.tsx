import { ChevronDown, Megaphone, MessageSquare, PhoneCall } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { industryPricing, type SolutionKind, type SolutionPrice } from "../../data/industryPricing";
import type { IndustryItem } from "../../data/industries";
import { formatPrice } from "../../utils/billing";
import { findSize, formatChatbots, getPrices, type Selection } from "../../utils/industryQuote";
import { SubscriptionPrice, YearlySaving } from "../billing/SubscriptionPrice";
import { CheckBox, MiniLabel, StepCard, TickList } from "./CheckoutParts";

const icons: Record<SolutionKind, LucideIcon> = {
  "calling-agent": PhoneCall,
  "lead-generation": Megaphone,
  omnichannel: MessageSquare,
};

type SolutionOptionsProps = {
  industry: IndustryItem;
  selection: Selection;
  onToggle: (position: number) => void;
  onPickSize: (position: number, chatbots?: number) => void;
  error?: string;
};

function SizeOption({ size, checked, onChange }: { size: SolutionPrice; checked: boolean; onChange: () => void }) {
  return (
    <label
      className={`flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border-[1.5px] bg-white px-3.5 py-2.5 transition-colors motion-reduce:transition-none ${checked ? "border-cyan-700" : "border-slate-200 hover:border-slate-400"}`}
    >
      <input
        type="radio"
        name="chatbots"
        checked={checked}
        onChange={onChange}
        className="h-[1.125rem] w-[1.125rem] shrink-0 cursor-pointer accent-(--primary-navy-dark) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-700"
      />
      <span className="whitespace-nowrap text-[0.9375rem] font-bold text-slate-900">{formatChatbots(size.chatbots ?? 1)}</span>
      <span className="ml-auto whitespace-nowrap text-right text-[0.8125rem] text-slate-500 max-[359px]:whitespace-normal">{formatPrice(size.setup)} one-time setup</span>
    </label>
  );
}

function SolutionOptions({ industry, selection, onToggle, onPickSize, error }: SolutionOptionsProps) {
  const prices = getPrices(industry).solutions;
  const { bundle } = industryPricing;

  return (
    <StepCard step={1} title="Choose your solutions" error={error}>
      <p className="mb-5 text-[0.9375rem] leading-relaxed text-slate-500">
        Three solutions, set up, trained and managed by our team. Pick one or more
        {bundle.approved ? `; take all three and save ${bundle.percent}% on monthly fees.` : "."}
      </p>
      <div className="grid gap-4">
        {industry.solutions.map((solution, index) => {
          const position = index + 1;
          const { kind, sizes } = prices[index];
          const { setup, monthly, chatbots } = findSize(sizes, selection.chatbots);
          const Icon = icons[kind];
          const checked = selection.solutions.includes(position);
          const id = `solution-${position}`;

          return (
            <div
              key={solution.number}
              className={`rounded-[1.25rem] border-[1.5px] transition motion-reduce:transition-none ${checked ? "border-cyan-700 bg-[#f0fdff] shadow-[0_8px_24px_rgba(14,116,144,0.12)]" : "border-slate-200 bg-white hover:border-slate-400"}`}
            >
              <label className="grid cursor-pointer grid-cols-[auto_1fr] items-start gap-3 p-4 sm:grid-cols-[auto_auto_1fr] sm:gap-x-4 sm:gap-y-3.5 sm:p-5 md:grid-cols-[auto_auto_1fr_auto] md:p-6">
                <CheckBox
                  name="solution"
                  checked={checked}
                  onChange={() => onToggle(position)}
                  labelledBy={`${id}-title`}
                  describedBy={`${id}-price`}
                  className="mt-0.5 sm:mt-[0.7rem]"
                />
                <span className="hidden h-11 w-11 items-center justify-center rounded-xl bg-(--primary-navy-dark) text-white sm:inline-flex">
                  <Icon className="h-[1.375rem] w-[1.375rem]" aria-hidden="true" />
                </span>
                <span className="grid min-w-0 gap-1">
                  <span className="mb-1 text-xs font-bold uppercase tracking-[0.16em] text-blue-700">Solution {solution.number}</span>
                  <span id={`${id}-title`} className="text-lg font-bold leading-[1.35] text-slate-900">{solution.title}</span>
                  <span className="font-semibold text-slate-700">{solution.subtitle}</span>
                  <span className="text-[0.9375rem] leading-relaxed text-slate-500">{solution.summary}</span>
                </span>
                <span id={`${id}-price`} className="col-start-2 grid gap-0.5 sm:col-start-3 md:col-start-auto md:whitespace-nowrap md:text-right">
                  <span className="text-xl font-bold text-slate-900">
                    <SubscriptionPrice monthly={monthly} cycle={selection.cycle} />
                    <span className="text-[0.8125rem] font-medium text-slate-500">/month</span>
                  </span>
                  <span className="text-[0.8125rem] text-slate-500">Recurring fee</span>
                  {/* Does not widen the column while monthly is chosen, so that the text beside it keeps its lines. */}
                  <span className={`md:whitespace-normal ${selection.cycle === "yearly" ? "md:w-[9.25rem] md:justify-self-end" : "md:w-0 md:min-w-full"}`}>
                    <YearlySaving monthly={monthly} cycle={selection.cycle} className="pb-1.5 pt-0! text-[0.8125rem]" />
                  </span>
                  <span className="text-[0.8125rem] text-slate-500">+ {formatPrice(setup)} one-time setup</span>
                </span>
              </label>

              {sizes.length > 1 && (
                <div role="radiogroup" aria-label={`Number of chatbots in ${solution.title}`} className="mx-4 mb-5 grid gap-2.5 sm:mx-5 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                  {sizes.map((size) => (
                    <SizeOption
                      key={size.chatbots}
                      size={size}
                      checked={checked && size.chatbots === chatbots}
                      onChange={() => onPickSize(position, size.chatbots)}
                    />
                  ))}
                </div>
              )}

              <details className="group mx-4 border-t border-dashed border-slate-200 sm:mx-5">
                <summary aria-label={`What's included in ${solution.title}`} className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded py-3 text-sm font-semibold text-cyan-700 hover:underline [&::-webkit-details-marker]:hidden">
                  What&apos;s included
                  <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
                </summary>
                <div className="grid gap-6 pb-6 pt-1 md:grid-cols-[1.3fr_1fr]">
                  <div>
                    <MiniLabel>What it does</MiniLabel>
                    <TickList items={solution.whatItDoes} />
                  </div>
                  <div>
                    <MiniLabel>You get</MiniLabel>
                    <ul className="mb-5 grid list-disc gap-1.5 pl-[1.1rem] text-[0.9375rem] text-slate-700 marker:text-cyan-700">
                      {solution.youGet.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                    <MiniLabel>How it flows</MiniLabel>
                    <ol className="grid gap-2">
                      {solution.steps.map((step, stepIndex) => (
                        <li key={step} className="flex items-center gap-2.5 text-[0.9375rem] text-slate-700">
                          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cyan-100 text-xs font-bold text-cyan-700" aria-hidden="true">
                            {stepIndex + 1}
                          </span>
                          {step}
                        </li>
                      ))}
                    </ol>
                  </div>
                </div>
              </details>
            </div>
          );
        })}
      </div>
    </StepCard>
  );
}

export default SolutionOptions;
