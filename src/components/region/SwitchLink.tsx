import type { MouseEvent } from "react";
import { Link, type LinkProps } from "react-router-dom";
import { regionPath, type Region } from "../../data/regions";
import { useRegionPage } from "../../context/RegionContext";
import { rememberRegion } from "../../utils/rememberRegion";

type SwitchLinkProps = Omit<LinkProps, "to"> & {
  region: Region;
  /** The page to open there. */
  path: string;
};

/** A link to another regional website. Choosing it is remembered, however the link is opened. */
function SwitchLink({ region, path, onClick, ...props }: SwitchLinkProps) {
  const page = useRegionPage();
  const remember = () => rememberRegion(region);

  return (
    <Link
      to={regionPath(region, path)}
      data-region-link={region.slug}
      // Every other region is a step of its own for the Back button (see Link.tsx).
      replace={region === page.region && path === page.path}
      onClick={(event: MouseEvent<HTMLAnchorElement>) => {
        remember();
        onClick?.(event);
      }}
      // The middle mouse button, and "open in new tab" in the menu of the right one.
      onAuxClick={remember}
      onContextMenu={remember}
      {...props}
    />
  );
}

export default SwitchLink;
