import { languageVersions, regions, regionUrl } from "./regions";
import { indexedPaths } from "./seo";

/** The day the pages last changed. Set it when their content changes. */
const LAST_CHANGED = "2027-01-02";

/** sitemap.xml: every page of every region that search engines should show, with its version for each country. The build writes it. */
export function buildSitemap() {
  const pages = regions.flatMap((region) =>
    indexedPaths.map((path) =>
      [
        "  <url>",
        `    <loc>${regionUrl(region, path)}</loc>`,
        `    <lastmod>${LAST_CHANGED}</lastmod>`,
        ...(region.hreflang ? languageVersions(path) : []).map(
          ({ hreflang, href }) => `    <xhtml:link rel="alternate" hreflang="${hreflang}" href="${href}"/>`,
        ),
        "  </url>",
      ].join("\n"),
    ),
  );

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${pages.join("\n")}
</urlset>
`;
}
