import type { IndustryItem } from "../../data/industries";
import type { BillingCycle } from "../../utils/billing";
import { getPrices } from "../../utils/industryQuote";
import { SubscriptionPrice, YearlySaving } from "../billing/SubscriptionPrice";
import { CheckBox, StepCard } from "./CheckoutParts";

type AddonOptionsProps = {
  industry: IndustryItem;
  selected: number[];
  cycle: BillingCycle;
  onToggle: (position: number) => void;
};

function AddonOptions({ industry, selected, cycle, onToggle }: AddonOptionsProps) {
  const prices = getPrices(industry).addons;

  return (
    <StepCard step={2} title="Add when you are ready" note="(optional add-ons)">
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        {industry.addons.map((addon, index) => {
          const position = index + 1;
          const checked = selected.includes(position);
          const id = `addon-${position}`;

          return (
            <label
              key={addon.title}
              className={`grid cursor-pointer grid-cols-[auto_1fr] content-start gap-x-3.5 gap-y-1.5 rounded-2xl border-[1.5px] px-[1.125rem] py-4 transition-colors motion-reduce:transition-none ${checked ? "border-cyan-700 bg-[#f0fdff]" : "border-slate-200 bg-white hover:border-slate-400"}`}
            >
              <CheckBox
                name="addon"
                checked={checked}
                onChange={() => onToggle(position)}
                labelledBy={`${id}-title`}
                describedBy={`${id}-price`}
                className="mt-px"
              />
              <span className="grid gap-1">
                <span id={`${id}-title`} className="font-bold text-slate-900">{addon.title}</span>
                <span className="text-sm leading-normal text-slate-500">{addon.description}</span>
              </span>
              <span id={`${id}-price`} className="col-start-2 text-[0.9375rem] font-bold text-slate-900">
                + <SubscriptionPrice monthly={prices[index]} cycle={cycle} />
                <span className="text-[0.8125rem] font-medium text-slate-500">/month, recurring</span>
                <YearlySaving monthly={prices[index]} cycle={cycle} className="text-[0.8125rem] font-normal" />
              </span>
            </label>
          );
        })}
      </div>
    </StepCard>
  );
}

export default AddonOptions;
