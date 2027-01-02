import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import Link from "../components/region/Link";
import FAQ from "../components/FAQ";
import { phoneTitle } from "../components/industry/phone/headingSize";
import SmallPicture from "../components/phone/SmallPicture";
import { getFAQsByServiceId } from "../data/faqData";
import ServiceHeroVideo from "../components/ServiceHeroVideo";
import { CONSULTATION_BOOKING_URL } from "../constants/booking";
import { industries, industryPath } from "../data/industries";

function IndustrySpecificAI() {
  return (
    <>
      <ServiceHeroVideo
        videoUrl="https://player.mediadelivery.net/play/661416/78158008-7515-443f-a183-a54a8d3b3a3f"
        overlayTitle="Ready to Explore Industry Specific AI?"
        ctaLink={CONSULTATION_BOOKING_URL}
        thumbnail="/servicesImages/industry-specific-ai-thumbnail.webp"
      />

      {/* Industry Use Cases Section */}
      <section className="max-md:pb-12 max-md:pt-8 py-16 md:py-24 bg-white">
        <div data-agent-id="industry-list" className="ph-gutter max-w-7xl mx-auto px-6 md:px-12">
          {/* Heading */}
          <div className="ph-head text-center mb-16">
            <h1 className="ph-title text-4xl md:text-5xl font-bold text-slate-800 mb-4" style={phoneTitle("Everything Your Personal Secretary Should Do")}>
              Everything Your Personal Secretary Should Do
            </h1>
            <p className="ph-text text-lg text-slate-600 max-w-3xl mx-auto">
              EuroDigital Delivers The Infrastructure, Tooling, And Expertise Needed To Bring Great AI Products To Market - Fast.
            </p>
          </div>

          {/* Industry Cards Grid */}
          <div className="ph-photos grid md:grid-cols-3 gap-8">
            {industries.map((industry, index) => (
              <motion.div
                key={industry.slug}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: (index % 3) * 0.1 }}
                className="ph-photo bg-white hover:bg-cyan-50 rounded-2xl p-8 shadow-md hover:shadow-xl transition-all duration-300 flex flex-col"
              >
                <SmallPicture src={industry.image}>
                  <img
                    src={industry.image}
                    alt={industry.title}
                    className="w-full h-64 md:h-72 object-cover rounded-xl mb-6"
                    loading="lazy"
                  />
                </SmallPicture>
                <h3 className="text-2xl font-bold text-slate-800 mb-4">{industry.title}</h3>
                <p className="text-slate-600 mb-6 leading-relaxed flex-grow">
                  {industry.cardDescription}
                </p>
                <Link
                  to={industryPath(industry.slug)}
                  className="touch-target touch-feedback inline-flex w-fit items-center text-cyan-600 font-semibold hover:text-cyan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-600 rounded hover:underline"
                >
                  Learn More
                  <ArrowRight className="w-5 h-5 ml-2" aria-hidden="true" />
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      {getFAQsByServiceId("industry-specific") && (
        <FAQ
          faqs={getFAQsByServiceId("industry-specific")!.faqs}
          subtitle={getFAQsByServiceId("industry-specific")!.subtitle}
        />
      )}
    </>
  );
}

export default IndustrySpecificAI;
