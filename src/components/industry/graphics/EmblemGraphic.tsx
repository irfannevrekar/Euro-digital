import {
  AudioLines, Car, Check, Container, CreditCard, Flag, Heart, HeartPulse, Home, Landmark, MapPin, Megaphone, MousePointer2,
  Plane, Scale, Ship, ShoppingBag, Sun, Truck, UserRound, UtensilsCrossed, Wine,
} from "lucide-react";
import type { ReactNode } from "react";
import type { Emblem } from "../../../data/industryVisuals";
import { Canvas, Ico, Node, Wire } from "./parts";

const block = { fill: "var(--g-fill)", stroke: "var(--g-line)", strokeWidth: 1.2 };
const steps = (count: number) => Array.from({ length: count }, (_, index) => index);

function Towers() {
  const towers = [{ x: 14, y: 46, cols: 3, rows: 5 }, { x: 62, y: 14, cols: 4, rows: 7 }, { x: 122, y: 34, cols: 3, rows: 6 }];
  return (
    <>
      {towers.map(({ x, y, cols, rows }, tower) => (
        <g key={x}>
          <rect x={x} y={y} width={cols * 12 + 6} height={112 - y} rx={3} {...block} />
          {steps(cols * rows).map((cell) => {
            const lit = tower === 1 && cell === 9;
            return <rect key={cell} x={x + 5.5 + (cell % cols) * 12} y={y + 7 + Math.floor(cell / cols) * 12.5} width={7} height={8} rx={1.2} fill={lit ? "var(--g-on)" : "var(--g-line)"} opacity={lit ? 1 : 0.65} />;
          })}
        </g>
      ))}
      <Wire d="M82 46V8H132" live />
      <Node icon={MapPin} x={142} y={13} r={11} state="on" />
    </>
  );
}

function Clinic() {
  return (
    <>
      <rect x={14} y={14} width={140} height={98} rx={10} {...block} fill="var(--g-surface)" />
      {steps(15).map((slot) => {
        const x = 24 + (slot % 5) * 25;
        const y = 34 + Math.floor(slot / 5) * 24;
        const chosen = slot === 8;
        return (
          <g key={slot}>
            <rect x={x} y={y} width={20} height={18} rx={4} fill={chosen ? "var(--g-on)" : "var(--g-fill)"} />
            {chosen && <Ico icon={Check} x={x + 10} y={y + 9} size={11} color="var(--g-on-ink)" weight={3} />}
          </g>
        );
      })}
      <path d="M22 24H58L63 17L70 30L75 24H146" stroke="var(--g-on)" strokeWidth={1.8} strokeLinejoin="round" />
      <Node icon={HeartPulse} x={150} y={16} r={13} state="on" />
    </>
  );
}

function Roundtable() {
  return (
    <>
      <ellipse cx={84} cy={64} rx={42} ry={25} {...block} />
      {[[84, 18], [146, 44], [146, 86], [22, 44], [22, 86]].map(([x, y], index) => (
        <g key={`${x}${y}`}>
          <Wire d={`M84 64L${x} ${y}`} live={index === 1} faint={index !== 1} />
          <Node icon={UserRound} x={x} y={y} r={12} state={index === 1 ? "on" : "off"} />
        </g>
      ))}
      <Node icon={AudioLines} x={84} y={64} r={14} state="on" />
    </>
  );
}

function Dashboard() {
  return (
    <>
      <rect x={10} y={12} width={148} height={100} rx={9} {...block} fill="var(--g-surface)" />
      <path d="M10 28H158M44 28V112" stroke="var(--g-line)" />
      {[18, 25, 32].map((x) => <circle key={x} cx={x} cy={20} r={2.2} fill="var(--g-line)" />)}
      {[40, 54, 68, 82].map((y, index) => <rect key={y} x={18} y={y} width={18} height={6} rx={3} fill={index === 1 ? "var(--g-on)" : "var(--g-fill)"} />)}
      <rect x={54} y={38} width={44} height={28} rx={5} fill="var(--g-fill)" />
      <rect x={104} y={38} width={44} height={28} rx={5} fill="var(--g-on)" opacity={0.25} />
      <path d="M54 102C70 96 78 82 94 86S120 78 148 74" stroke="var(--g-on)" strokeWidth={2} strokeLinecap="round" />
      <path d="M54 102H148" stroke="var(--g-line)" strokeDasharray="3 4" />
      <Ico icon={MousePointer2} x={134} y={58} size={18} color="var(--g-on)" />
    </>
  );
}

function Umbrella() {
  return (
    <>
      <path d="M16 62A68 52 0 0 1 152 62C144 54 128 54 118 62C108 54 94 54 84 62C74 54 60 54 50 62C40 54 24 54 16 62Z" fill="var(--g-on)" opacity={0.3} stroke="var(--g-on)" strokeWidth={1.6} />
      <path d="M84 8V100A8 8 0 0 1 68 100" stroke="var(--g-ink)" strokeWidth={2} strokeLinecap="round" />
      <Node icon={Home} x={44} y={92} r={14} />
      <Node icon={Car} x={108} y={92} r={14} />
      <Node icon={Heart} x={142} y={92} r={14} />
    </>
  );
}

