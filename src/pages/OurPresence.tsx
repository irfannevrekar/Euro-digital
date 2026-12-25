import LocationCard from "../components/LocationCard";
import { locationContainerClass, locationGridClass } from "../components/locationStyles";
import PageBanner from "../components/PageBanner";
import { usePhoneSlides } from "../components/phone/usePhoneSlides";
import TestimonialsSection from "../components/TestimonialsSection";
import { regions } from "../data/regions";

function OurPresence() {
  const { track, region: row } = usePhoneSlides({ label: "Our Presence" });

  return (
    <div className="flex min-h-[calc(100vh-88px)] flex-col bg-white text-slate-900">
      <PageBanner title="Our Presence" breadcrumbs={[{ label: "Home", to: "/" }, { label: "Our Presence" }]} />

      <section className="flex-1 pb-22.5 pt-15 max-md:pb-8 max-md:pt-8">
        <div className={locationContainerClass}>
          <div ref={track} className="ph-track" {...row}>
          <ul className={`ph-row ${locationGridClass}`}>
            {regions.map((region) => (
              <li key={region.slug}>
                <LocationCard
                  to={region.path}
                  title={region.name}
                  image={region.image}
                  imageAlt={region.imageAlt}
                  titleAs="h2"
                />
              </li>
            ))}
          </ul>
          </div>
        </div>
      </section>

      <TestimonialsSection />
    </div>
  );
}

export default OurPresence;
