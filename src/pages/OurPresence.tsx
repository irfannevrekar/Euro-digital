import LocationCard from "../components/LocationCard";
import { locationContainerClass, locationGridClass } from "../components/locationStyles";
import PageBanner from "../components/PageBanner";
import { usePhoneSlides } from "../components/phone/usePhoneSlides";
import TestimonialsSection from "../components/TestimonialsSection";
import { regions } from "../data/regions";

const pictured = regions.filter((region) => region.image);
const others = regions.filter((region) => !region.image);

function OurPresence() {
  const { track, region: row } = usePhoneSlides({ label: "Our Presence" });

  return (
    <div className="flex min-h-[calc(100vh-88px)] flex-col bg-white text-slate-900">
      <PageBanner title="Our Presence" breadcrumbs={[{ label: "Home", to: "/" }, { label: "Our Presence" }]} />

      <section className="flex-1 pb-22.5 pt-15 max-md:pb-8 max-md:pt-8">
        <div className={locationContainerClass}>
          <div ref={track} className="ph-track" {...row}>
          <ul className={`ph-row ${locationGridClass}`}>
            {pictured.map((region) => (
              <li key={region.slug}>
                <LocationCard region={region} />
              </li>
            ))}
          </ul>
          </div>
          {others.length > 0 && (
            <ul className={`ph-list mt-8 max-md:mt-6 ${locationGridClass}`}>
              {others.map((region) => (
                <li key={region.slug}>
                  <LocationCard region={region} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <TestimonialsSection />
    </div>
  );
}

export default OurPresence;
