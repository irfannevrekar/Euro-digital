import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export type NodeState = "on" | "good" | "off" | "ghost";

const nodeStyles: Record<NodeState, { fill: string; stroke: string; ink: string }> = {
  on: { fill: "var(--g-on)", stroke: "var(--g-on)", ink: "var(--g-on-ink)" },
  good: { fill: "var(--g-good)", stroke: "var(--g-good)", ink: "var(--g-on-ink)" },
  off: { fill: "var(--g-surface)", stroke: "var(--g-line)", ink: "var(--g-ink)" },
  ghost: { fill: "var(--g-surface)", stroke: "var(--g-line)", ink: "var(--g-faint)" },
};

type CanvasProps = {
  tone?: "light" | "dark";
  viewBox?: string;
  className?: string;
  children: ReactNode;
};

/** Every drawing repeats something already written beside it, so it is hidden from screen readers. */
export function Canvas({ tone = "light", viewBox = "0 0 240 150", className = "", children }: CanvasProps) {
  return (
    <svg
      viewBox={viewBox}
      data-tone={tone}
      className={`ind-g ${className}`}
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

type IcoProps = { icon: LucideIcon; x: number; y: number; size?: number; color?: string; weight?: number };

export function Ico({ icon: Icon, x, y, size = 16, color = "var(--g-ink)", weight = 1.9 }: IcoProps) {
  return (
    <Icon x={x - size / 2} y={y - size / 2} width={size} height={size} color={color} strokeWidth={weight} />
  );
}

type NodeProps = { icon: LucideIcon; x: number; y: number; r?: number; state?: NodeState };

export function Node({ icon, x, y, r = 14, state = "off" }: NodeProps) {
  const style = nodeStyles[state];
  return (
    <g opacity={state === "ghost" ? 0.75 : 1}>
      <circle
        cx={x}
        cy={y}
        r={r}
        fill={style.fill}
        stroke={style.stroke}
        strokeWidth={1.4}
        strokeDasharray={state === "ghost" ? "3 3" : undefined}
      />
      <Ico icon={icon} x={x} y={y} size={r * 1.08} color={style.ink} />
    </g>
  );
}

export function Wire({ d, live = false, faint = false }: { d: string; live?: boolean; faint?: boolean }) {
  return (
    <path
      d={d}
      stroke={live ? "var(--g-on)" : "var(--g-line)"}
      strokeWidth={live ? 2 : 1.4}
      strokeDasharray={live ? undefined : "3 5"}
      strokeLinecap="round"
      opacity={faint ? 0.6 : 1}
    />
  );
}

/** A stand-in for a line of writing. */
export function Line({ x, y, w, state = "off" }: { x: number; y: number; w: number; state?: NodeState }) {
  const missing = state === "ghost";
  return (
    <rect
      x={x}
      y={y - 2.5}
      width={w}
      height={5}
      rx={2.5}
      fill={missing ? "none" : state === "off" ? "var(--g-line)" : "var(--g-on)"}
      stroke={missing ? "var(--g-line)" : "none"}
      strokeDasharray={missing ? "3 3" : undefined}
    />
  );
}

export function Sheet({ x, y, w, h, r = 9 }: { x: number; y: number; w: number; h: number; r?: number }) {
  return (
    <rect x={x} y={y} width={w} height={h} rx={r} fill="var(--g-surface)" stroke="var(--g-line)" strokeWidth={1.4} />
  );
}
