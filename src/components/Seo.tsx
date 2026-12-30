import { useRegionPage } from "../context/RegionContext";
import { defaultRegion, languageVersions, regionUrl, SITE_URL, type Region } from "../data/regions";
import { getSeo, indexedPaths } from "../data/seo";

const organizationSchema = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": `${SITE_URL}/#organization`,
  name: "Euro Digital Technologies LLC",
  alternateName: "EuroDigital",
  url: `${SITE_URL}/`,
  logo: `${SITE_URL}/logo/euro-digital-black-white.png`,
  description:
    "EuroDigital is a digital marketing and AI automation company based in Abu Dhabi, UAE. The company provides digital marketing, lead generation, marketing automation, CRM, website development, AI agents, chatbots, and business automation services.",
  telephone: "+971561874676",
  email: "support@eurodigital.site",
  address: {
    "@type": "PostalAddress",
    streetAddress: "Building No. C-201, Office No. M-03, Mussafah Shabiya MBZ-12",
    addressLocality: "Abu Dhabi",
    addressCountry: "AE",
  },
  sameAs: [
    "https://www.linkedin.com/company/euro-digital-technologies-llc/",
    "https://www.facebook.com/EuroDigitalUAE/",
    "https://x.com/eurodigitaluae",
  ],
  makesOffer: {
    "@type": "Offer",
    itemOffered: {
      "@id": `${SITE_URL}/services/ai-business-promotion#service`,
    },
  },
};

const marketingServiceSchema = {
  "@context": "https://schema.org",
  "@type": "Service",
  "@id": `${SITE_URL}/services/ai-business-promotion#service`,
  name: "AI Business Promotion",
  serviceType: "Digital Marketing and Marketing Automation",
  description:
    "Digital marketing services for lead generation and conversion, supported by AI-powered campaign automation, audience targeting, personalized communication, marketing automation, CRM-connected follow-up, campaign optimization, and performance analytics.",
  provider: { "@id": `${SITE_URL}/#organization` },
  url: `${SITE_URL}/services/ai-business-promotion`,
};

/** The homepage of a region says which place it is about. */
const regionSchema = (region: Region) => ({
  "@context": "https://schema.org",
  "@type": "Service",
  "@id": `${regionUrl(region, "/")}#service`,
  name: region.home.heading,
  serviceType: "AI Automation",
  description: region.home.seo.description,
  provider: { "@id": `${SITE_URL}/#organization` },
  areaServed: { "@type": "Place", name: region.longName ?? region.name },
  url: regionUrl(region, "/"),
});

function Seo() {
  const { region, path } = useRegionPage();
  const seo = getSeo(region, path) ?? getSeo(region, "/")!;
  const canonical = regionUrl(region, path);
  const isLogin = path === "/login";
  const image = seo.image ?? `${SITE_URL}/logo/euro-digital-black-white.png`;

  return (
    <>
      <title>{seo.title}</title>
      <meta name="description" content={seo.description} />
      {seo.keywords && <meta name="keywords" content={seo.keywords} />}
      <meta
        name="robots"
        content={isLogin ? "noindex, nofollow" : seo.robots ?? "index, follow, max-image-preview:large, max-snippet:-1"}
      />
      {seo.author && <meta name="author" content={seo.author} />}
      <link rel="canonical" href={canonical} />
      {/* Which country each version is for. The city websites stand on their own (see regions.ts). */}
      {region.hreflang &&
        indexedPaths.includes(path) &&
        languageVersions(path).map(({ hreflang, href }) => <link key={hreflang} rel="alternate" hrefLang={hreflang} href={href} />)}
      <meta property="og:type" content="website" />
      <meta property="og:url" content={canonical} />
      <meta property="og:title" content={seo.title} />
      <meta property="og:description" content={seo.description} />
      <meta property="og:image" content={image} />
      {seo.siteName && <meta property="og:site_name" content={seo.siteName} />}
      {seo.locale && <meta property="og:locale" content={seo.locale} />}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={seo.title} />
      <meta name="twitter:description" content={seo.description} />
      {seo.image && <meta name="twitter:image" content={seo.image} />}
      <script type="application/ld+json">{JSON.stringify(organizationSchema)}</script>
      {region === defaultRegion && path === "/services/ai-business-promotion" && (
        <script type="application/ld+json">{JSON.stringify(marketingServiceSchema)}</script>
      )}
      {region !== defaultRegion && path === "/" && (
        <script type="application/ld+json">{JSON.stringify(regionSchema(region))}</script>
      )}
    </>
  );
}

export default Seo;
