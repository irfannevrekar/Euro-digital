import { motion } from "framer-motion";
import FAQ from "../components/FAQ";
import { getFAQsByServiceId } from "../data/faqData";
import ServiceHeroVideo from "../components/ServiceHeroVideo";
import { ArrowRight, Check, Minus } from "lucide-react";
import { CONSULTATION_BOOKING_URL, openBookingModal } from "../constants/booking";
import { phoneTitle } from "../components/industry/phone/headingSize";
import PhoneRow from "../components/phone/PhoneRow";
import { usePaymentLink } from "../context/usePaymentLink";
import BillingSelector from "../components/billing/BillingSelector";
import { RecurringNote, SubscriptionPrice, YearlySaving } from "../components/billing/SubscriptionPrice";
import { getPlan } from "../data/plans";
import { formatPrice } from "../utils/billing";

type AvatarPlan = {
  /** Left out for a plan that is sold by quote. */
  id?: "avatar-web-calling" | "avatar-advanced" | "avatar-professional";
  name: string;
  label: string;
};

const avatarPlans: AvatarPlan[] = [
  { id: "avatar-web-calling", name: "Web-calling", label: "Starter" },
  { id: "avatar-advanced", name: "Advanced", label: "Popular" },
  { id: "avatar-professional", name: "Professional", label: "Best value" },
  { name: "Enterprise", label: "Scale" },
];

/** A plan's price in large, with what it covers next to it. A plan with a setup fee shows that fee first. */
function AvatarPrice({ id }: { id: AvatarPlan["id"] }) {
  if (!id) {
    return (
      <>
        <strong>Custom</strong>
        <small>Tailored pricing</small>
      </>
    );
  }

  const { setup, monthly = 0 } = getPlan(id);

  return (
    <>
      <strong>{setup ? formatPrice(setup.amount) : <SubscriptionPrice monthly={monthly} />}</strong>
      <small>{setup ? "One-time setup" : "Per month"}</small>
      <span className="col-span-full basis-full">
        {setup && (
          <span className="block text-sm leading-6 text-slate-500">
            <b className="text-(--primary-navy)">
              + <SubscriptionPrice monthly={monthly} />
            </b>{" "}
            per month
          </span>
        )}
        <RecurringNote className="text-xs leading-5 text-slate-500" />
        <YearlySaving monthly={monthly} className="text-xs!" />
      </span>
    </>
  );
}

/** What each plan has, in the order of the plans above. */
const avatarFeatures: [string, ...boolean[]][] = [
  ["Voice customisation", true, true, true, true],
  ["Custom integration", true, true, true, true],
  ["Priority support", true, true, true, true],
  ["Calling at 15¢ per minute", true, true, true, false],
  ["Multi-language support", false, true, true, true],
  ["Advanced analytics", false, true, true, true],
  ["API integration", false, true, true, true],
  ["Call recording & transcription", false, true, true, true],
  ["Unlimited calling minutes", false, false, true, true],
  ["24/7 support + account manager", false, false, true, true],
  [
    "Custom infrastructure & deployment",
    false,
    false,
    false,
    true,
  ],
  [
    "Security, SLA & multi-region support",
    false,
    false,
    false,
    true,
  ],
];

