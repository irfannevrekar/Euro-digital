import { Check, ChevronDown, MapPin } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useRegionPage } from "../../context/RegionContext";
import { regions } from "../../data/regions";
import { pagePaths } from "../../data/seo";
import SwitchLink from "./SwitchLink";

type RegionListProps = {
  onChoose: () => void;
  className: string;
  /** For the region on screen. */
  currentClassName: string;
};

/** The eight regional websites. Each link opens the page that is on screen in that region, or its homepage if there is no such page. */
function RegionList({ onChoose, className, currentClassName }: RegionListProps) {
  const { region: current, path } = useRegionPage();
  const page = pagePaths.includes(path) ? path : "/";

  return regions.map((region) => (
    <li key={region.slug}>
      <SwitchLink
        region={region}
        path={page}
        onClick={onChoose}
        aria-current={region === current ? "true" : undefined}
        className={`${className} ${region === current ? currentClassName : ""}`}
      >
        {region.name}
        {region === current && <Check className="h-4 w-4 shrink-0" strokeWidth={2.5} aria-hidden="true" />}
      </SwitchLink>
    </li>
  ));
}

/** The region menu in the header of laptops: the region on screen, and the way to the others. */
export function RegionMenu() {
  const { region } = useRegionPage();
  const [isOpen, setIsOpen] = useState(false);
  const closeTimer = useRef(0);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setIsOpen(false);
      button.current?.focus();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  return (
    <div
      className="relative"
      // A finger opens and closes it with the button only.
      onPointerEnter={(event) => {
        if (event.pointerType !== "mouse") return;
        window.clearTimeout(closeTimer.current);
        setIsOpen(true);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") closeTimer.current = window.setTimeout(() => setIsOpen(false), 150);
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setIsOpen(false);
      }}
    >
      <button
        ref={button}
        type="button"
        data-testid="region-menu"
        aria-label={`Region: ${region.longName ?? region.name}. Choose another region`}
        aria-haspopup="true"
        aria-expanded={isOpen}
        aria-controls="region-menu-list"
        // Pointing at it has already opened the menu, so a click of the mouse must not close it again.
        onClick={(event) => setIsOpen((open) => !open || (event.nativeEvent as PointerEvent).pointerType === "mouse")}
        className="touch-target flex items-center gap-1 rounded-full px-3 py-2 text-sm! font-semibold! whitespace-nowrap tracking-wide text-slate-700 transition-colors hover:bg-slate-50 hover:text-blue-700 lg:max-xl:px-1.5"
      >
        <MapPin className="h-4 w-4 shrink-0 text-blue-600 lg:max-xl:hidden" aria-hidden="true" />
        {region.name}
        <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>

      <div
        className={`absolute right-0 w-52 pt-3 transition-all duration-200 ${isOpen ? "visible translate-y-0 opacity-100" : "pointer-events-none invisible translate-y-2 opacity-0"}`}
      >
        <ul id="region-menu-list" aria-label="Regions" className="rounded-2xl border border-gray-100 bg-white p-2 shadow-2xl">
          <RegionList
            onChoose={() => setIsOpen(false)}
            className="flex items-center justify-between gap-3 rounded-xl px-5 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            currentClassName="font-semibold text-blue-700!"
          />
        </ul>
      </div>
    </div>
  );
}

/** The same menu as the first row of the phone and tablet menu. */
export function RegionRow({ onChoose }: { onChoose: () => void }) {
  const { region } = useRegionPage();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div>
      <button
        type="button"
        data-testid="region-row"
        className="touch-target touch-feedback flex w-full items-center gap-3 rounded-xl bg-white px-4 py-3 text-slate-800 shadow-sm ring-1 ring-slate-200/70"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        aria-controls="region-row-list"
      >
        Region
        <span className="ml-auto inline-flex items-center gap-1.5 text-base font-semibold text-blue-700">
          <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
          {region.name}
        </span>
        <ChevronDown className={`h-5 w-5 shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>

      <ul id="region-row-list" aria-label="Regions" className={`${isOpen ? "grid" : "hidden"} grid-cols-2 gap-x-2 gap-y-1 py-3 pl-3`}>
        <RegionList
          onChoose={() => {
            setIsOpen(false);
            onChoose();
          }}
          className="touch-target flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-blue-700"
          currentClassName="font-semibold text-blue-700!"
        />
      </ul>
    </div>
  );
}
