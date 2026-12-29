import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { rememberLinkCodes } from "../utils/linkCodes";

/** Keeps a partner's referral code and coupon from the page address for the rest of the visit. */
function RememberLinkCodes() {
  const { search } = useLocation();

  useEffect(() => rememberLinkCodes(search), [search]);

  return null;
}

export default RememberLinkCodes;
