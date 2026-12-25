import { ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";

type LocationCardProps = {
  to: string;
  title: string;
  image?: string;
  imageAlt?: string;
  /** Heading level for the card title, so the page outline stays in order. */
  titleAs?: "h2" | "h3";
};

/** White card with an inset image, styled like the industry cards on /services/industry-specific. */
function LocationCard({ to, title, image, imageAlt, titleAs: Title = "h3" }: LocationCardProps) {
  return (
    <Link
      to={to}
      className={`${image ? "ph-card ph-place" : "ph-place-row"} group flex h-full flex-col rounded-2xl bg-white p-6 shadow-md transition-all duration-300 hover:bg-cyan-50 hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-600 focus-visible:ring-offset-2 motion-reduce:transition-none md:p-8`}
    >
      {image && (
        <img
          src={image}
          alt={imageAlt ?? title}
          className="mb-6 h-56 w-full rounded-xl object-cover sm:h-64 md:h-72"
          loading="lazy"
        />
      )}
      <Title className="text-2xl font-bold text-slate-800 group-hover:text-blue-700">{title}</Title>
      {!image && <ChevronRight className="h-5 w-5 shrink-0 text-slate-400 md:hidden" aria-hidden="true" />}
    </Link>
  );
}

export default LocationCard;
