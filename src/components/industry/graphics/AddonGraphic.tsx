import {
  BadgeCheck, Bell, CalendarDays, Check, Clock, Flag, Headphones, Hourglass, MapPin, MessageCircle, Phone, PhoneCall, Play,
  RotateCcw, Star, UserRound, UserRoundCheck, Wallet,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { AddonKind, AddonVisual } from "../../../data/industryVisuals";
import { Canvas, Ico, Line, Node, Sheet, Wire } from "./parts";

type SceneProps = { icon: LucideIcon };

const steps = (count: number) => Array.from({ length: count }, (_, index) => index);

function Reminder({ icon }: SceneProps) {
  return (
    <>
      <Sheet x={62} y={24} w={116} h={104} r={12} />
      <path d="M62 46H178" stroke="var(--g-line)" />
      {[86, 154].map((x) => <path key={x} d={`M${x} 17V31`} stroke="var(--g-ink)" strokeWidth={3} strokeLinecap="round" />)}
      {steps(12).map((day) => <circle key={day} cx={78 + (day % 4) * 28} cy={62 + Math.floor(day / 4) * 24} r={4} fill="var(--g-line)" />)}
      <Node icon={icon} x={120} y={87} r={21} state="on" />
      <Wire d="M44 52C30 70 30 90 44 106" /><Wire d="M196 52C210 70 210 90 196 106" />
      <Node icon={Bell} x={48} y={42} r={14} /><Node icon={RotateCcw} x={48} y={114} r={14} />
      <Node icon={Check} x={194} y={42} r={14} state="good" />
    </>
  );
}

function Reactivate({ icon }: SceneProps) {
  return (
    <>
      {[0, 1, 2].map((row) => (
        <g key={row} opacity={0.45 + row * 0.15}>
          <Sheet x={22 + row * 7} y={26 + row * 13} w={96} h={48} />
          <Ico icon={UserRound} x={40 + row * 7} y={50 + row * 13} size={16} color="var(--g-faint)" />
        </g>
      ))}
      <Line x={64} y={70} w={44} /><Line x={64} y={82} w={28} />
      <Wire d="M134 82C152 82 150 60 170 60" live />
      <Node icon={PhoneCall} x={150} y={76} r={12} state="on" />
      <Node icon={icon} x={196} y={56} r={24} state="on" />
      <Node icon={UserRoundCheck} x={186} y={112} r={14} state="good" />
      <Wire d="M193 82V96" live />
    </>
  );
}

function Feedback({ icon }: SceneProps) {
  return (
    <>
      <path d="M52 22H196a14 14 0 0 1 14 14V84a14 14 0 0 1 -14 14H92L68 120V98H52a14 14 0 0 1 -14 -14V36a14 14 0 0 1 14 -14Z" fill="var(--g-surface)" stroke="var(--g-line)" strokeWidth={1.4} />
      {steps(5).map((star) => <Ico key={star} icon={Star} x={78 + star * 21} y={48} size={17} color={star < 4 ? "var(--g-on)" : "var(--g-line)"} />)}
      <Line x={70} y={70} w={104} /><Line x={70} y={82} w={66} />
      <Node icon={icon} x={36} y={34} r={18} state="on" />
      <Node icon={Flag} x={202} y={108} r={15} />
    </>
  );
}

function Renewal({ icon }: SceneProps) {
  return (
    <>
      <circle cx={120} cy={75} r={50} stroke="var(--g-line)" strokeWidth={7} />
      <path d="M120 25A50 50 0 1 1 72 61" stroke="var(--g-on)" strokeWidth={7} strokeLinecap="round" />
      <Node icon={icon} x={120} y={75} r={24} state="on" />
      <Node icon={Bell} x={84} y={36} r={14} /><Node icon={CalendarDays} x={186} y={36} r={13} />
      <Node icon={Phone} x={186} y={116} r={13} /><Wire d="M150 38H172" /><Wire d="M158 108H172" />
    </>
  );
}

function Documents({ icon }: SceneProps) {
  return (
    <>
      <path d="M34 48a8 8 0 0 1 8 -8H84l12 12H150a8 8 0 0 1 8 8V118a8 8 0 0 1 -8 8H42a8 8 0 0 1 -8 -8Z" fill="var(--g-fill)" stroke="var(--g-line)" strokeWidth={1.4} />
      <g transform="rotate(-6 80 60)"><Sheet x={54} y={20} w={52} h={62} r={6} /><Line x={62} y={36} w={34} /><Line x={62} y={47} w={24} /></g>
      <g transform="rotate(5 122 58)"><Sheet x={98} y={24} w={52} h={62} r={6} /><Ico icon={icon} x={124} y={46} size={24} color="var(--g-on)" /></g>
      <path d="M26 74H166L156 128H36Z" fill="var(--g-surface)" stroke="var(--g-line)" strokeWidth={1.4} strokeLinejoin="round" />
      {[62, 86, 110].map((x) => <Node key={x} icon={Check} x={x} y={101} r={8} state="good" />)}
      <Node icon={Hourglass} x={134} y={101} r={8} state="ghost" />
      <Wire d="M166 92C182 88 186 78 194 68" live /><Node icon={PhoneCall} x={204} y={56} r={17} state="on" />
    </>
  );
}

function Payment({ icon }: SceneProps) {
  return (
    <>
      <path d="M44 18H124V124L114 116L104 124L94 116L84 124L74 116L64 124L54 116L44 124Z" fill="var(--g-surface)" stroke="var(--g-line)" strokeWidth={1.4} strokeLinejoin="round" />
      <Ico icon={icon} x={84} y={42} size={26} color="var(--g-on)" />
      <Line x={58} y={68} w={52} /><Line x={58} y={80} w={36} /><Line x={58} y={96} w={52} state="on" />
      <Wire d="M126 58H156" live /><Wire d="M178 78V94" live />
      <Node icon={Bell} x={178} y={56} r={21} state="on" />
      <Node icon={Wallet} x={178} y={112} r={16} state="good" />
    </>
  );
}

function Invite({ icon }: SceneProps) {
  return (
    <>
      {[30, 75, 120].map((y, index) => (
        <g key={y}>
          <Wire d={`M82 75C120 75 130 ${y} 158 ${y}`} live={index !== 2} />
          <Node icon={index === 1 ? UserRoundCheck : UserRound} x={176} y={y} r={16} state={index === 1 ? "good" : "off"} />
          <Node icon={index % 2 ? Phone : MessageCircle} x={130} y={y === 75 ? 75 : y + (y < 75 ? 10 : -10)} r={9} state="on" />
        </g>
      ))}
      <circle cx={56} cy={75} r={38} fill="var(--g-on)" opacity={0.18} />
      <Node icon={icon} x={56} y={75} r={26} state="on" />
    </>
  );
}

function Tracking({ icon }: SceneProps) {
  return (
    <>
      <Wire d="M28 104C66 104 58 50 100 50S146 96 180 96" live />
      <Wire d="M180 96C204 96 202 54 212 40" />
      {[[28, 104], [100, 50]].map(([x, y]) => <Node key={x} icon={Check} x={x} y={y} r={11} state="good" />)}
      <Node icon={icon} x={164} y={92} r={22} state="on" />
      <Node icon={MapPin} x={212} y={36} r={14} state="ghost" />
      <Sheet x={118} y={18} w={62} h={30} /><Ico icon={MessageCircle} x={134} y={33} size={14} color="var(--g-on)" /><Line x={146} y={33} w={24} />
      <Wire d="M160 50V68" />
    </>
  );
}

function Onboarding({ icon }: SceneProps) {
  return (
    <>
      <Sheet x={22} y={16} w={134} h={118} r={12} />
      {steps(4).map((row) => (
        <g key={row}>
          <Node icon={row < 3 ? Check : icon} x={42} y={38 + row * 25} r={9} state={row < 2 ? "good" : row === 2 ? "on" : "ghost"} />
          <Line x={60} y={38 + row * 25} w={row % 2 ? 58 : 78} state={row === 2 ? "on" : "off"} />
        </g>
      ))}
      <Wire d="M158 88H178" live /><Node icon={Headphones} x={198} y={84} r={21} state="on" />
    </>
  );
}

function Storefront({ icon }: SceneProps) {
  return (
    <>
      <Sheet x={32} y={8} w={84} h={134} r={14} />
      <Node icon={MessageCircle} x={50} y={26} r={9} state="good" /><Line x={64} y={26} w={36} />
      {steps(4).map((cell) => <rect key={cell} x={42 + (cell % 2) * 34} y={42 + Math.floor(cell / 2) * 32} width={29} height={27} rx={5} fill={cell === 1 ? "var(--g-on)" : "var(--g-fill)"} />)}
      <rect x={42} y={112} width={63} height={16} rx={8} fill="var(--g-on)" /><Ico icon={Wallet} x={74} y={120} size={11} color="var(--g-on-ink)" />
      <Wire d="M118 54H150" live /><Wire d="M118 104H150" live />
      <Node icon={icon} x={174} y={52} r={21} state="on" /><Node icon={BadgeCheck} x={174} y={106} r={18} state="good" />
    </>
  );
}

function Film({ icon }: SceneProps) {
  return (
    <>
      <Sheet x={28} y={26} w={148} h={98} r={10} />
      {steps(7).map((hole) => <g key={hole}><rect x={38 + hole * 19} y={32} width={10} height={7} rx={2} fill="var(--g-line)" /><rect x={38 + hole * 19} y={111} width={10} height={7} rx={2} fill="var(--g-line)" /></g>)}
      <rect x={38} y={46} width={128} height={58} rx={6} fill="var(--g-on)" opacity={0.24} />
      <Node icon={Play} x={102} y={75} r={18} state="on" />
      <Node icon={icon} x={190} y={34} r={18} state="good" />
    </>
  );
}

function Pipeline() {
  const lanes = [3, 2, 2, 1];
  return (
    <>
      {lanes.map((cards, lane) => (
        <g key={lane}>
          <rect x={14 + lane * 54} y={14} width={48} height={122} rx={9} fill="var(--g-fill)" opacity={0.8} />
          <rect x={22 + lane * 54} y={22} width={24} height={5} rx={2.5} fill={lane === 3 ? "var(--g-good)" : "var(--g-on)"} />
          {steps(cards).map((card) => <g key={card}><Sheet x={20 + lane * 54} y={36 + card * 31} w={36} h={25} r={5} /><Ico icon={lane === 3 ? BadgeCheck : UserRound} x={38 + lane * 54} y={48.5 + card * 31} size={12} color={lane === 3 ? "var(--g-good)" : "var(--g-ink)"} /></g>)}
        </g>
      ))}
      <Wire d="M26 129.5H190" live />
    </>
  );
}

function Webpage({ icon }: SceneProps) {
  return (
    <>
      <Sheet x={20} y={16} w={152} h={110} r={10} /><path d="M20 34H172" stroke="var(--g-line)" />
      {[32, 40, 48].map((x) => <circle key={x} cx={x} cy={25} r={2.4} fill="var(--g-line)" />)}
      <rect x={32} y={44} width={62} height={44} rx={5} fill="var(--g-on)" opacity={0.3} />
      <Line x={104} y={50} w={54} /><Line x={104} y={62} w={40} /><rect x={104} y={72} width={36} height={13} rx={6} fill="var(--g-on)" />
      {[32, 78, 124].map((x) => <rect key={x} x={x} y={98} width={36} height={18} rx={4} fill="var(--g-fill)" />)}
      <Sheet x={166} y={48} w={50} h={88} r={9} /><Ico icon={icon} x={191} y={74} size={22} color="var(--g-on)" /><Line x={176} y={98} w={30} /><rect x={176} y={112} width={30} height={11} rx={5.5} fill="var(--g-on)" />
    </>
  );
}

function Handover({ icon }: SceneProps) {
  return (
    <>
      <Wire d="M56 92H98" live /><Wire d="M136 92H172" live /><Wire d="M16 128H226" faint />
      <Node icon={icon} x={38} y={92} r={20} state="on" />
      <Node icon={PhoneCall} x={117} y={92} r={19} state="on" />
      <Sheet x={84} y={24} w={66} h={32} /><Ico icon={Clock} x={102} y={40} size={16} color="var(--g-on)" /><Line x={116} y={40} w={24} /><Wire d="M117 58V72" />
      <Sheet x={174} y={52} w={46} h={76} r={6} /><circle cx={211} cy={94} r={2.4} fill="var(--g-ink)" />
      <Node icon={Check} x={194} y={76} r={11} state="good" />
    </>
  );
}

const scenes: Record<AddonKind, (props: SceneProps) => ReactNode> = {
  reminder: Reminder, reactivate: Reactivate, feedback: Feedback, renewal: Renewal, documents: Documents, payment: Payment,
  invite: Invite, tracking: Tracking, onboarding: Onboarding, storefront: Storefront, film: Film, pipeline: Pipeline,
  webpage: Webpage, handover: Handover,
};

function AddonGraphic({ visual }: { visual: AddonVisual }) {
  const Scene = scenes[visual.kind];
  return (
    <Canvas>
      <Scene icon={visual.icon} />
    </Canvas>
  );
}

export default AddonGraphic;