/** The comparison table below doesn't fit a phone, so there each plan is a card with its own list. */
function AvatarPlanCards() {
  const paymentLink = usePaymentLink();
  return (
    <div className="mt-6 md:hidden">
      <PhoneRow label="Real time avatar plans">
        {avatarPlans.map(({ id, name, label }, plan) => (
          <article key={name} className={`ph-card ph-avatar bg-white ${plan === 1 ? "is-popular" : ""}`}>
            <p className="pricing-plan-label">{label}</p>
            <h3 className="text-xl font-bold leading-7 text-slate-900">
              {name} <span className="font-medium text-slate-500">Avatar</span>
            </h3>
            <p className="mt-2 flex flex-wrap items-baseline gap-x-2 [&>small]:text-sm [&>small]:text-slate-500 [&>strong]:text-3xl [&>strong]:font-bold [&>strong]:tracking-tight [&>strong]:text-slate-900">
              <AvatarPrice id={id} />
            </p>
            <div className="ph-plan-buttons mt-4 flex">
              {id && <a className="pricing-buy" {...paymentLink(id)}>Buy now</a>}
              <button type="button" className="pricing-demo" onClick={openBookingModal}>Get demo</button>
            </div>
            <ul className="mt-4 border-t border-slate-200 pt-3">
              {avatarFeatures.map(([feature, ...plans]) => (
                <li key={feature} className={`flex items-center gap-3 py-1 text-[15px] leading-6 ${plans[plan] ? "text-slate-700" : "text-slate-400"}`}>
                  {plans[plan] ? (
                    <Check className="h-[18px] w-[18px] shrink-0 text-(--primary-green-dark)" strokeWidth={2.5} aria-label="Included" />
                  ) : (
                    <Minus className="h-[18px] w-[18px] shrink-0" aria-label="Not included" />
                  )}
                  {feature}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </PhoneRow>
    </div>
  );
}

function AIAddonServices() {
  const paymentLink = usePaymentLink();
  const serviceData = {
    id: "ai-addon-services",
    title: "AI Add-on Services",
    description:
      "Our AI Add-on Services allow businesses to enhance their existing tools and platforms with advanced AI features. These add-ons are flexible, scalable, and designed to evolve with your business.",
    image: "/servicesImages/ai_addon.png",
    features: [
      "Custom AI integrations",
      "Speech-to-text and text-to-speech solutions",
      "Advanced analytics and reporting",
      "API-based AI enhancements",
      "Workflow and system optimisation",
    ],
    detailedDescription:
      "EuroDigital ensures every add-on integrates smoothly into your current ecosystem.",
    video:
      "https://player.mediadelivery.net/play/661416/0547118b-9fd8-4aae-864f-77f5f0690710",
  };

  return (
    <>
      <ServiceHeroVideo
        videoUrl={serviceData.video}
        overlayTitle="Ready to Enhance Your Tools with AI?"
        ctaLink={CONSULTATION_BOOKING_URL}
      />
      {/* Service Content */}
      <section
        className="ph-hero py-16 md:py-24"
        style={{
          background:
            "linear-gradient(to right, white 50%, rgba(224, 242, 254, 0.6) 50%)",
        }}
      >
        <div className="max-w-7xl mx-auto px-6 md:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.5 }}
            className="grid md:grid-cols-2 gap-12 items-center"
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
                      <li key={idx} className="flex items-start gap-2">
                        <span
                          className="text-xs mt-1"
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
                  className="text-base leading-relaxed"
                  style={{ color: "var(--text-tertiary)" }}
                >
                  {serviceData.detailedDescription}
                </p>
              )}

              <div className="pt-4">
                <button
                  type="button"
                  onClick={openBookingModal}
                  className="ph-button touch-target touch-feedback rounded-full px-6 py-2 font-medium text-black shadow-lg transition hover:brightness-110"
                  style={{ backgroundColor: "var(--primary-blue)" }}
                >
                  Talk to Us
                </button>
              </div>
            </div>

            <div className="relative ">
              <motion.img
                src={serviceData.image}
                alt={serviceData.title}
                className="w-full h-auto rounded-2xl shadow-2xl"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5 }}
              />
            </div>
          </motion.div>
        </div>
      </section>

      {/* Pricing comparison */}
      <section id="plans" className="ph-section pricing-section py-16 md:py-24 bg-white">
        <div data-agent-id="pricing" className="ph-gutter max-w-7xl mx-auto px-6 md:px-8">
          <div className="pricing-heading">
            <div>
              <p className="ph-eyebrow pricing-eyebrow">Flexible plans for every team</p>
              <h2 className="ph-title" style={phoneTitle("Choose the right avatar for your business")}>Choose the right avatar for your business</h2>
              <p className="ph-text pricing-subtitle">
                Start with the essentials and scale into a fully managed AI
                calling experience.
              </p>
            </div>
            <a
              className="ph-expert pricing-heading-link"
              href={CONSULTATION_BOOKING_URL}
              onClick={(event) => {
                event.preventDefault();
                openBookingModal();
              }}
            >
              Talk to an expert <ArrowRight size={17} />
            </a>
          </div>

          <BillingSelector plans={avatarPlans.map(({ id }) => id)} className="mb-8 max-md:mb-0 max-md:mt-7" />

          <AvatarPlanCards />

          <div className="pricing-table-wrap max-md:hidden">
            <div
              className="pricing-table"
              role="table"
              aria-label="Real time avatar plans"
            >
              <div className="pricing-row pricing-row-header" role="row">
                <div className="pricing-feature-cell" role="columnheader">
                  Plan features
                </div>
                {avatarPlans.map(({ id, name, label }, index) => (
                  <div
                    className={`pricing-plan-cell flex flex-col ${index === 1 ? "is-popular" : ""}`}
                    role="columnheader"
                    key={name}
                  >
                    <span className="pricing-plan-label">{label}</span>
                    <h3>
                      {name} <span>Avatar</span>
                    </h3>
                    <AvatarPrice id={id} />
                    <div className="pricing-actions mt-auto! pt-4">
                      {id && (
                        <a className="pricing-buy" {...paymentLink(id)}>
                          Buy now
                        </a>
                      )}
                      <a
                        className="pricing-demo"
                        href={CONSULTATION_BOOKING_URL}
                        onClick={(event) => {
                          event.preventDefault();
                          openBookingModal();
                        }}
                      >
                        Get demo
                      </a>
                    </div>
                  </div>
                ))}
              </div>
              {avatarFeatures.map(([feature, ...plans]) => (
                <div className="pricing-row" role="row" key={feature}>
                  <div className="pricing-feature-cell" role="cell">
                    {feature}
                  </div>
                  {plans.map((included, index) => (
                    <div
                      className="pricing-check-cell"
                      role="cell"
                      key={`${feature}-${index}`}
                    >
                      {included ? (
                        <Check
                          size={18}
                          strokeWidth={2.5}
                          aria-label="Included"
                        />
                      ) : (
                        <span aria-label="Not included">—</span>
                      )}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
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

export default AIAddonServices;