function Bank() {
  return (
    <>
      <path d="M22 44L80 14L138 44Z" {...block} strokeLinejoin="round" />
      <rect x={24} y={46} width={112} height={7} rx={2} fill="var(--g-line)" />
      {[34, 58, 82, 106].map((x) => <rect key={x} x={x} y={56} width={18} height={40} rx={2} {...block} />)}
      <rect x={18} y={99} width={124} height={9} rx={2} fill="var(--g-line)" />
      <Ico icon={Landmark} x={80} y={34} size={13} color="var(--g-on)" />
      <g transform="rotate(-8 128 86)">
        <rect x={100} y={68} width={58} height={36} rx={6} fill="var(--g-on)" />
        <Ico icon={CreditCard} x={114} y={80} size={14} color="var(--g-on-ink)" />
        <path d="M108 95H150" stroke="var(--g-on-ink)" strokeWidth={2.4} strokeDasharray="8 4" opacity={0.6} />
      </g>
    </>
  );
}

function Roof() {
  return (
    <>
      <path d="M30 68H138V112H30Z" {...block} />
      <path d="M16 70L52 26H152L132 70Z" fill="var(--g-surface)" stroke="var(--g-line)" strokeWidth={1.4} strokeLinejoin="round" />
      {steps(8).map((cell) => {
        const col = cell % 4;
        const row = Math.floor(cell / 4);
        const x = 58 + col * 21 - row * 11;
        const y = 32 + row * 17;
        return <path key={cell} d={`M${x} ${y}H${x + 18}L${x + 9} ${y + 14}H${x - 9}Z`} fill="var(--g-on)" opacity={0.45 + ((cell * 3) % 5) * 0.12} />;
      })}
      <rect x={52} y={82} width={18} height={30} rx={2} fill="var(--g-line)" />
      <rect x={92} y={82} width={28} height={16} rx={2} fill="var(--g-line)" opacity={0.7} />
      <Node icon={Sun} x={24} y={22} r={14} state="on" />
    </>
  );
}

function Funnel() {
  return (
    <>
      <path d="M14 18H154L112 60V96L64 108V60Z" fill="var(--g-fill)" stroke="var(--g-line)" strokeWidth={1.4} strokeLinejoin="round" />
      <path d="M40 44H128L112 60H64Z" fill="var(--g-on)" opacity={0.35} />
      {[[36, 28], [60, 32], [84, 27], [108, 33], [132, 28]].map(([x, y], index) => <circle key={x} cx={x} cy={y} r={4} fill={index % 2 ? "var(--g-on)" : "var(--g-line)"} />)}
      {[[78, 52], [98, 52]].map(([x, y]) => <circle key={x} cx={x} cy={y} r={4} fill="var(--g-on)" />)}
      <Node icon={Megaphone} x={24} y={84} r={14} state="off" />
      <Node icon={Check} x={88} y={80} r={12} state="good" />
    </>
  );
}

function Shop() {
  return (
    <>
      <rect x={50} y={6} width={68} height={108} rx={11} {...block} fill="var(--g-surface)" />
      <rect x={74} y={11} width={20} height={3} rx={1.5} fill="var(--g-line)" />
      {steps(6).map((cell) => <rect key={cell} x={58 + (cell % 2) * 28} y={22 + Math.floor(cell / 2) * 26} width={24} height={22} rx={4} fill={cell === 3 ? "var(--g-on)" : "var(--g-fill)"} />)}
      <rect x={58} y={101} width={52} height={7} rx={3.5} fill="var(--g-on)" />
      <Wire d="M108 60C130 60 136 66 140 76" live />
      <Node icon={ShoppingBag} x={142} y={88} r={14} state="on" />
      <Node icon={Truck} x={24} y={88} r={13} />
      <Wire d="M24 73C24 50 34 40 48 40" />
    </>
  );
}

function Campus() {
  return (
    <>
      <path d="M12 58H156V106H12Z" {...block} />
      <path d="M58 58V40L84 24L110 40V58" {...block} strokeLinejoin="round" />
      <rect x={58} y={56} width={52} height={50} fill="var(--g-surface)" stroke="var(--g-line)" />
      {[22, 38, 122, 138].map((x) => [68, 86].map((y) => <rect key={`${x}${y}`} x={x} y={y} width={9} height={11} rx={1.5} fill="var(--g-line)" />))}
      {[64, 78, 92].map((x) => <path key={x} d={`M${x} 62V88`} stroke="var(--g-line)" strokeWidth={4} />)}
      <path d="M76 106V92A8 8 0 0 1 92 92V106Z" fill="var(--g-on)" />
      <circle cx={84} cy={42} r={5} fill="var(--g-on)" opacity={0.6} />
      <Ico icon={Flag} x={90} y={15} size={16} color="var(--g-on)" />
      <Wire d="M84 108C84 114 104 114 160 114" live />
    </>
  );
}

