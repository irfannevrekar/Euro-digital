import { useMemo, useState, type ComponentPropsWithoutRef } from "react";
import { FoldContext } from "./foldContext";
import { usePhoneSlides } from "./usePhoneSlides";

type PhoneRowProps = ComponentPropsWithoutRef<"div"> & {
  label: string;
  stacked?: boolean;
  showing?: string;
};

/** A grid whose cards slide sideways on phones. On wider screens it is the grid that its own classes describe. */
function PhoneRow({ label, stacked, showing, className = "", children, ...grid }: PhoneRowProps) {
  const { track, region } = usePhoneSlides({ label, stacked, showing });
  const [open, setOpen] = useState(false);
  const fold = useMemo(() => ({ open, toggle: () => setOpen((now) => !now) }), [open]);

  return (
    <div ref={track} className="ph-track" {...region}>
      <div {...grid} data-open={open || undefined} className={`ph-row ${stacked ? "ph-row-stacked" : ""} ${className}`}>
        <FoldContext value={fold}>{children}</FoldContext>
      </div>
    </div>
  );
}

export default PhoneRow;
