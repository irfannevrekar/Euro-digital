/** About how wide bold text gets, as a multiple of its font size. Narrow letters take half the room of the others. */
function widthOf(text: string) {
  const narrow = text.match(/[ ,.'\-filjrt]/g)?.length ?? 0;
  return narrow * 0.29 + (text.length - narrow) * 0.605;
}

/** The largest size, up to 1.625rem, at which a heading fits on two lines of its container. */
export function twoLineSize(title: string) {
  const words = title.split(" ");
  const splits = words.map((_, index) => Math.max(widthOf(words.slice(0, index).join(" ")), widthOf(words.slice(index).join(" "))));
  return { fontSize: `min(1.625rem, calc(100cqw / ${Math.min(...splits).toFixed(1)}))` };
}

/** One size for all solution titles of a page, at which the longest fits on one line of its card. */
export function oneLineSize(titles: string[]) {
  const longest = Math.max(...titles.map(widthOf));
  return { fontSize: `clamp(0.9375rem, calc((100cqw - 3.5rem) / ${longest.toFixed(1)}), 1.25rem)` };
}
