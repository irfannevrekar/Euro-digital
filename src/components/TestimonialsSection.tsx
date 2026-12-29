import {
  BriefcaseBusiness,
  Building2,
  Cpu,
  Landmark,
  Lightbulb,
  Quote,
  Truck,
} from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { usePhoneSlides } from "./phone/usePhoneSlides";

const testimonials = [
  {
    field: "Business operations",
    icon: BriefcaseBusiness,
    image: "/testimonials/business-operations.png",
    highlight: "less time fixing problems and more time making decisions.",
    text: "We were putting in long hours, following up late, and switching between tools that didn’t work together. EuroDigital streamlined our workflows. Now we spend less time fixing problems and more time making decisions.",
  },
  {
    field: "Real estate",
    icon: Building2,
    image: "/testimonials/real-estate.png",
    highlight: "respond sooner and keep conversations organized",
    text: "We were losing interested leads because we couldn’t reply quickly enough. EuroDigital helped us respond sooner and keep conversations organized, so follow-ups no longer fall through the cracks.",
  },
  {
    field: "Logistics",
    icon: Truck,
    image: "/testimonials/logistics.png",
    highlight: "more control to day-to-day operations",
    text: "We were stuck reacting to repetitive tasks and inconsistent customer experiences. EuroDigital helped bring more control to day-to-day operations and made the business feel easier to scale.",
  },
  {
    field: "Technology",
    icon: Cpu,
    image: "/testimonials/technology.png",
    highlight: "strengthen the foundation",
    text: "Our systems worked when we were small, but growth exposed the gaps. EuroDigital helped us strengthen the foundation without adding more complexity.",
  },
  {
    field: "Financial services",
    icon: Landmark,
    image: undefined,
    highlight: "clearer, more efficient setup",
    text: "We knew our systems were holding us back. EuroDigital brought our tools and workflows together into a clearer, more efficient setup.",
  },
  {
    field: "Consulting",
    icon: Lightbulb,
    image: undefined,
    highlight: "clearer view of what needed attention next",
    text: "As we grew, our workflows became harder to manage. EuroDigital aligned our systems and gave us a clearer view of what needed attention next.",
  },
];

