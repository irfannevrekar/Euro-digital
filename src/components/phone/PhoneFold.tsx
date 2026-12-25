import { Plus } from "lucide-react";
import type { ReactNode } from "react";
import { useFold } from "./foldContext";

/** On phones, a long list in a card of a PhoneRow waits behind its own heading. On wider screens the list just shows. */
function PhoneFold({ label, children }: { label: string; children: ReactNode }) {
  const { open, toggle } = useFold();

  return (
    <>
      <button type="button" onClick={toggle} aria-expanded={open} className="ph-fold md:hidden">
        {label}
        <span className="ph-fold-sign" aria-hidden="true"><Plus className="h-4 w-4" /></span>
      </button>
      <div className={open ? "contents" : "contents max-md:hidden"}>{children}</div>
    </>
  );
}

export default PhoneFold;
