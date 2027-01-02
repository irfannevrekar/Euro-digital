import type { Region } from "../data/regions";

/**
 * The region a visitor chose, kept for a year. vercel.json reads it when they open the website's
 * front door ("/"): their choice comes before the country they are in. No other address looks at it.
 */
const COOKIE = "ed_region";

export function rememberRegion({ slug }: Region) {
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${COOKIE}=${slug}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
}
