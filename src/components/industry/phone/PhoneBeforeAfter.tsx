import { Check, X } from "lucide-react";
import type { IndustryItem } from "../../../data/industries";
import type { IndustryVisuals } from "../../../data/industryVisuals";
import { Unbroken } from "../StoryParts";
import PhoneChallenge from "./PhoneChallenge";
import { PhoneHeading } from "./PhoneParts";
import { useSlidingCards } from "./useSlidingCards";

const half = "px-4 py-3.5";
const label = "text-[15px] font-bold leading-5";
const drawing = "mx-auto my-2 w-40 @min-[500px]:w-52";

/** One card for each change, in the style of the solution cards: today on white, afterwards on navy. */
function PhoneBeforeAfter({ industry, visuals }: { industry: IndustryItem; visuals: IndustryVisuals }) {
  const track = useSlidingCards();

  return (
    <section data-agent-id="before-after" className="bg-white pt-12">
      <div className="px-5"><PhoneHeading eyebrow="Before and after" title="What changes for your team" /></div>
      <div className="@container">
        <div
          ref={track}
          role="region"
          aria-label="What changes for your team"
          tabIndex={0}
          className="scrollbar-hide isolate snap-x snap-mandatory scroll-px-5 overflow-x-auto overflow-y-hidden overscroll-x-contain pb-12 pt-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cyan-600"
        >
          {/* Two rows shared by all cards: the longest wording sets the height, so every card is the same. */}
          <ul className="grid w-max auto-cols-[calc(100cqw-3.5rem)] grid-flow-col grid-rows-[auto_auto] gap-x-2 pl-5 pr-9 @min-[500px]:grid-rows-1">
            {industry.beforeAfter.map((row, index) => {
              const challenge = (visuals.shifts ?? visuals.challenges)[index];
              return (
                <li key={row.today} className="row-span-2 grid snap-start snap-always grid-rows-subgrid @min-[500px]:row-span-1">
                  <div className="ind-swipe-art row-span-2 grid grid-rows-subgrid overflow-hidden rounded-3xl bg-(--ind-navy) p-3 shadow-[0_22px_40px_-26px_rgb(11_21_56/0.75)] @min-[500px]:row-span-1 @min-[500px]:grid-cols-2">
                    <div className={`${half} rounded-2xl bg-white text-slate-700`}>
                      <p className={label}>Today</p>
                      <div className={`${drawing} grayscale`}><PhoneChallenge challenge={challenge} /></div>
                      <p className="flex items-start gap-2 text-base leading-6">
                        <X className="mt-0.5 h-5 w-5 shrink-0 text-slate-500" aria-hidden="true" /><span className="text-balance"><Unbroken always text={row.today} /></span>
                      </p>
                    </div>
                    <div className={`${half} text-white`}>
                      <p className={label}>With Euro Digital</p>
                      <div className={drawing}><PhoneChallenge challenge={challenge} resolved /></div>
                      <p className="flex items-start gap-2 text-base font-semibold leading-6">
                        <Check className="mt-0.5 h-5 w-5 shrink-0 text-(--ind-good)" aria-hidden="true" /><span className="text-balance"><Unbroken always text={row.withEuroDigital} /></span>
                      </p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}

export default PhoneBeforeAfter;
