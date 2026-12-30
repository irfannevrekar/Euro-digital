import type { Region } from "../data/regions";
import SwitchLink from "./region/SwitchLink";

/** Opens a region's website: a white card with an inset picture and the name. */
function LocationCard({ region }: { region: Region }) {
  const { name, longName = name, image, imageAlt } = region;

  return (
    <SwitchLink
      region={region}
      path="/"
      className="ph-card ph-place group flex h-full flex-col rounded-2xl bg-white p-6 shadow-md transition-all duration-300 hover:bg-cyan-50 hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-600 focus-visible:ring-offset-2 motion-reduce:transition-none md:p-8"
    >
      <img src={image} alt={imageAlt} className="mb-6 h-56 w-full rounded-xl object-cover sm:h-64 md:h-72" loading="lazy" />
      <h2 className="text-2xl font-bold text-slate-800 group-hover:text-blue-700">{longName}</h2>
    </SwitchLink>
  );
}

export default LocationCard;
