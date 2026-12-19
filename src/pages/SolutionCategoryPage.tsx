import { ArrowRight, CheckCircle2 } from "lucide-react";
import { Link } from "react-router-dom";
import { useCurrentRegion } from "../context/RegionContext";
import { regionalizePath } from "../data/regions";
import { getSolutionGroup } from "../data/solutions";

type SolutionCategoryPageProps = {
  slug: string;
};

function SolutionCategoryPage({ slug }: SolutionCategoryPageProps) {
  const solution = getSolutionGroup(slug);
  const region = useCurrentRegion();

  if (!solution) return null;

  return (
    <div className="bg-white text-slate-900">
      <section className="border-b border-slate-100 bg-gradient-to-br from-slate-50 via-white to-cyan-50/70 py-20 md:py-28">
        <div className="mx-auto max-w-7xl px-6 md:px-12">
          <div className="max-w-4xl md:max-w-none">
            <p className="mb-6 inline-flex items-center gap-3 rounded-full border border-blue-200 bg-blue-50 px-5 py-2 text-base font-extrabold uppercase tracking-[0.28em] text-blue-700 shadow-sm">
              <span className="h-2.5 w-2.5 rounded-full bg-cyan-400 shadow-[0_0_0_4px_rgba(34,211,238,0.15)]" />
              Solutions
            </p>
            <h1 className="max-w-4xl text-4xl font-semibold leading-tight text-slate-900 md:max-w-none md:max-lg:text-balance md:text-5xl lg:whitespace-nowrap">
              {solution.title}
            </h1>
            <p className="mt-6 max-w-4xl text-justify text-xl leading-8 text-slate-600 md:text-2xl md:leading-9">
              {solution.intro}
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <a
                href="#included-services"
                className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-6 py-3 font-semibold text-slate-950 transition-colors hover:bg-cyan-400"
              >
                See what is included
                <ArrowRight className="h-4 w-4" />
              </a>
            </div>
          </div>
        </div>
      </section>

      <section className="py-16 md:py-20">
        <div className="mx-auto grid max-w-7xl gap-10 px-6 md:grid-cols-[0.8fr_1.2fr] md:px-12">
          <div>
            <p className="mb-3 text-base font-bold uppercase tracking-[0.18em] text-blue-700">
              What this helps with
            </p>
            <h2 className="text-3xl font-semibold text-slate-900 md:text-4xl">
              A clearer path from problem to result
            </h2>
          </div>
          <ul className="grid gap-4 sm:grid-cols-3 md:grid-cols-1 lg:grid-cols-3">
            {solution.outcomes.map((outcome) => (
              <li
                key={outcome}
                className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-lg leading-8 text-slate-700"
              >
                <CheckCircle2 className="mb-4 h-6 w-6 text-cyan-600" />
                {outcome}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="included-services" className="scroll-mt-28 bg-slate-50 py-16 md:py-24">
        <div className="mx-auto max-w-7xl px-6 md:px-12">
          <div className="mb-10 max-w-3xl md:max-w-none">
            <p className="mb-3 text-base font-bold uppercase tracking-[0.18em] text-blue-700">
              Services in this solution
            </p>
            <h2 className="text-3xl font-semibold text-slate-900 md:max-lg:text-balance md:text-4xl lg:whitespace-nowrap">
              Choose one service or connect them together
            </h2>
            <p className="mt-4 text-xl leading-9 text-slate-600">
              We can solve a specific gap or build a joined-up system around the tools and processes you already have.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {solution.services.map((service) => {
              const className =
                "group flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-7 shadow-sm transition-all hover:-translate-y-1 hover:border-cyan-300 hover:shadow-lg";
              const content = (
                <>
                  <h3 className="text-2xl font-semibold text-slate-900 group-hover:text-blue-700">
                    {service.title}
                  </h3>
                  <p className="mt-4 flex-1 text-lg leading-8 text-slate-600">
                    {service.description}
                  </p>
                  <span className="mt-6 inline-flex items-center gap-2 font-semibold text-blue-700">
                    View service
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </span>
                </>
              );

              return service.external ? (
                <a
                  key={service.title}
                  href={service.path}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={className}
                >
                  {content}
                </a>
              ) : (
                <Link
                  key={service.title}
                  // On /solutions/<slug>/<region>, link to the same region's service or product page.
                  to={region ? regionalizePath(service.path, region.slug) : service.path}
                  className={className}
                >
                  {content}
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <section className="bg-[#0b1538] py-16 text-white md:py-20">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-8 px-6 md:flex-row md:items-center md:px-12">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-semibold md:text-4xl">Not sure which service fits?</h2>
            <p className="mt-4 text-xl leading-9 text-slate-300">
              Tell us what is slowing the team down. We will help you identify a sensible first step.
            </p>
          </div>
          <Link
            to="/contact"
            className="inline-flex w-fit items-center gap-2 rounded-lg bg-cyan-400 px-6 py-3 font-semibold text-slate-950 transition-colors hover:bg-cyan-300"
          >
            Discuss your requirements
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}

export default SolutionCategoryPage;
