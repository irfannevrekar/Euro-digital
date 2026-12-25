import { ChevronDown } from "lucide-react";
import { gettingStartedSteps, type IndustryItem } from "../../data/industries";
import { Eyebrow } from "./CheckoutParts";

const headingClass = "ph-title mb-8 text-3xl font-bold text-(--primary-navy)";

function AfterPayment({ industry }: { industry: IndustryItem }) {
  return (
    <section className="ph-section bg-white pb-20 pt-16">
      <div className="ph-gutter mx-auto max-w-7xl px-6 md:px-12">
        <Eyebrow>After you pay</Eyebrow>
        <h2 className={headingClass}>Live in four steps</h2>
        <ol className="ph-list mb-16 grid gap-4 max-md:mb-12 max-md:mt-6 md:grid-cols-4">
          {gettingStartedSteps.map(({ step, title, description }) => (
            <li key={step} className="ph-list-row rounded-[1.25rem] border border-slate-200 bg-slate-50 p-6">
              <Eyebrow>{step}</Eyebrow>
              <h3 className="mb-2 mt-1 text-lg font-bold text-slate-900">{title}</h3>
              <p className="text-[0.9375rem] leading-relaxed text-slate-500">{description}</p>
            </li>
          ))}
        </ol>

        <div className="ph-questions max-w-3xl">
          <h2 className={headingClass}>Common questions</h2>
          {industry.faqs.map(({ question, answer }) => (
            <details key={question} className="group mb-3 rounded-2xl border border-slate-200 bg-white">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-2xl px-5 py-[1.125rem] font-semibold text-slate-900 hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
                {question}
                <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
              </summary>
              <p className="px-5 pb-5 leading-[1.7] text-slate-700">{answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export default AfterPayment;
