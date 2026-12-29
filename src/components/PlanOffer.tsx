type PlanOfferProps = {
  children: string;
  /** For the cards beside the one with the offer: only the room it takes, so that all cards start at the same height. */
  isSpace?: boolean;
  className?: string;
};

/** The blue line with an offer on top of a price card. */
function PlanOffer({ children, isSpace = false, className = "" }: PlanOfferProps) {
  return (
    <div
      aria-hidden={isSpace || undefined}
      className={`px-6 py-2 text-center text-[13px] font-extrabold ${isSpace ? "invisible max-md:hidden" : "bg-[#18b6e3] text-white"} ${className}`}
    >
      {children}
    </div>
  );
}

export default PlanOffer;