function TestimonialsSection() {
  const [index, setIndex] = useState(0);
  const [visibleCards, setVisibleCards] = useState(1);
  const [testimonialBackgrounds, setTestimonialBackgrounds] = useState<{
    active: string | null;
    outgoing: string | null;
  }>({ active: null, outgoing: null });
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  // On phones the row slides by itself, and the page number follows it instead of the other way round.
  const { track, region } = usePhoneSlides({ label: "Swipe through testimonials" });
  const slidesByItself = () => track.current !== null && track.current.scrollWidth > track.current.clientWidth + 1 && getComputedStyle(track.current).overflowX === "auto";

  const setTestimonialBackground = (next: string | null) => {
    setTestimonialBackgrounds((current) => {
      if (current.active === next) return current;
      const outgoing = current.active ?? current.outgoing;
      return { active: next, outgoing: outgoing === next ? null : outgoing };
    });
  };

  useEffect(() => {
    const updateVisibleCards = () => {
      setVisibleCards(window.innerWidth >= 1024 ? 3 : window.innerWidth >= 768 ? 2 : 1);
    };

    updateVisibleCards();
    window.addEventListener("resize", updateVisibleCards);
    return () => window.removeEventListener("resize", updateVisibleCards);
  }, []);

  const totalPages = Math.ceil(testimonials.length / visibleCards);

  const activePage = Math.min(index, totalPages - 1);

  const handleSwipeStart = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "touch" || slidesByItself()) return;
    if ((event.target as HTMLElement).closest("button, a, input, textarea, select")) return;
    swipeStartRef.current = { x: event.clientX, y: event.clientY };
  };

  const handleSwipeEnd = (event: PointerEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start || event.pointerType !== "touch") return;

    const deltaX = event.clientX - start.x;
    const deltaY = event.clientY - start.y;
    if (Math.abs(deltaX) < 48 || Math.abs(deltaX) < Math.abs(deltaY) * 1.25) return;

    setIndex((currentIndex) =>
      Math.max(0, Math.min(currentIndex + (deltaX < 0 ? 1 : -1), totalPages - 1)),
    );
  };

  const cardStep = () => {
    const [first, second] = track.current?.firstElementChild?.children ?? [];
    return (second as HTMLElement).offsetLeft - (first as HTMLElement).offsetLeft;
  };

  const handleScroll = () => {
    if (slidesByItself()) setIndex(Math.round(track.current!.scrollLeft / cardStep()));
  };

  const showPage = (page: number) => {
    if (slidesByItself()) track.current!.scrollTo({ left: page * cardStep(), behavior: "smooth" });
    else setIndex(page);
  };

  return (
    <section
      id="testimonials"
      data-agent-id="testimonials"
      className="ph-testimonials relative scroll-mt-32 overflow-hidden bg-[#0b1538] pb-20 pt-32 md:pb-24 md:pt-36"
      style={{
        backgroundImage:
          "radial-gradient(circle at 50% 120%, rgba(6, 182, 212, 0.22), transparent 32%)",
      }}
    >
      {testimonialBackgrounds.outgoing && (
        <div
          key={`testimonial-background-out-${testimonialBackgrounds.outgoing}`}
          className="pointer-events-none absolute inset-0 z-0 bg-cover bg-center animate-[testimonial-background-out_450ms_ease-in-out_forwards]"
          style={{
            backgroundImage: `linear-gradient(rgba(11,21,56,0.76), rgba(11,21,56,0.76)), url("${testimonialBackgrounds.outgoing}")`,
          }}
          onAnimationEnd={() => setTestimonialBackgrounds((current) =>
            current.outgoing === testimonialBackgrounds.outgoing
              ? { ...current, outgoing: null }
              : current,
          )}
          aria-hidden="true"
        />
      )}
      {testimonialBackgrounds.active && (
        <div
          key={`testimonial-background-in-${testimonialBackgrounds.active}`}
          className="pointer-events-none absolute inset-0 z-0 bg-cover bg-center animate-[testimonial-background-in_450ms_ease-in-out_forwards]"
          style={{
            backgroundImage: `linear-gradient(rgba(11,21,56,0.76), rgba(11,21,56,0.76)), url("${testimonialBackgrounds.active}")`,
          }}
          aria-hidden="true"
        />
      )}
      <div className="ph-gutter relative z-10 mx-auto max-w-6xl px-10 md:px-16">
        <div className="ph-head mb-10 text-center md:mb-12">
          <h2 className="ph-title text-4xl font-extrabold tracking-[-0.035em] text-white md:text-5xl">Testimonials</h2>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setIndex((currentIndex) => Math.max(currentIndex - 1, 0))}
            disabled={activePage === 0}
            className="touch-target touch-feedback absolute left-0 top-1/2 z-10 hidden -translate-x-[125%] -translate-y-1/2 items-center justify-center rounded-full border border-white/10 bg-white text-2xl text-slate-800 shadow-lg transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:bg-slate-400 disabled:opacity-60 lg:flex xl:-translate-x-[175%]"
            aria-label="Previous testimonials"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={() => setIndex((currentIndex) => Math.min(currentIndex + 1, totalPages - 1))}
            disabled={activePage === totalPages - 1}
            className="touch-target touch-feedback absolute right-0 top-1/2 z-10 hidden translate-x-[125%] -translate-y-1/2 items-center justify-center rounded-full border border-white/10 bg-white text-2xl text-slate-800 shadow-lg transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:bg-slate-400 disabled:opacity-60 lg:flex xl:translate-x-[175%]"
            aria-label="Next testimonials"
          >
            ›
          </button>

          <div
            ref={track}
            className="ph-track overflow-hidden touch-pan-y"
            onScroll={handleScroll}
            onPointerDown={handleSwipeStart}
            onPointerUp={handleSwipeEnd}
            onPointerCancel={() => { swipeStartRef.current = null; }}
            role="region"
            aria-label="Swipe through testimonials"
            {...region}
          >
            <div
              className="ph-row flex transition-transform duration-500 ease-out"
              style={{ transform: `translateX(-${activePage * (100 / visibleCards)}%)` }}
            >
              {testimonials.map((testimonial) => {
                const highlightIndex = testimonial.text.indexOf(testimonial.highlight);
                return (
                <article key={testimonial.field} className="w-full shrink-0 px-3 md:w-1/2 lg:w-1/3">
                  <div
                    className="ph-quote group/testimonial flex h-full min-h-[25rem] flex-col rounded-2xl border border-slate-100 bg-white/90 p-6 text-left shadow-[0_12px_35px_rgba(0,0,0,0.16)] transition-[border-color,box-shadow] duration-300 hover:border-cyan-200 hover:shadow-[0_18px_42px_rgba(0,0,0,0.22)] md:min-h-[26rem] md:p-7"
                    onPointerEnter={() => {
                      // Under a finger that slides the row, the photo would only flash.
                      if (!slidesByItself()) setTestimonialBackground(testimonial.image ?? null);
                    }}
                    onPointerLeave={() => setTestimonialBackground(null)}
                  >
                    <Quote className="ph-quote-mark md:hidden" fill="currentColor" strokeWidth={0} aria-hidden="true" />
                    <span className="font-serif text-4xl leading-none text-cyan-600 max-md:hidden" aria-hidden="true">“</span>
                    <p className={`ph-quote-text mt-3 flex-1 text-[0.95rem] leading-7 text-slate-700 ${testimonial.text.length < 160 ? "ph-quote-short" : ""}`}>
                      {highlightIndex >= 0 ? (
                        <>
                          {testimonial.text.slice(0, highlightIndex)}
                          <strong className="font-semibold text-cyan-800">
                            {testimonial.highlight}
                          </strong>
                          {testimonial.text.slice(highlightIndex + testimonial.highlight.length)}
                        </>
                      ) : testimonial.text}
                    </p>
                    <span className="mt-1 self-end font-serif text-4xl leading-none text-cyan-600 max-md:hidden" aria-hidden="true">”</span>
                    <div className="ph-quote-from mt-6 flex items-center gap-3 border-t border-slate-100 pt-4">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-50 text-cyan-700 ring-1 ring-inset ring-cyan-100 transition-colors duration-300 group-hover/testimonial:bg-cyan-100 group-hover/testimonial:text-cyan-800 motion-reduce:transition-none">
                        <testimonial.icon className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />
                      </span>
                      <p className="text-xs font-bold uppercase tracking-[0.12em] text-cyan-700">
                        {testimonial.field}
                      </p>
                    </div>
                  </div>
                </article>
                );
              })}
            </div>
          </div>
        </div>

        <div className="ph-dots mt-8 flex items-center justify-center gap-2" aria-label="Testimonial pages">
          {Array.from({ length: totalPages }, (_, page) => (
            <button
              type="button"
              key={page}
              onClick={() => showPage(page)}
              aria-label={`Show testimonial page ${page + 1}`}
              aria-current={activePage === page ? "true" : undefined}
              className="touch-target touch-feedback flex items-center justify-center rounded-full p-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
            ><span className={`block h-2 rounded-full transition-all ${activePage === page ? "w-8 bg-blue-500" : "w-2 bg-slate-300 hover:bg-white"}`} /></button>
          ))}
        </div>
      </div>
    </section>
  );
}

export default TestimonialsSection;
