import Footer from "../components/Footer";
import Header from "../components/Header";

function About() {
  return (
    <div className="min-h-screen bg-white">
      <Header />
      <main className="mt-[88px] min-h-[calc(100vh-88px)] max-md:min-h-0">
        <section className="mx-auto max-w-5xl px-6 py-24 text-slate-700 max-md:px-5 max-md:pb-12 max-md:pt-8">
          <p className="ph-eyebrow mb-4 text-sm font-semibold uppercase tracking-[0.2em] text-blue-600">
            Euro Digital Technologies LLC
          </p>
          <h1 className="ph-title mb-8 text-4xl font-bold text-slate-900 md:text-6xl">
            About EuroDigital
          </h1>
          <div className="space-y-6 text-lg leading-8 max-md:mt-4 max-md:space-y-4 max-md:text-[1.0625rem] max-md:leading-7">
            <p>
              EuroDigital, operated by Euro Digital Technologies LLC, is a digital
              marketing and AI automation company based in Abu Dhabi, UAE.
            </p>
            <p>
              We combine digital marketing, lead generation systems, CRM,
              conversion-focused web experiences, and marketing automation to
              help businesses acquire, engage, and convert customers.
            </p>
            <p>
              AI automation is part of how we make those marketing systems more
              responsive and scalable. Voice agents, chatbots, automated
              follow-up, and intelligent sales workflows help teams respond to
              leads faster and maintain consistent customer engagement.
            </p>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

export default About;
