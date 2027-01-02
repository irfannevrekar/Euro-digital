import { rename, rmdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Config } from "@react-router/dev/config";
import { regionPath, regions } from "./src/data/regions";
import { pagePaths } from "./src/data/seo";
import { buildSitemap } from "./src/data/sitemap";

export default {
  ssr: false,
  prerender: [
    // Every page with a title in src/data/seo.ts, in every region of src/data/regions.ts.
    ...regions.flatMap((region) => pagePaths.map((path) => regionPath(region, path))),
    // The "Page not found" page; buildEnd puts it where the host looks for it.
    "/404",
  ],
  async buildEnd({ reactRouterConfig }) {
    const site = join(reactRouterConfig.buildDirectory, "client");
    // Vercel shows a 404.html at the top of the site, with status 404, for every address that does not exist.
    await rename(join(site, "404", "index.html"), join(site, "404.html"));
    await rmdir(join(site, "404"));
    await writeFile(join(site, "sitemap.xml"), buildSitemap());
  },
} satisfies Config;
