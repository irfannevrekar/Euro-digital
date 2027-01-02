/**
 * Checks the regional websites in the built site: every page exists in every region, points search
 * engines to itself and to its versions for the other countries, and links only to pages of its own
 * region; the sitemap lists the same pages; the redirects in vercel.json lead to real pages.
 *
 *   npm run build && npm run test:regions
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { defaultRegion, languageVersions, otherRegions, readAddress, regionPath, regions, regionUrl, SITE_URL } from "../src/data/regions.ts";
import { getSeo, indexedPaths, pagePaths } from "../src/data/seo.ts";

const BUILD = join(process.cwd(), "build", "client");
const fileFor = (address: string) => join(BUILD, address, "index.html");
const decode = (text: string) => text.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const addresses = regions.flatMap((region) => pagePaths.map((path) => ({ region, path, address: regionPath(region, path) })));
const pages = new Set(addresses.map(({ address }) => address));

test("eleven regions, each with an address of its own except the UAE", () => {
  assert.deepEqual(regions.map((region) => region.prefix), ["", "/abu-dhabi", "/dubai", "/india", "/uk", "/australia", "/new-zealand", "/canada", "/oman", "/qatar", "/kuwait"]);
  assert.equal(pages.size, regions.length * pagePaths.length, "no two pages share an address");
});

test("an address is read back as the region and page it was made from", () => {
  for (const { region, path, address } of addresses) {
    assert.deepEqual(readAddress(address), { region, path });
    assert.deepEqual(readAddress(`${address}/`), { region, path });
  }
  assert.equal(readAddress("/indiana").region, defaultRegion, "only a whole word is a region");
  assert.equal(regionPath(otherRegions[0]!, "https://edcrm.ai/"), "https://edcrm.ai/");
  assert.equal(regionPath(otherRegions[0]!, "#pricing"), "#pricing");
});

for (const region of regions) {
  test(`${region.name}: every page is built, describes itself and links only within ${region.name}`, () => {
    for (const path of pagePaths) {
      const address = regionPath(region, path);
      assert.ok(existsSync(fileFor(address)), `${address} was not built`);
      const html = readFileSync(fileFor(address), "utf8");
      const seo = getSeo(region, path)!;
      const one = (pattern: RegExp) => {
        const found = [...html.matchAll(pattern)].map((match) => decode(match[1]!));
        assert.equal(found.length, 1, `${address}: ${pattern} found ${found.length} times`);
        return found[0];
      };

      assert.equal(one(/<html lang="([^"]*)"/g), region.lang);
      assert.equal(one(/<title[^>]*>([^<]*)<\/title>/g), seo.title);
      assert.equal(one(/<meta name="description" content="([^"]*)"/g), seo.description);
      assert.equal(one(/<link rel="canonical" href="([^"]*)"/g), regionUrl(region, path));
      assert.equal(one(/<meta property="og:url" content="([^"]*)"/g), regionUrl(region, path));
      assert.equal(one(/<h1[^>]*>([\s\S]*?)<\/h1>/g) !== "", true);

      const versions = [...html.matchAll(/<link rel="alternate" hrefLang="([^"]*)" href="([^"]*)"/gi)].map(([, hreflang, href]) => ({ hreflang, href }));
      assert.deepEqual(versions, region.hreflang && indexedPaths.includes(path) ? languageVersions(path) : [], `${address}: language versions`);

      for (const [link, href] of [...html.matchAll(/<a\b[^>]*?\bhref="(\/[^"]*)"[^>]*>/g)].map((match) => [match[0], decode(match[1]!)] as const)) {
        const target = href.replace(/[?#].*$/, "");
        // The customer account is one for the whole website.
        if (/^\/(account|login)(\/|$)/.test(target)) continue;
        assert.ok(pages.has(target), `${address} links to ${href}, which is not a page`);
        if (!link.includes("data-region-link")) assert.equal(readAddress(target).region, region, `${address} leaves the region with ${href}`);
      }
      const choices = [...html.matchAll(/<a\b[^>]*data-region-link="([^"]*)"[^>]*>/g)].map((match) => match[1]);
      for (const other of regions) assert.ok(choices.includes(other.slug), `${address} has no way to ${other.name}`);
    }
  });
}

test("no two pages for search engines share a title or a description", () => {
  for (const field of ["title", "description"] as const) {
    const seen = new Map<string, string>();
    for (const region of regions) {
      for (const path of indexedPaths) {
        const text = getSeo(region, path)![field];
        const address = regionPath(region, path);
        assert.ok(!seen.has(text), `${address} and ${seen.get(text)} share the ${field} "${text}"`);
        seen.set(text, address);
        if (region !== defaultRegion && path !== "/our-presence") assert.ok(text.toLowerCase().includes(region.name.toLowerCase()), `the ${field} of ${address} does not name ${region.name}: ${text}`);
        if (region !== defaultRegion && field === "title") assert.ok(!/\bUAE\b/.test(text), `the title of ${address} is about the UAE: ${text}`);
      }
    }
  }
});

test("sitemap.xml lists every page for search engines once, with the versions the page itself names", () => {
  const xml = readFileSync(join(BUILD, "sitemap.xml"), "utf8");
  const entries = [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((match) => match[1]!);
  const listed = entries.map((entry) => entry.match(/<loc>([^<]*)<\/loc>/)![1]!);
  assert.equal(new Set(listed).size, listed.length, "a page is listed twice");
  assert.deepEqual([...listed].sort(), regions.flatMap((region) => indexedPaths.map((path) => regionUrl(region, path))).sort());
  for (const entry of entries) {
    const { region, path } = readAddress(new URL(entry.match(/<loc>([^<]*)<\/loc>/)![1]!).pathname);
    const versions = [...entry.matchAll(/hreflang="([^"]*)" href="([^"]*)"/g)].map(([, hreflang, href]) => ({ hreflang, href }));
    assert.deepEqual(versions, region.hreflang ? languageVersions(path) : []);
  }
  assert.ok(readFileSync(join(BUILD, "robots.txt"), "utf8").includes(`${SITE_URL}/sitemap.xml`));
});

type Redirect = { source: string; destination: string; statusCode?: number; permanent?: boolean; has?: { type: string; key: string; value?: string }[]; missing?: { type: string; key: string; value?: string }[] };
const { redirects } = JSON.parse(readFileSync(join(process.cwd(), "vercel.json"), "utf8")) as { redirects: Redirect[] };

/** Follows one unconditional redirect the way the host does. Only the patterns used in vercel.json. */
function follow(address: string): { to: string; status: number } | null {
  for (const { source, destination, statusCode, permanent, has } of redirects) {
    if (has) continue;
    const names: string[] = [];
    const pattern = source.replace(/:(\w+)\(([^)]*)\)/g, (_, name: string, options: string) => {
      names.push(name);
      return `(${options})`;
    });
    const match = address.match(new RegExp(`^${pattern}$`));
    if (!match) continue;
    return { to: names.reduce((to, name, index) => to.replace(`:${name}`, match[index + 1]!), destination), status: statusCode ?? (permanent ? 308 : 307) };
  }
  return null;
}

