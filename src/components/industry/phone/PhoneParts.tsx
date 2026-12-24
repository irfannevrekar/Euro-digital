import { Plus } from "lucide-react";
import type { ReactNode } from "react";
import { Unbroken } from "../StoryParts";
import { twoLineSize } from "./headingSize";

export function PhoneHeading({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div className="@container">
      <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-blue-700">{eyebrow}</p>
      <h2 style={twoLineSize(title)} className="text-balance font-bold leading-[1.23] tracking-tight text-[var(--primary-navy)]">
        <Unbroken always text={title} />
      </h2>
    </div>
  );
}

/** A list row that opens on tap. It starts closed, so the whole list can be scanned first. */
export function TapToOpen({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <details className="ind-question">
      <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-4 rounded-lg px-4 py-3 active:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cyan-600">
        {label}
        <span className="ind-question-sign flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-(--ind-navy) transition-[transform,background-color,color] duration-200" aria-hidden="true">
          <Plus className="h-4 w-4" />
        </span>
      </summary>
      <div className="px-4 pb-5">{children}</div>
    </details>
  );
}
