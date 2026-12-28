import { Check, CircleCheck } from "lucide-react";
import type { ReactNode } from "react";

/** The buttons after a payment. */
export const resultLinkClass =
  "inline-flex min-h-11 items-center rounded-xl border-[1.5px] border-slate-200 bg-white px-5 py-3 font-semibold text-slate-900 hover:border-slate-400";

export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="mb-1 text-xs font-bold uppercase tracking-[0.16em] text-blue-700">{children}</p>;
}

export function MiniLabel({ children }: { children: ReactNode }) {
  return <p className="mb-3 text-xs font-bold uppercase tracking-[0.14em] text-slate-500">{children}</p>;
}

/** One numbered step of the form, such as "1 Choose your solutions". */
export function StepCard({ step, title, note, error, children }: { step: number; title: string; note?: string; error?: string; children: ReactNode }) {
  const errorId = `step-${step}-error`;

  return (
    <fieldset
      aria-describedby={error ? errorId : undefined}
      className="min-w-0 rounded-3xl border border-slate-200 bg-white px-4 py-5 shadow-[0_1px_3px_rgba(0,0,0,0.06)] sm:p-6 md:p-8"
    >
      <legend className="float-left mb-2 flex w-full flex-wrap items-center gap-3 text-xl font-bold text-slate-900">
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-(--primary-navy-dark) text-[0.9375rem] text-white">{step}</span>
        {title}
        {note && <span className="text-sm font-normal text-slate-500">{note}</span>}
      </legend>
      <div className="clear-both">
        {error && <p id={errorId} className="mb-2 text-sm font-medium text-red-700">{error}</p>}
        {children}
      </div>
    </fieldset>
  );
}

type CheckBoxProps = {
  name: string;
  checked: boolean;
  onChange: () => void;
  labelledBy: string;
  describedBy: string;
  className?: string;
};

/** A real checkbox with the site's own look; it must sit inside a `relative` label. */
export function CheckBox({ name, checked, onChange, labelledBy, describedBy, className = "" }: CheckBoxProps) {
  return (
    <span className={`relative inline-flex h-[1.375rem] w-[1.375rem] shrink-0 ${className}`}>
      <input
        type="checkbox"
        name={name}
        checked={checked}
        onChange={onChange}
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        className="peer absolute inset-0 m-0 h-full w-full cursor-pointer opacity-0"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none flex h-full w-full items-center justify-center rounded-md border-2 border-slate-400 bg-white text-transparent transition-colors peer-checked:border-(--primary-navy-dark) peer-checked:bg-(--primary-navy-dark) peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-cyan-700 peer-focus-visible:ring-offset-2 motion-reduce:transition-none"
      >
        <Check className="h-4 w-4" />
      </span>
    </span>
  );
}

export function TickList({ items, small = false }: { items: string[]; small?: boolean }) {
  return (
    <ul className="mb-5 grid gap-2.5">
      {items.map((item) => (
        <li key={item} className={`flex gap-2.5 leading-normal text-slate-700 ${small ? "text-sm" : "text-[0.9375rem]"}`}>
          <CircleCheck className="mt-[0.2rem] h-4 w-4 shrink-0 text-cyan-700" aria-hidden="true" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}