test("the addresses of the earlier location pages lead to the same page in the new place, with a 301 and in one step", () => {
  const moved: Record<string, string> = {};
  for (const slug of ["abu-dhabi", "dubai", "india"]) {
    moved[`/ai-automation-company-${slug}`] = `/${slug}`;
    for (const page of ["ai-business-automation", "ai-business-promotion", "ai-agent-talk-time", "ai-automated-chatbot", "ai-addon-services", "industry-specific"]) moved[`/services/${page}/${slug}`] = `/${slug}/services/${page}`;
    for (const page of ["website-builder", "edcrm", "emotionai"]) moved[`/products/${page}/${slug}`] = `/${slug}/products/${page}`;
    for (const page of ["digital-marketing-and-promotions", "ai-customer-engagement", "ai-business-automation"]) moved[`/solutions/${page}/${slug}`] = `/${slug}/solutions/${page}`;
  }
  assert.equal(Object.keys(moved).length, 39);
  for (const [from, to] of Object.entries(moved)) {
    for (const address of [from, `${from}/`]) assert.deepEqual(follow(address), { to, status: 301 }, address);
    assert.ok(pages.has(to), `${to} is not a page`);
  }
  for (const address of pages) assert.equal(follow(address), null, `${address} is a page, and must open without a redirect`);
});

test("only the front door looks at the visitor's country, and a choice made before comes first", () => {
  const conditional = redirects.filter((redirect) => redirect.has);
  assert.deepEqual([...new Set(conditional.map((redirect) => redirect.source))], ["/"], "every other address opens as it is, for everybody");
  assert.ok(conditional.every((redirect) => redirect.permanent === false), "never remembered by the browser");

  const [choice, ...countries] = conditional;
  assert.equal(choice!.has![0]!.type, "cookie");
  const slugs = choice!.has![0]!.value!.match(/^\(\?<region>(.*)\)$/)![1]!.split("|");
  assert.deepEqual(slugs, otherRegions.map((region) => region.slug));

  const expected = otherRegions.filter((region) => region.country).map((region) => [region.country, region.prefix]);
  assert.deepEqual(countries.map((redirect) => [redirect.has![0]!.value, redirect.destination]), expected);
  for (const { missing } of countries) {
    assert.ok(missing!.some(({ type, key }) => type === "cookie" && key === choice!.has![0]!.key), "a choice comes before the country");
    const robots = new RegExp(missing!.find(({ type }) => type === "header")!.value!);
    for (const agent of ["Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)", "Mozilla/5.0 (compatible; bingbot/2.0)", "facebookexternalhit/1.1"]) assert.ok(robots.test(agent), agent);
    for (const agent of ["Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36", "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1"]) assert.ok(!robots.test(agent), agent);
  }
});
