import type { ReactNode } from "react";

/** The same picture at 960 pixels wide: sharp on a phone, and a fraction of the download. */
function smallVersion(src: string) {
  if (src.startsWith("https://images.unsplash.com/")) return src.replace(/([?&]w=)\d+/, "$1960");
  if (src.includes(".ucarecd.net/")) return src.replace(/[^/]+$/, "-/resize/960x/-/format/webp/");
  return `/industries/small/${src.replace(/^.*\/|\.\w+$/g, "")}.webp`;
}

/** Phones: loads a small version of an industry picture. Everywhere else the <img> inside is shown as it is. */
function SmallPicture({ src, children }: { src: string; children: ReactNode }) {
  return (
    <picture className="contents">
      {/* Hidden, or it takes a place of its own in a grid. The browser still reads it. */}
      <source className="hidden" media="(max-width: 767.98px)" srcSet={smallVersion(src)} />
      {children}
    </picture>
  );
}

export default SmallPicture;
