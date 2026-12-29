import type { BillingCycle } from "../../utils/billing";
import BillingToggle from "./BillingToggle";

type BillingBarProps = {
  value: BillingCycle;
  onChange: (cycle: BillingCycle) => void;
  /** What yearly saves, to follow "You save": "up to $699". */
  saving: string;
  className?: string;
};

/** The Monthly / Yearly switch in the middle, with a line about the free month below it, or two where there is less room. Both texts are always there and take the same room, so the cards below never move. */
function BillingBar({ value, onChange, saving, className = "" }: BillingBarProps) {
  const isYearly = value === "yearly";

  return (
    <div className={`@container flex flex-wrap items-center gap-3 md:flex-col md:text-center ${className}`}>
      <BillingToggle value={value} onChange={onChange} />
      <div className="grid text-[0.9375rem] leading-6 max-md:text-[clamp(0.75rem,3.4vw,0.875rem)] max-md:leading-5">
        <p className={`text-balance text-slate-600 [grid-area:1/1] ${isYearly ? "invisible" : ""}`}>
          Choose yearly and get 12 months <span className="@max-2xl:block">of service for the price of 11.</span>
        </p>
        <div role="status" className="[grid-area:1/1]">
          <p
            className={`font-bold text-(--primary-navy) max-md:origin-left ${isYearly ? "transition duration-300 ease-[cubic-bezier(0.34,1.7,0.64,1)] motion-reduce:transition-none" : "invisible scale-90 opacity-0"}`}
          >
            <span aria-hidden="true">🎉 </span>
            Congratulations!{" "}
            <span className="whitespace-nowrap">
              You&apos;ve unlocked <span className="text-cyan-700">1 month FREE!</span>
            </span>{" "}
            <span className="whitespace-nowrap @max-2xl:block">
              You save <span className="text-cyan-700">{saving}.</span>
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}

export default BillingBar;
