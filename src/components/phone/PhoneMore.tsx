import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { useFold } from "./foldContext";

/** On phones, the line under a shortened text in a card of a PhoneRow. All cards of the row open and close together. */
function PhoneMore({ about, children }: { about: string; children?: ReactNode }) {
  const { open, toggle } = useFold();
  const label = open ? "Read less" : "Read more";

  return (
    <div className="ph-more md:hidden">
      <button type="button" onClick={toggle} aria-expanded={open} aria-label={`${label} about ${about}`}>
        {label}
        <ChevronDown className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />
      </button>
      {children}
    </div>
  );
}

export default PhoneMore;
