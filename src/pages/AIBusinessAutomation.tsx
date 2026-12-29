import { motion } from "framer-motion";
import FAQ from "../components/FAQ";
import { getFAQsByServiceId } from "../data/faqData";
import ServiceHeroVideo from "../components/ServiceHeroVideo";
import { openBookingModal } from "../constants/booking";
import { phoneTitle } from "../components/industry/phone/headingSize";
import PhoneRow from "../components/phone/PhoneRow";
import PlanOffer from "../components/PlanOffer";
import { paymentLink } from "../constants/payment";
import BillingSelector from "../components/billing/BillingSelector";
import { RecurringNote, SubscriptionPrice, YearlySaving } from "../components/billing/SubscriptionPrice";
import { plans } from "../data/plans";

const offer = "Save up to 35% when you add AI Digital Marketing & Business Promotion.";

function AIBusinessAutomation() {
  const serviceData = {
    id: "ai-business-automation",
    title: "AI Business Automation",
    description:
      "EuroDigital's AI Business Automation solutions are built to eliminate repetitive tasks and optimize your internal workflows. We analyze your business processes and design automation systems that save time, reduce errors, and allow your team to focus on high-value work.",
    video:
      "https://player.mediadelivery.net/play/661416/aba8e1cb-c5df-4c8e-8d47-a8bf6d066411",
    features: [
      "Lead capture, routing, and automated follow-ups",
      "CRM automation and third-party tool integrations",
      "Internal workflow automation",
      "Data processing and reporting",
      "Task management and operational optimisation",
      "Industry-Specific AI",
    ],
    detailedDescription:
      "Each automation is customised to your business needs, ensuring efficiency without disrupting your current operations.",
    primaryButtonText: "Talk to us",
  };

  return (
    <>
      <ServiceHeroVideo
        videoUrl={serviceData.video}
        overlayTitle="Ready to Automate Your Business?"
        ctaLink="https://crm.eurodigital.ae/widget/bookings/web-booking-euro"
      />

      <section
        className="ph-hero py-16 md:py-28"
        style={{
          background:
            "linear-gradient(to right, white 50%, rgba(224, 242, 254, 0.6) 50%)",
        }}
      >
        <div className="max-w-7xl mx-auto px-6 md:px-8">
          {/* The photo is 60% wide on large screens and shrinks to stay inside narrower windows. */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.5 }}
            className="grid md:grid-cols-[49%_min(60%,1%_+_50vw_-_5rem)] gap-12 items-center"
          >
            <div className="space-y-3">
              <h1
                className="ph-title text-4xl md:text-5xl font-semibold"
                style={{ ...phoneTitle(serviceData.title), color: "var(--primary-navy)" }}
              >
                {serviceData.title}
              </h1>
              <p
                className="text-lg leading-relaxed"
                style={{ color: "var(--text-secondary)" }}
              >
                {serviceData.description}
              </p>

              {serviceData.features && (
                <div className="ph-points space-y-3 ml-4">
                  <ul className="space-y-2">
                    {serviceData.features.map((feature, idx) => (
                      <li key={idx} className="flex items-start gap-2 ">
                        <span
                          className="text-xs mt-1 "
                          style={{ color: "var(--text-tertiary)" }}
                        >
                          ●
                        </span>
                        <span style={{ color: "var(--text-secondary)" }}>
                          {feature}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {serviceData.detailedDescription && (
                <p
                  className="text-base leading-relaxed capitalize"
                  style={{ color: "var(--text-tertiary)" }}
                >
                  {serviceData.detailedDescription}
                </p>
              )}

              <div className="flex gap-4 pt-4 ">
                <button
                  onClick={openBookingModal}
                  className="ph-button touch-target touch-feedback rounded-full text-white font-medium px-6 py-2 shadow-lg transition-all hover:shadow-xl hover:scale-105 "
                  style={{ backgroundColor: "var(--primary-blue)" }}
                >
                  {serviceData.primaryButtonText}
                </button>
              </div>
            </div>

            <div className="relative ">
              <motion.img
                src="/servicesImages/Ai-business-automation.png"
                alt="AI Business Automation"
                className="w-full h-auto rounded-2xl shadow-2xl"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5 }}
              />
            </div>
          </motion.div>
        </div>
      </section>

      {/* Pricing Cards Section */}
      <section id="pricing" className="ph-section ph-plans py-16 md:py-24 bg-white scroll-mt-32">
        <div data-agent-id="pricing" className="ph-gutter max-w-7xl mx-auto px-6 md:px-12">
          {/* Heading */}
          <div className="ph-head mb-16 md:text-center">
            <h2 className="ph-title text-4xl md:text-5xl font-bold text-slate-900 leading-tight" style={phoneTitle("Pay only for what you use")}>
              Pay only for what you use
            </h2>
          </div>

          <BillingSelector plans={["automation-startup", "automation-business"]} className="-mt-8 mb-10 max-md:mb-6 max-md:mt-7" />

          <PhoneRow label="Pay only for what you use" className="grid md:grid-cols-3 gap-6">
            {/* AI Startup Card */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="ph-card ph-plan bg-white rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-all flex flex-col overflow-hidden"
            >
              <PlanOffer isSpace className="leading-6">{offer}</PlanOffer>
              <div className="ph-plan-top p-8 pb-4">
                <h3 className="text-2xl font-bold text-slate-900 mb-4">
                  AI Startup
                </h3>
                <p className="text-[15px] text-slate-600 mb-6 min-h-[40px] lg:max-xl:min-h-[4.25rem]">
                  For startups and growing businesses looking to automate basic
                  operations.
                </p>
                <div className="mb-4">
                  <SubscriptionPrice
                    monthly={plans["automation-startup"].monthly}
                    className="text-4xl font-bold text-slate-900"
                  />
                  <p className="text-sm text-slate-500 mt-1">
                    user/month
                    <RecurringNote />
                  </p>
                  <YearlySaving monthly={plans["automation-startup"].monthly} />
                </div>

                <div className="ph-plan-buttons flex gap-3 mb-8">
                  <a
                    {...paymentLink("automation-startup")}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <button className="bg-[#18b6e3] text-white px-5 py-2 rounded font-semibold text-sm transition-colors cursor-pointer">
                      Buy now
                    </button>
                  </a>
                  <a
                    href="https://crm.eurodigital.ae/widget/bookings/web-booking-euro"
                    onClick={(event) => {
                      event.preventDefault();
                      openBookingModal();
                    }}
                  >
                    <button className="bg-white text-slate-900 border border-slate-300 px-5 py-2 rounded font-semibold text-sm hover:bg-slate-50 transition-colors cursor-pointer">
                      Request a Demo
                    </button>
                  </a>
                </div>
              </div>

              <div className="ph-plan-list px-8 pb-10 flex-grow">
                <p className="text-sm font-bold text-slate-900 mb-4">
                  Plan highlights:
                </p>
                <ul className="space-y-3">
                  {[
                    "Basic dashboard",
                    "Limited API access",
                    "Email Support",
                    "2 Agents",
                    "Basic analytics",
                  ].map((feature, i) => (
                    <li
                      key={i}
                      className="flex gap-3 items-start text-[14px] text-slate-600"
                    >
                      <span className="text-slate-400 font-bold">✓</span>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </motion.div>

            {/* AI Business Card (Recommended) */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="ph-card ph-plan bg-white rounded-xl border border-gray-200 shadow-lg hover:shadow-xl transition-all flex flex-col overflow-hidden relative"
            >
              <PlanOffer className="leading-6">{offer}</PlanOffer>
              <div className="ph-plan-top p-8 pb-4">
                <h3 className="text-2xl font-bold text-slate-900 mb-4">
                  AI Business
                </h3>
                <p className="text-[15px] text-slate-600 mb-6 min-h-[40px] lg:max-xl:min-h-[4.25rem]">
                  For rapidly scaling businesses needing advanced features.
                </p>
                <div className="mb-4">
                  <SubscriptionPrice
                    monthly={plans["automation-business"].monthly}
                    className="text-4xl font-bold text-slate-900"
                  />
                  <p className="text-sm text-slate-500 mt-1">
                    user/month
                    <RecurringNote />
                  </p>
                  <YearlySaving monthly={plans["automation-business"].monthly} />
                </div>

                <div className="ph-plan-buttons flex gap-3 mb-8">
                  <a
                    {...paymentLink("automation-business")}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <button className="bg-[#18b6e3] text-white px-5 py-2 rounded font-semibold text-sm transition-colors cursor-pointer">
                      Buy now
                    </button>
                  </a>
                  <a
                    href="https://crm.eurodigital.ae/widget/bookings/web-booking-euro"
                    onClick={(event) => {
                      event.preventDefault();
                      openBookingModal();
                    }}
                  >
                    <button className="bg-white text-slate-900 border border-slate-300 px-5 py-2 rounded font-semibold text-sm hover:bg-slate-50 transition-colors cursor-pointer">
                      Request a Demo
                    </button>
                  </a>
                </div>
              </div>

              <div className="ph-plan-list px-8 pb-10 flex-grow">
                <p className="text-sm font-bold text-slate-900 mb-4">
                  Plan highlights:
                </p>
                <ul className="space-y-3">
                  {[
                    "Advanced dashboard",
                    "Priority API access",
                    "Live chat support",
                    "5 Agents",
                    "Advanced analytics",
                    "Custom branding",
                    "Call recording",
                  ].map((feature, i) => (
                    <li
                      key={i}
                      className="flex gap-3 items-start text-[14px] text-slate-600"
                    >
                      <span className="text-slate-400 font-bold">✓</span>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </motion.div>

            {/* AI Enterprise Card */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: 0.3 }}
              className="ph-card ph-plan bg-white rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-all flex flex-col overflow-hidden"
            >
              <PlanOffer isSpace className="leading-6">{offer}</PlanOffer>
              <div className="ph-plan-top p-8 pb-4">
                <h3 className="text-2xl font-bold text-slate-900 mb-4">
                  AI Enterprise
                </h3>
                <p className="text-[15px] text-slate-600 mb-6 min-h-[40px] lg:max-xl:min-h-[4.25rem] ">
                  Advanced solutions for large enterprises with custom needs.
                </p>
                <div className="mb-4">
                  <span className="text-4xl font-bold text-slate-900">
                    Custom
                  </span>
                  <p className="text-sm text-slate-500 mt-1">
                    per user/month, tailored quote
                  </p>
                  {/* The room of the lines under the other prices, so that all buttons are level. */}
                  <div aria-hidden className="invisible text-sm max-md:hidden">
                    <RecurringNote />
                    <YearlySaving monthly={plans["automation-startup"].monthly} />
                  </div>
                </div>
                <div className="ph-plan-buttons flex gap-3 mb-8">
                  <button
                    onClick={openBookingModal}
                    className="bg-[#18b6e3] text-white px-5 py-2 rounded font-semibold text-sm transition-colors cursor-pointer"
                  >
                    Contact Sales
                  </button>
                  <a
                    href="https://crm.eurodigital.ae/widget/bookings/web-booking-euro"
                    onClick={(event) => {
                      event.preventDefault();
                      openBookingModal();
                    }}
                  ></a>
                </div>
              </div>

              <div className="ph-plan-list px-8 pb-10 flex-grow">
                <p className="text-sm font-bold text-slate-900 mb-4">
                  Plan highlights:
                </p>
                <ul className="space-y-3">
                  {[
                    "Full-featured dashboard",
                    "Unlimited API calls",
                    "24/7 dedicated support",
                    "5+ Customisation agents",
                    "Advanced analytics",
                    "Custom AI models",
                    "SLA guarantee",
                    "Priority processing",
                  ].map((feature, i) => (
                    <li
                      key={i}
                      className="flex gap-3 items-start text-[14px] text-slate-600"
                    >
                      <span className="text-slate-400 font-bold">✓</span>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </motion.div>
          </PhoneRow>
        </div>
      </section>

      {/* FAQ Section */}
      {getFAQsByServiceId(serviceData.id) && (
        <FAQ
          faqs={getFAQsByServiceId(serviceData.id)!.faqs}
          subtitle={getFAQsByServiceId(serviceData.id)!.subtitle}
        />
      )}
    </>
  );
}

export default AIBusinessAutomation;
