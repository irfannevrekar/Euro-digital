import { Link } from "react-router-dom";

type LocationCardProps = {
  to: string;
  children: string;
  /** Single-line cards (region names) are shorter than two-line service cards. */
  compact?: boolean;
  image?: string;
  imageAlt?: string;
};

/** Flat grey link tile used on the Our Presence and region pages. */
function LocationCard({
  to,
  children,
  compact = false,
  image,
  imageAlt,
}: LocationCardProps) {
  return (
    <Link
      to={to}
      className="group flex h-full flex-col overflow-hidden border border-neutral-200 bg-neutral-50 text-center text-[20px] font-semibold leading-7.5 text-neutral-800 transition-colors hover:border-cyan-400 hover:bg-white hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-700 motion-reduce:transition-none"
    >
      {image && (
        <div className="aspect-[4/3] w-full overflow-hidden bg-slate-200">
          <img
            src={image}
            alt={imageAlt ?? children}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
            loading="lazy"
          />
        </div>
      )}
      <span
        className={`flex flex-1 items-center justify-center px-7.5 ${
          compact ? "min-h-16.25 py-4.25" : "min-h-23.75 py-4.25"
        }`}
      >
        {children}
      </span>
    </Link>
  );
}

export default LocationCard;
