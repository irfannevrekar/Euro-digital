import LocationCard from "../components/LocationCard";
import { locationContainerClass, locationGridClass } from "../components/locationStyles";
import PageBanner from "../components/PageBanner";
import TestimonialsSection from "../components/TestimonialsSection";
import {
  getRegion,
  PRESENCE_PATH,
  regionalServiceGroups,
} from "../data/regions";

const SITE_URL = "https://www.eurodigi.ai";

type RegionalServicesPageProps = {
  slug: string;
};

function RegionalServicesPage({ slug }: RegionalServicesPageProps) {
  const region = getRegion(slug);

  if (!region) return null;

  const serviceSchema = {
    "@context": "https://schema.org",
    "@type": "Service",
    "@id": `${SITE_URL}${region.path}#service`,
    name: region.heading,
    serviceType: "AI Automation",
    description: region.seo.description,
    provider: { "@id": `${SITE_URL}/#organization` },
    areaServed: { "@type": "Place", name: region.name },
    url: `${SITE_URL}${region.path}`,
  };

  return (
    <div className="flex min-h-[calc(100vh-88px)] flex-col bg-white text-slate-900">
      <script type="application/ld+json">{JSON.stringify(serviceSchema)}</script>

      <PageBanner
        title={region.heading}
        breadcrumbs={[
          { label: "Home", to: "/" },
          { label: "Our Presence", to: PRESENCE_PATH },
          { label: region.name },
        ]}
      />

      <section className="flex-1 pb-22.5 pt-15 max-md:pb-12 max-md:pt-8">
        <div className={locationContainerClass}>
          {regionalServiceGroups.map((group, index) => (
            <div key={group.title} className={index > 0 ? "mt-13.75 max-md:mt-8" : undefined}>
              <h2
                className="text-2xl font-semibold leading-8"
                style={{ color: "var(--primary-navy)" }}
              >
                {group.title}
              </h2>
              <span className="mt-4.5 block h-0.75 w-10 bg-cyan-500 max-md:mt-2" aria-hidden="true" />

              <ul className={`ph-list mt-7.25 max-md:mt-4 ${locationGridClass}`}>
                {group.items.map((item) => (
                  <li key={item.slug}>
                    <LocationCard to={item.path(region.slug)} title={`${item.title} ${region.name}`} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <TestimonialsSection />
    </div>
  );
}

export default RegionalServicesPage;
