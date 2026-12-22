import { useId } from "react";
import type { ReactNode } from "react";
import type { Emblem } from "../../../data/industryVisuals";

const line = { stroke: "currentColor", strokeWidth: 1, fill: "none" } as const;

/** A quiet line texture drawn from each industry's own world. */
const patterns: Record<Emblem, { w: number; h: number; art: ReactNode }> = {
  towers: { w: 44, h: 52, art: <path {...line} d="M8 8H18V22H8ZM26 8H36V22H26ZM8 32H18V46H8ZM26 32H36V46H26Z" /> },
  clinic: { w: 150, h: 60, art: <path {...line} d="M0 30H48L56 14L68 48L78 22L84 30H150" /> },
  roundtable: { w: 88, h: 88, art: <><circle {...line} cx={44} cy={44} r={20} /><path {...line} d="M44 0V16M44 72V88M0 44H16M72 44H88" /><circle cx={44} cy={20} r={3} fill="currentColor" /><circle cx={68} cy={44} r={3} fill="currentColor" /></> },
  dashboard: { w: 48, h: 48, art: <path {...line} d="M24 19V29M19 24H29M0 0H4M44 48H48" /> },
  umbrella: { w: 64, h: 32, art: <path {...line} d="M0 32A32 32 0 0 1 64 32M12 32A20 20 0 0 1 52 32M-32 32A32 32 0 0 1 32 0M64 0" /> },
  bank: { w: 80, h: 28, art: <path {...line} d="M0 14C20 -4 20 -4 40 14S60 32 80 14M0 14C20 32 20 32 40 14S60 -4 80 14" /> },
  roof: { w: 46, h: 34, art: <path {...line} d="M12 0H46L34 34H0ZM29 0L17 34M6 17H40" /> },
  funnel: { w: 120, h: 120, art: <><circle {...line} cx={0} cy={120} r={36} /><circle {...line} cx={0} cy={120} r={64} /><circle {...line} cx={0} cy={120} r={92} /></> },
  shop: { w: 58, h: 70, art: <path {...line} strokeWidth={1.4} d="M6 14V56M10 14V56M17 14V56M20 14V56M28 14V56M35 14V56M38 14V56M46 14V56" /> },
  campus: { w: 120, h: 30, art: <path {...line} d="M0 29.5H120M24 0V30" /> },
  scales: { w: 34, h: 100, art: <path {...line} d="M6 0V100M12 0V100M22 0V100M28 0V100" /> },
  freight: { w: 90, h: 48, art: <path {...line} d="M4 6H42V42H4ZM12 6V42M20 6V42M28 6V42M36 6V42M50 24H84" strokeDasharray="none" /> },
  dining: { w: 92, h: 92, art: <><circle {...line} cx={46} cy={46} r={30} /><circle {...line} cx={46} cy={46} r={19} /></> },
  journey: { w: 160, h: 80, art: <><path {...line} strokeDasharray="4 6" d="M10 70C40 10 110 10 150 60" /><circle cx={10} cy={70} r={3} fill="currentColor" /><circle cx={150} cy={60} r={3} fill="currentColor" /></> },
};

function Motif({ emblem, className = "" }: { emblem: Emblem; className?: string }) {
  const id = useId();
  const { w, h, art } = patterns[emblem];
  return (
    <svg className={`pointer-events-none absolute ${className}`} width="100%" height="100%" aria-hidden="true" focusable="false">
      <defs>
        <pattern id={id} width={w} height={h} patternUnits="userSpaceOnUse">{art}</pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

export default Motif;
