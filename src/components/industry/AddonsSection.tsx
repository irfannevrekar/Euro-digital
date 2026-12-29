import { Plus } from "lucide-react";
import type { IndustryItem } from "../../data/industries";
import type { IndustryVisuals } from "../../data/industryVisuals";
import AddonGraphic from "./graphics/AddonGraphic";
import { SectionHeading, Unbroken } from "./StoryParts";

/** Four modules waiting on one rail, ready to plug in. */
function AddonsSection({ industry, visuals }: { industry: IndustryItem; visuals: IndustryVisuals }) {
  return (
    <section className="bg-white py-16 md:py-24">
      <div data-agent-id="addons" className="mx-auto max-w-7xl px-6 md:px-12">
        <SectionHeading eyebrow="Add-ons" title="Add when you are ready" />

        <div className="relative mt-12 md:mt-14">
          <span className="absolute inset-x-0 top-0 hidden h-1 rounded-full bg-gradient-to-r from-(--ind-accent) to-(--ind-good) lg:block" aria-hidden="true" />
          <div className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-x-7">
            {industry.addons.map((addon, index) => (
              <div key={addon.title} className="group relative grid grid-cols-[7rem_minmax(0,1fr)] items-center gap-x-5 min-[380px]:grid-cols-[8.5rem_minmax(0,1fr)] sm:block lg:pt-10">
                <span className="absolute left-1/2 top-0 hidden h-10 border-l-2 border-dashed border-slate-300 transition-colors duration-300 group-hover:border-(--ind-accent) lg:block" aria-hidden="true" />
                <span className="absolute left-1/2 top-0 z-10 hidden h-8 w-8 -translate-x-1/2 -translate-y-[calc(50%-2px)] items-center justify-center rounded-full bg-white text-(--ind-deep) ring-2 ring-(--ind-accent) transition-colors duration-300 group-hover:bg-(--ind-accent) group-hover:text-(--ind-navy) lg:flex" aria-hidden="true">
                  <Plus className="h-4 w-4" />
                </span>
                <div className="row-span-2 rounded-2xl bg-(--ind-soft) p-2.5 ring-1 ring-slate-200 transition-shadow duration-300 group-hover:shadow-lg sm:p-5">
                  <AddonGraphic visual={visuals.addons[index]} />
                </div>
                <h3 className="self-end text-lg font-bold leading-6 text-slate-900 sm:mt-5 sm:text-xl sm:leading-7"><Unbroken text={addon.title} /></h3>
                <p className="mt-1.5 self-start leading-7 text-slate-600 sm:mt-2">{addon.description}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export default AddonsSection;
