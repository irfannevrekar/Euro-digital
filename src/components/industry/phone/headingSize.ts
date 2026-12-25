import type { CSSProperties } from "react";

/** About how wide bold text gets, as a multiple of its font size. Narrow letters take half the room of the others. */
function widthOf(text: string) {
  const narrow = text.match(/[ ,.'\-filjrt]/g)?.length ?? 0;
  return narrow * 0.29 + (text.length - narrow) * 0.605;
}

/** How wide a heading gets when it is spread over two lines, as a multiple of its font size. */
function twoLineWidth(title: string) {
  const words = title.split(" ");
  return Math.min(...words.map((_, index) => Math.max(widthOf(words.slice(0, index).join(" ")), widthOf(words.slice(index).join(" ")))));
}

/** The largest size, up to 1.625rem, at which a heading fits on two lines of its container. */
export function twoLineSize(title: string) {
  return { fontSize: `min(1.625rem, calc(100cqw / ${twoLineWidth(title).toFixed(1)}))` };
}

/** The same for headings that also show on wider screens: it only tells .ph-title in phone.css how wide they are. Short ones stay on one line. */
export function phoneTitle(title: string) {
  const oneLine = widthOf(title);
  return { "--ph-width": (oneLine < 14.5 ? oneLine : twoLineWidth(title)).toFixed(1) } as CSSProperties;
}

/** One size for all solution titles of a page, at which the longest fits on one line of its card. */
export function oneLineSize(titles: string[]) {
  const longest = Math.max(...titles.map(widthOf));
  return { fontSize: `clamp(0.9375rem, calc((100cqw - 3.5rem) / ${longest.toFixed(1)}), 1.25rem)` };
}
