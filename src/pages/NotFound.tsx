import { ArrowLeft } from "lucide-react";
import Link from "../components/region/Link";
import { phoneTitle } from "../components/industry/phone/headingSize";

const TITLE = "Page not found";

/** Shown for every address the website does not have. The build saves it as 404.html (see react-router.config.ts). */
function NotFound() {
  return (
    <>
      <title>{`${TITLE} | EuroDigital`}</title>
      <meta name="robots" content="noindex" />

      {/* As tall as <main> in ServicesLayout, so the page fills the screen under the header. */}
      <section className="ph-gutter flex min-h-[calc(100vh-88px)] flex-col items-center justify-center bg-gradient-to-br from-slate-950 via-[#102d4d] to-[#07516c] px-6 py-16 text-center max-md:items-start">
        <h1 className="ph-title text-5xl font-bold leading-tight tracking-tight text-white lg:text-6xl" style={phoneTitle(TITLE)}>
          {TITLE}
        </h1>
        <p className="ph-text mt-5 text-lg leading-8 text-balance text-slate-200">
          The page may have moved, or the address may have a typing mistake.
        </p>
        <Link
          to="/"
          className="ph-button touch-target touch-feedback mt-8 inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-cyan-400 px-6 py-3 font-bold text-slate-950 shadow-sm transition hover:-translate-y-0.5 hover:bg-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 motion-reduce:transition-none"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to home
        </Link>
      </section>
    </>
  );
}

export default NotFound;
