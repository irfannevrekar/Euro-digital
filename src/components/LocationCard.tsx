import { ChevronRight } from "lucide-react";
import type { Region } from "../data/regions";
import SwitchLink from "./region/SwitchLink";

/** Opens a region's website. A white card with an inset picture, or only the name for a region without a picture. */
function LocationCard({ region }: { region: Region }) {
  const { name, longName = name, image, imageAlt } = region;

  return (
    <SwitchLink
      region={region}
      path="/"
      className={`${image ? "ph-card ph-place" : "ph-place-row"} group flex h-full flex-col rounded-2xl bg-white p-6 shadow-md transition-all duration-300 hover:bg-cyan-50 hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-600 focus-visible:ring-offset-2 motion-reduce:transition-none md:p-8`}
    >
      {image && (
        <img
          src={image}
          alt={imageAlt ?? longName}
          className="mb-6 h-56 w-full rounded-xl object-cover sm:h-64 md:h-72"
          loading="lazy"
        />
      )}
      <h2 className="text-2xl font-bold text-slate-800 group-hover:text-blue-700">{longName}</h2>
      {!image && <ChevronRight className="h-5 w-5 shrink-0 text-slate-400 md:hidden" aria-hidden="true" />}
    </SwitchLink>
  );
}

export default LocationCard;