function Scales() {
  return (
    <>
      {[[14, 62], [28, 50], [42, 56], [126, 54], [140, 48], [154, 60]].map(([x, y], index) => (
        <g key={x}>
          <rect x={x - 6} y={y} width={12} height={106 - y} rx={2} {...block} fill={index === 4 ? "var(--g-on)" : "var(--g-fill)"} />
          <path d={`M${x - 3} ${y + 9}H${x + 3}`} stroke="var(--g-line)" strokeWidth={1.6} />
        </g>
      ))}
      <path d="M6 107H162" stroke="var(--g-line)" strokeWidth={2} />
      <circle cx={84} cy={56} r={34} fill="var(--g-surface)" stroke="var(--g-line)" />
      <Ico icon={Scale} x={84} y={56} size={40} color="var(--g-on)" weight={1.5} />
    </>
  );
}

function Freight() {
  return (
    <>
      {[[12, 74], [48, 74], [30, 54], [66, 54], [84, 74], [48, 34]].map(([x, y], index) => (
        <g key={`${x}${y}`}>
          <rect x={x} y={y} width={34} height={18} rx={2} fill={index === 5 ? "var(--g-on)" : "var(--g-fill)"} stroke="var(--g-line)" />
          {[8, 14, 20, 26].map((dx) => <path key={dx} d={`M${x + dx} ${y + 3}V${y + 15}`} stroke="var(--g-line)" />)}
        </g>
      ))}
      <path d="M65 34V12H138V62" stroke="var(--g-ink)" strokeWidth={1.8} />
      <Node icon={Container} x={138} y={24} r={11} state="on" />
      <Node icon={Truck} x={140} y={80} r={15} />
      <path d="M8 102C28 96 40 108 60 102S92 96 112 102S144 108 162 102" stroke="var(--g-on)" strokeWidth={1.8} />
      <Ico icon={Ship} x={24} y={36} size={16} />
    </>
  );
}

function Dining() {
  return (
    <>
      <circle cx={80} cy={60} r={46} fill="var(--g-surface)" stroke="var(--g-line)" strokeWidth={1.4} />
      {[[80, 34], [106, 60], [80, 86], [54, 60]].map(([x, y], index) => (
        <g key={`${x}${y}`}>
          <circle cx={x} cy={y} r={11} fill={index === 1 ? "var(--g-on)" : "var(--g-fill)"} stroke="var(--g-line)" />
          <circle cx={x} cy={y} r={6} fill="none" stroke={index === 1 ? "var(--g-on-ink)" : "var(--g-line)"} opacity={0.6} />
        </g>
      ))}
      {[[80, 6, 0], [134, 60, 90], [26, 60, 90]].map(([x, y, turn]) => <rect key={`${x}${y}`} x={x - 13} y={y - 4} width={26} height={8} rx={4} fill="var(--g-line)" transform={`rotate(${turn} ${x} ${y})`} />)}
      <Ico icon={UtensilsCrossed} x={80} y={60} size={15} color="var(--g-on)" />
      <Node icon={Wine} x={148} y={22} r={13} state="on" />
    </>
  );
}

function Journey() {
  return (
    <>
      <circle cx={70} cy={76} r={52} {...block} fill="var(--g-fill)" opacity={0.7} />
      <path d="M18 76H122M70 24V128M32 42C54 58 88 58 108 42M32 108C54 94 88 94 108 108M70 24C40 50 40 100 70 128M70 24C100 50 100 100 70 128" stroke="var(--g-line)" />
      <Wire d="M42 86C54 20 112 4 142 40" live />
      <Node icon={MapPin} x={42} y={88} r={11} state="on" />
      <Ico icon={Plane} x={104} y={22} size={18} color="var(--g-on)" />
      <Node icon={MapPin} x={144} y={48} r={12} state="good" />
    </>
  );
}

const emblems: Record<Emblem, () => ReactNode> = {
  towers: Towers, clinic: Clinic, roundtable: Roundtable, dashboard: Dashboard, umbrella: Umbrella, bank: Bank, roof: Roof,
  funnel: Funnel, shop: Shop, campus: Campus, scales: Scales, freight: Freight, dining: Dining, journey: Journey,
};

/** The industry's own signature drawing. */
function EmblemGraphic({ emblem, tone = "light", className }: { emblem: Emblem; tone?: "light" | "dark"; className?: string }) {
  const Drawing = emblems[emblem];
  return (
    <Canvas viewBox="0 0 168 118" tone={tone} className={className}>
      <Drawing />
    </Canvas>
  );
}

export default EmblemGraphic;
