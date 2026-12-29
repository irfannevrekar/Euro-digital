import { rename, rmdir } from "node:fs/promises";
import { join } from "node:path";
import type { Config } from "@react-router/dev/config";
import { industryPaths } from "./src/data/industries";
import { regionalPaths } from "./src/data/regions";
import { industryPaymentPaths } from "./src/utils/industryQuote";

export default {
  ssr: false,
  prerender: [
    "/",
    "/about",
    "/contact",
    "/services",
    "/ai-tools",
    "/solutions/digital-marketing-and-promotions",
    "/solutions/ai-customer-engagement",
    "/solutions/ai-business-automation",
    "/services/ai-business-automation",
    "/services/ai-business-promotion",
    "/services/ai-agent-talk-time",
    "/services/ai-automated-chatbot",
    "/services/ai-addon-services",
    "/services/industry-specific",
    "/products/website-builder",
    "/products/edcrm",
    "/products/emotionai",
    "/privacy",
    "/terms",
    // Our Presence, region pages and /services/<service>/<region> pages.
    ...regionalPaths,
    // Dedicated industry pages under /services/industry-specific/<slug>.
    ...industryPaths,
    // Payment pages under /payment/<slug>.
    ...industryPaymentPaths,
    // The "Page not found" page; buildEnd puts it where the host looks for it.
    "/404",
  ],
  async buildEnd({ reactRouterConfig }) {
    // Vercel shows a 404.html at the top of the site, with status 404, for every address that does not exist.
    const site = join(reactRouterConfig.buildDirectory, "client");
    await rename(join(site, "404", "index.html"), join(site, "404.html"));
    await rmdir(join(site, "404"));
  },
} satisfies Config;
