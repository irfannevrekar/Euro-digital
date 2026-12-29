import { ArrowRight, AudioLines } from "lucide-react";
import { openBookingModal } from "../../constants/booking";
import type { IndustryItem } from "../../data/industries";
import type { IndustryVisuals } from "../../data/industryVisuals";
import Motif from "./graphics/Motif";
import { Live, Photo, Unbroken } from "./StoryParts";

const wave = [35, 60, 90, 50, 75, 100, 45, 80, 55, 95, 40, 70, 30, 65, 85, 45];

function ClosingSection({ industry, visuals }: { industry: IndustryItem; visuals: IndustryVisuals }) {
  const Lead = visuals.lead;

  return (
    <section className="relative overflow-hidden bg-(--ind-navy) text-white">
      <div className="relative h-60 md:absolute md:inset-y-0 md:right-0 md:h-auto md:w-[62%] md:[mask-image:linear-gradient(to_right,transparent,rgb(0_0_0/0.35)_30%,black_70%)]" aria-hidden="true">
        <Photo photo={visuals.photos.closing} sizes="(min-width: 768px) 58vw, 100vw" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0b1538] via-[#0b1538]/35 to-[#0b1538]/20 md:bg-none md:bg-[#0b1538]/25" />
      </div>
      <Motif emblem={visuals.emblem} className="inset-0 text-white opacity-[0.06] [mask-image:linear-gradient(to_right,black,transparent_60%)]" />

      <div data-agent-id="book-demo" className="relative mx-auto max-w-7xl px-6 pb-16 pt-6 md:px-12 md:py-28 lg:py-32">
        <div className="max-w-2xl md:w-3/5 lg:w-auto">
          <h2 className="text-balance text-3xl font-bold leading-tight tracking-tight md:text-5xl md:leading-[1.1]"><Unbroken text={industry.ctaHeading} /></h2>
          <p className="mt-5 max-w-xl text-lg leading-8 text-slate-200 md:text-xl">{industry.ctaDescription}</p>
          <div className="mt-9 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={openBookingModal}
              className="touch-target touch-feedback inline-flex w-fit cursor-pointer items-center gap-2 rounded-lg bg-cyan-400 px-7 py-3.5 font-semibold text-slate-950 transition-colors hover:bg-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b1538]"
            >
              Book a demo
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <Live className="absolute bottom-8 right-12 hidden rounded-full bg-(--ind-navy)/80 p-2.5 ring-1 ring-white/25 md:flex md:items-center md:gap-4">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-(--ind-accent) text-(--ind-navy)"><AudioLines className="h-6 w-6" /></span>
          <span className="flex h-9 w-28 items-center justify-between lg:w-36">
            {wave.map((height, index) => (
              <span key={index} className="ind-bar w-1 rounded-full bg-(--ind-accent)" style={{ height: `${height}%`, animationDelay: `${(index % 6) * 90}ms` }} />
            ))}
          </span>
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-(--ind-navy)"><Lead className="h-6 w-6" /></span>
        </Live>
      </div>
    </section>
  );
}

export default ClosingSection;
