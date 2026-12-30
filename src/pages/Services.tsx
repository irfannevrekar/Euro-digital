import Link from "../components/region/Link";
import { phoneTitle } from "../components/industry/phone/headingSize";
import PhoneRow from "../components/phone/PhoneRow";
import { solutionGroups } from "../data/solutions";

function Services() {
  return (
    <section className="bg-gradient-to-b from-white to-cyan-50/30 py-20 max-md:pb-12 max-md:pt-8 md:py-28">
      <div className="ph-gutter mx-auto max-w-7xl px-6 md:px-12">
        <header className="ph-head mx-auto max-w-4xl text-center">
          <p className="ph-eyebrow mb-4 text-sm font-semibold uppercase tracking-[0.2em] text-blue-600">
            Services
          </p>
          <h1 className="ph-title mb-6 text-4xl font-bold text-slate-800 md:text-5xl lg:text-6xl" style={phoneTitle("Marketing, engagement, and automation services")}>
            Marketing, engagement, and automation services
          </h1>
          <p className="ph-text text-lg leading-8 text-slate-600 md:text-xl">
            Start with the problem you need to solve. We can help with a single
            service or connect marketing, customer conversations, and internal
            processes into a system your team can manage day to day.
          </p>
        </header>

        <div className="mt-20 space-y-20 max-md:mt-9 max-md:space-y-9">
          {solutionGroups.map((group) => (
            <section key={group.title} aria-labelledby={group.title.replaceAll(" ", "-").toLowerCase()}>
              <div className="mb-8 flex max-w-5xl flex-col justify-between gap-4 max-md:mb-4 max-md:gap-0 md:flex-row md:items-end">
                <div className="max-w-3xl">
                  <h2
                    id={group.title.replaceAll(" ", "-").toLowerCase()}
                    className="ph-title mb-3 text-3xl font-bold text-slate-800 md:text-4xl"
                    style={phoneTitle(group.title)}
                  >
                    {group.title}
                  </h2>
                  <p className="ph-text text-lg leading-7 text-slate-600">{group.shortDescription}</p>
                </div>
                <Link
                  to={`/solutions/${group.slug}`}
                  className="shrink-0 font-semibold text-blue-700 hover:text-blue-800 max-md:py-2.5"
                >
                  View this solution
                </Link>
              </div>

              <PhoneRow label={group.title} className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
                {group.services.map((service) => {
                  const isExternal = service.external;
                  const className =
                    "ph-card ph-choice group rounded-2xl border border-gray-100 bg-white p-8 shadow-lg transition-transform hover:-translate-y-1";
                  const content = (
                    <>
                      <h3 className="mb-4 text-2xl font-semibold text-slate-800 group-hover:text-blue-700">
                        {service.title}
                      </h3>
                      <p className="mb-6 leading-7 text-slate-600">{service.description}</p>
                      <span className="font-semibold text-blue-700">
                        Learn more about {service.title}
                      </span>
                    </>
                  );

                  return isExternal ? (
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
                    <Link key={service.title} to={service.path} className={className}>
                      {content}
                    </Link>
                  );
                })}
              </PhoneRow>
            </section>
          ))}
        </div>
      </div>
    </section>
  );
}

export default Services;
