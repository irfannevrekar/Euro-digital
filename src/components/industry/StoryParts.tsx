import { useInView } from "framer-motion";
import { useRef } from "react";
import type { ReactNode } from "react";
import type { Photo as PhotoSource } from "../../data/industryVisuals";

/** Keeps words such as "sign-ups" whole, so a heading never breaks at the hyphen. `always` is for small text, which fits on every phone. */
export function Unbroken({ text, always = false }: { text: string; always?: boolean }) {
  return text.split(/(\S+-\S+)/).map((part, index) =>
    index % 2 ? <span key={index} className={always ? "whitespace-nowrap" : "min-[380px]:whitespace-nowrap"}>{part}</span> : part,
  );
}

/** `wide` lets a long heading use the full page width, so it stays on one line on laptops. */
export function SectionHeading({ eyebrow, title, wide = false }: { eyebrow: string; title: string; wide?: boolean }) {
  return (
    <div className={wide ? "" : "max-w-3xl"}>
      <p className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-blue-700">{eyebrow}</p>
      <h2 className="text-balance text-3xl font-bold leading-tight tracking-tight text-[var(--primary-navy)] md:text-4xl lg:text-[2.75rem] lg:leading-[1.12]">
        <Unbroken text={title} />
      </h2>
    </div>
  );
}

const widths = [480, 800, 1200, 1600];

function photoUrl({ id, source, bottomStrip }: PhotoSource, width: number) {
  if (source === "pexels") {
    return `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${width}`;
  }
  const strip = bottomStrip ? `&ar=${bottomStrip}&crop=bottom` : "";
  return `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${width}&q=70${strip}`;
}

/** Sits behind or beside text that already says the same thing, so its alt text is empty. */
export function Photo({ photo, sizes, className = "" }: { photo: PhotoSource; sizes: string; className?: string }) {
  return (
    <img
      src={photoUrl(photo, 1200)}
      srcSet={widths.map((width) => `${photoUrl(photo, width)} ${width}w`).join(", ")}
      sizes={sizes}
      alt=""
      loading="lazy"
      decoding="async"
      className={`h-full w-full object-cover ${className}`}
      style={{ objectPosition: photo.focus ?? "50% 50%" }}
    />
  );
}

type LiveProps = { children: ReactNode; className?: string; decorative?: boolean };

/** Lets the artwork inside play its short animation only while it can be seen. */
export function Live({ children, className = "", decorative = true }: LiveProps) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.35 });
  return (
    <div ref={ref} data-live={inView} className={`ind-live ${className}`} aria-hidden={decorative || undefined}>
      {children}
    </div>
  );
}
