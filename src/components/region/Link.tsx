import { Link as RouterLink, useLocation, type LinkProps } from "react-router-dom";
import { useRegionPage, useRegionPath } from "../../context/RegionContext";

type RegionLinkProps = Omit<LinkProps, "to"> & { to: string };

/**
 * The link for every page of the website: write the page's address without a region, and visitors
 * stay in the region they are in. Use this one, not the Link of react-router-dom.
 */
function Link({ to, ...props }: RegionLinkProps) {
  const inRegion = useRegionPath();
  const { path } = useRegionPage();
  const { search, hash } = useLocation();
  // The router compares addresses without their region (see App.tsx), so it is told here when a link
  // leads to the page on screen: that adds no extra step to the browser's Back button.
  return <RouterLink to={inRegion(to)} replace={to === path + search + hash} {...props} />;
}

export default Link;
