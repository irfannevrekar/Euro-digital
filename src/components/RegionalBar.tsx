import { MapPin } from "lucide-react";
import { useRegionPage } from "../context/RegionContext";
import { defaultRegion, regionalPages } from "../data/regions";
import Breadcrumbs from "./Breadcrumbs";

const sections = [
  { start: "/services/", label: "Services", to: "/services" },
  { start: "/products/", label: "AI Tools", to: "/ai-tools" },
];

/** On the service, product and solution pages of a region: the way back, and the page's name with the region's. */
function RegionalBar() {
  const { region, path } = useRegionPage();
  const page = regionalPages[path];
  if (region === defaultRegion || !page) return null;

  const section = sections.find(({ start }) => path.startsWith(start));

  return (
    <div className="border-b border-slate-200 bg-slate-50">
      <div className="mx-auto flex max-w-7xl flex-col gap-2 px-6 py-3 sm:flex-row sm:items-center sm:justify-between md:px-8">
        <Breadcrumbs
          items={[{ label: "Home", to: "/" }, ...(section ? [{ label: section.label, to: section.to }] : []), { label: page.title }]}
          compact
        />
        <p className="inline-flex items-center gap-2 text-sm font-semibold text-blue-700 md:text-base">
          <MapPin aria-hidden="true" className="h-4 w-4 text-cyan-600" />
          {page.title} in {region.inName}
        </p>
      </div>
    </div>
  );
}

export default RegionalBar;
