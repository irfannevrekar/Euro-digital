import {
  AudioLines, BadgeCheck, Bell, Calendar, Check, Clock, CreditCard, Eye, Headphones, Home, Hourglass, Mail, MapPin,
  MessageCircle, Moon, MousePointerClick, Phone, PhoneCall, PhoneMissed, Reply, RotateCcw, Sun, SunMedium, Tag, Truck,
  UserRound, UserRoundCheck, X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { Challenge, ChallengeKind } from "../../../data/industryVisuals";
import { Canvas, Ico, Line, Node, Sheet, Wire } from "./parts";

type SceneProps = { icons: LucideIcon[]; done: boolean; sent: number };

const pick = (icons: LucideIcon[], index: number) => icons[index % icons.length] ?? UserRound;

/** Enquiries land around the clock; only the ones inside office hours get a call. */
function HoursBand({ icons, done }: SceneProps) {
  const arrivals = [36, 78, 120, 162, 204];
  return (
    <>
      <rect x={16} y={62} width={208} height={26} rx={13} fill={done ? "var(--g-on)" : "var(--g-fill)"} opacity={done ? 0.28 : 1} />
      <rect x={96} y={62} width={48} height={26} rx={13} fill="var(--g-on)" opacity={done ? 0.45 : 0.4} />
      <Ico icon={Moon} x={36} y={75} size={13} />
      <Ico icon={Sun} x={120} y={75} size={14} />
      <Ico icon={Moon} x={204} y={75} size={13} />
      {arrivals.map((x, index) => {
        const answered = done || index === 2;
        const y = index % 2 ? 34 : 24;
        return (
          <g key={x}>
            <Wire d={`M${x} ${y + 13}V60`} live={answered} />
            <Wire d={`M${x} 90V112`} live={answered} />
            <Node icon={pick(icons, index)} x={x} y={y} r={13} state={answered ? "on" : "off"} />
            <Node icon={answered ? PhoneCall : Phone} x={x} y={124} r={12} state={answered ? (done ? "good" : "on") : "ghost"} />
          </g>
        );
      })}
    </>
  );
}

/** One phone, a wall of contacts, and only a few worth the call. */
function DialGrid({ icons, done }: SceneProps) {
  const right = [3, 7, 11];
  const spots = Array.from({ length: 15 }, (_, index) => ({ index, x: 92 + (index % 5) * 32, y: 30 + Math.floor(index / 5) * 45 }));
  return (
    <>
      {spots.filter(({ index }) => !done || right.includes(index)).map(({ index, x, y }) => (
        <Wire key={index} d={`M46 75C${x - 34} 75 ${x - 40} ${y} ${x - 13} ${y}`} live={done} faint />
      ))}
      {spots.map(({ index, x, y }) => {
        const real = right.includes(index);
        return (
          <g key={index} opacity={done && !real ? 0.4 : 1}>
            <Node icon={real && done ? UserRoundCheck : pick(icons, 0)} x={x} y={y} r={12} state={real ? (done ? "good" : "on") : done ? "ghost" : "off"} />
          </g>
        );
      })}
      <Node icon={Phone} x={30} y={75} r={18} state={done ? "on" : "off"} />
    </>
  );
}

/** Two tries, then silence. */
function Attempts({ icons, done }: SceneProps) {
  const tries: [number, number, LucideIcon][] = [[28, 104, Phone], [76, 84, Phone], [124, 70, MessageCircle], [170, 58, Mail]];
  return (
    <>
      <Wire d="M28 104L76 84" live />
      <Wire d="M76 84L124 70L170 58L208 44" live={done} />
      {tries.map(([x, y, icon], index) => (
        <g key={x}>
          <Node icon={icon} x={x} y={y} r={15} state={done || index < 2 ? "on" : "ghost"} />
          <circle cx={x} cy={132} r={3} fill={done || index < 2 ? "var(--g-on)" : "var(--g-line)"} />
        </g>
      ))}
      <Wire d="M28 132H170" faint />
      <Node icon={done ? UserRoundCheck : pick(icons, 0)} x={210} y={42} r={19} state={done ? "good" : "ghost"} />
    </>
  );
}

const rushes = {
  day: { d: "M14 118C30 118 32 34 52 34S74 104 90 104S106 40 122 40S146 104 162 104S178 30 196 30S216 90 226 104V130H14Z", peaks: [[52, 34], [122, 40], [196, 30]] },
  evening: { d: "M14 120C60 118 92 116 116 100S142 26 166 26S200 74 226 108V130H14Z", peaks: [[138, 52], [166, 24], [194, 48]] },
  season: { d: "M14 122C44 120 60 106 80 72S104 22 124 22S152 56 168 84S204 118 226 122V130H14Z", peaks: [[88, 52], [124, 20], [158, 52]] },
};

/** Calls peak above what the desk can pick up. */
function rush(shape: keyof typeof rushes) {
  return function Rush({ icons, done }: SceneProps) {
    const { d, peaks } = rushes[shape];
    return (
      <>
        <path d={d} fill={done ? "var(--g-on)" : "var(--g-fill)"} opacity={done ? 0.32 : 1} />
        <path d={d.replace("V130H14Z", "")} stroke={done ? "var(--g-on)" : "var(--g-line)"} strokeWidth={2} />
        <Wire d="M14 84H226" live={false} />
        <Wire d="M14 130H226" faint />
        <Ico icon={shape === "season" ? Calendar : Sun} x={24} y={142} size={12} />
        <Ico icon={shape === "season" ? Calendar : Moon} x={216} y={142} size={12} />
        {peaks.map(([x, y], index) => (
          <Node key={x} icon={done ? PhoneCall : index === 1 && icons[0] ? icons[0] : PhoneMissed} x={x} y={y} r={14} state={done ? "good" : "ghost"} />
        ))}
      </>
    );
  };
}

/** A pile of reminder calls, made one by one. */
function CallStack({ icons, done }: SceneProps) {
  return (
    <>
      {[0, 1, 2, 3].map((row) => {
        const x = done ? 88 : 88 + (row % 2) * 9;
        const y = 12 + row * 32;
        return (
          <g key={row}>
            <Wire d={`M52 75C70 75 66 ${y + 13} ${x} ${y + 13}`} live={done} />
            <Sheet x={x} y={y} w={132} h={26} />
            <Ico icon={row % 2 ? RotateCcw : Phone} x={x + 16} y={y + 13} size={12} />
            <Line x={x + 30} y={y + 13} w={row % 2 ? 48 : 62} />
            <Node icon={done ? Check : Clock} x={x + 116} y={y + 13} r={8} state={done ? "good" : "ghost"} />
          </g>
        );
      })}
      <Node icon={done ? AudioLines : pick(icons, 0)} x={32} y={75} r={20} state={done ? "on" : "off"} />
    </>
  );
}

/** A week's appointments with holes nobody filled. */
function ScheduleGaps({ icons, done }: SceneProps) {
  const gaps = [2, 8, 9, 16];
  return (
    <>
      <Sheet x={14} y={8} w={212} h={134} r={12} />
      {[0, 1, 2, 3, 4].map((day) => <circle key={day} cx={38 + day * 41} cy={22} r={3} fill="var(--g-line)" />)}
      {Array.from({ length: 20 }, (_, slot) => {
        const x = 22 + Math.floor(slot / 4) * 41;
        const y = 34 + (slot % 4) * 26;
        const empty = gaps.includes(slot) && !done;
        const filled = gaps.includes(slot) && done;
        return (
          <g key={slot}>
            <rect x={x} y={y} width={33} height={20} rx={5} fill={empty ? "none" : filled ? "var(--g-good)" : "var(--g-on)"} opacity={empty || filled ? 1 : 0.3} stroke={empty ? "var(--g-faint)" : "none"} strokeDasharray={empty ? "3 3" : undefined} />
            {empty && <Ico icon={X} x={x + 16.5} y={y + 10} size={11} color="var(--g-faint)" />}
            {filled && <Ico icon={Check} x={x + 16.5} y={y + 10} size={11} color="var(--g-on-ink)" />}
            {!gaps.includes(slot) && slot % 3 === 0 && <Ico icon={pick(icons, 0)} x={x + 16.5} y={y + 10} size={11} />}
          </g>
        );
      })}
    </>
  );
}

/** The day is one long meeting; messages wait for the evening. */
function MeetingBlock({ icons, done }: SceneProps) {
  const waiting = [54, 92, 130];
  return (
    <>
      <Wire d="M14 128H226" faint />
      <rect x={34} y={70} width={122} height={46} rx={12} fill="var(--g-fill)" stroke="var(--g-line)" />
      <Node icon={pick(icons, 0)} x={95} y={93} r={16} />
      {waiting.map((x, index) => (
        <g key={x}>
          <Node icon={index === 1 ? Mail : MessageCircle} x={x} y={done ? 24 : 40 - index * 4} r={13} state={done ? "on" : "ghost"} />
          {done
            ? <><Wire d={`M${x} 38V50`} live /><Node icon={Check} x={x} y={56} r={7} state="good" /></>
            : <Wire d={`M${x + 12} ${34 - index * 4}C${x + 60} 6 200 16 200 76`} faint />}
        </g>
      ))}
      <Node icon={Moon} x={200} y={93} r={17} state={done ? "ghost" : "off"} />
      <Ico icon={Sun} x={22} y={93} size={14} />
    </>
  );
}

/** The quote goes out; a nudge or so later the trail ends. */
function DocTrail({ icons, done, sent }: SceneProps) {
  return (
    <>
      <Sheet x={16} y={30} w={66} h={88} r={10} />
      <Ico icon={pick(icons, 0)} x={49} y={56} size={24} color={done ? "var(--g-on)" : "var(--g-ink)"} />
      <Line x={28} y={82} w={42} /><Line x={28} y={93} w={30} /><Line x={28} y={104} w={36} />
      <Wire d="M84 74H206" live={done} />
      {!done && sent > 0 && <Wire d={`M84 74H${82 + sent * 32}`} live />}
      {[114, 146, 178].map((x, index) => (
        <Node key={x} icon={Bell} x={x} y={74} r={12} state={done || index < sent ? "on" : "ghost"} />
      ))}
      <Node icon={done ? BadgeCheck : UserRound} x={214} y={74} r={17} state={done ? "good" : "ghost"} />
      {done && <><Wire d="M130 60C136 40 156 40 162 60" live /><Ico icon={Phone} x={146} y={34} size={13} color="var(--g-on)" /></>}
    </>
  );
}

/** Four time zones, one office open. */
function TimeZones({ icons, done }: SceneProps) {
  const zones = [[34, 135], [91, 30], [148, 270], [205, 200]];
  return (
    <>
      <path d="M10 104C70 60 170 60 230 104" stroke="var(--g-line)" strokeDasharray="3 5" />
      {zones.map(([x, turn], index) => {
        const open = done || index === 1;
        return (
          <g key={x}>
            <Node icon={pick(icons, index)} x={x} y={26} r={13} state={open ? "on" : "ghost"} />
            <Wire d={`M${x} 41V54`} live={open} />
            <circle cx={x} cy={80} r={24} fill={open ? "var(--g-on)" : "var(--g-fill)"} opacity={open ? 0.25 : 1} />
            <circle cx={x} cy={80} r={24} stroke={open ? "var(--g-on)" : "var(--g-line)"} strokeWidth={1.8} />
            <path d="M0 0V-14M0 0H10" transform={`translate(${x} 80) rotate(${turn})`} stroke={open ? "var(--g-on)" : "var(--g-ink)"} strokeWidth={2.2} strokeLinecap="round" />
            <Node icon={open ? PhoneCall : Moon} x={x} y={126} r={11} state={open ? (done ? "good" : "on") : "ghost"} />
          </g>
        );
      })}
    </>
  );
}

/** Seven days of a trial, with the user fading out. */
function DropOff({ icons, done }: SceneProps) {
  return (
    <>
      <Wire d="M22 62H218" live={done} />
      {Array.from({ length: 7 }, (_, day) => {
        const x = 24 + day * 32;
        const active = done || day < 2;
        return (
          <g key={day} opacity={done ? 1 : 1 - Math.max(0, day - 1) * 0.08}>
            <Node icon={pick(icons, 0)} x={x} y={62} r={active ? 14 : 14 - day} state={active ? "on" : "ghost"} />
            <rect x={x - 10} y={100} width={20} height={20} rx={5} fill={active ? "var(--g-on)" : "var(--g-fill)"} opacity={active ? 0.3 : 1} />
            <Ico icon={done && day % 2 === 0 ? Phone : active ? Check : X} x={x} y={110} size={11} color={active ? "var(--g-ink)" : "var(--g-faint)"} />
          </g>
        );
      })}
    </>
  );
}

/** Policies along the calendar, some lapsing without a reminder. */
function Lapse({ icons, done }: SceneProps) {
  return (
    <>
      <Wire d="M18 116H222" faint />
      {[36, 92, 148, 204].map((x, index) => {
        const kept = done || index < 1;
        return (
          <g key={x}>
            <Node icon={kept ? pick(icons, 0) : pick(icons, 1)} x={x} y={52} r={21} state={kept ? (done && index ? "good" : "on") : "ghost"} />
            <Wire d={`M${x} 76V104`} live={kept} />
            <Node icon={kept ? Bell : Calendar} x={x} y={116} r={11} state={kept ? "on" : "ghost"} />
          </g>
        );
      })}
    </>
  );
}

/** An application that cannot move until the last papers arrive. */
function MissingDocs({ icons, done }: SceneProps) {
  return (
    <>
      <Sheet x={16} y={10} w={132} h={130} r={12} />
      {[0, 1, 2, 3].map((row) => {
        const here = done || row === 0 || row === 2;
        const y = 32 + row * 29;
        return (
          <g key={row}>
            <Node icon={pick(icons, row)} x={38} y={y} r={11} state={here ? "off" : "ghost"} />
            <Line x={58} y={y} w={here ? 50 : 56} state={here ? "off" : "ghost"} />
            <Node icon={here ? Check : X} x={130} y={y} r={8} state={here ? (done ? "good" : "on") : "ghost"} />
          </g>
        );
      })}
      <Wire d="M150 75H186" live={done} />
      <Node icon={done ? BadgeCheck : Hourglass} x={205} y={75} r={21} state={done ? "good" : "ghost"} />
    </>
  );
}

/** Driving to every roof, though only one suits. */
function WastedTrips({ done }: SceneProps) {
  const roofs: [number, number][] = [[118, 30], [196, 44], [128, 116], [206, 112]];
  return (
    <>
      {roofs.map(([x, y], index) => (index === 1 || !done) && (
        <Wire key={x} d={`M40 78C70 78 ${x - 60} ${y} ${x - 20} ${y}`} live={done} />
      ))}
      {roofs.map(([x, y], index) => {
        const fit = index === 1;
        return (
          <g key={x} opacity={done && !fit ? 0.45 : 1}>
            <Node icon={Home} x={x} y={y} r={19} state={fit ? (done ? "good" : "on") : "ghost"} />
            <Node icon={fit ? SunMedium : X} x={x + 16} y={y - 14} r={8} state={fit ? "on" : "off"} />
          </g>
        );
      })}
      <Node icon={Truck} x={30} y={78} r={19} state={done ? "on" : "off"} />
    </>
  );
}

/** Plenty of clicks and views; the row that matters is blank. */
function VanityReport({ done }: SceneProps) {
  const rows: [LucideIcon, number, boolean][] = [[Eye, 142, true], [MousePointerClick, 108, true], [UserRoundCheck, 86, false], [PhoneCall, 62, false]];
  return (
    <>
      <Sheet x={14} y={8} w={212} h={134} r={12} />
      {rows.map(([icon, w, vanity], index) => {
        const y = 32 + index * 29;
        const lit = done && !vanity;
        return (
          <g key={index} opacity={done && vanity ? 0.5 : 1}>
            <Node icon={icon} x={36} y={y} r={11} state={lit ? "good" : vanity ? "off" : "ghost"} />
            <rect x={56} y={y - 7} width={w} height={14} rx={5} fill={lit ? "var(--g-on)" : vanity ? "var(--g-line)" : "none"} stroke={!vanity && !done ? "var(--g-faint)" : "none"} strokeDasharray={!vanity && !done ? "3 3" : undefined} />
          </g>
        );
      })}
    </>
  );
}

/** Questions stack up on the left; the reply side stays empty. */
function Unanswered({ icons, done }: SceneProps) {
  return (
    <>
      {[0, 1, 2].map((row) => {
        const y = 10 + row * 45;
        return (
          <g key={row}>
            <path d={`M26 ${y}H104a9 9 0 0 1 9 9V${y + 23}a9 9 0 0 1 -9 9H36L20 ${y + 40}V${y + 9}a9 9 0 0 1 6 -9Z`} fill="var(--g-surface)" stroke="var(--g-line)" strokeWidth={1.4} />
            <Ico icon={pick(icons, row)} x={38} y={y + 16} size={15} color="var(--g-on)" />
            <Line x={54} y={y + 16} w={46} />
            <rect x={132} y={y + 6} width={82} height={28} rx={9} fill={done ? "var(--g-on)" : "none"} opacity={done ? 0.9 : 1} stroke={done ? "none" : "var(--g-line)"} strokeDasharray={done ? undefined : "3 4"} />
            <Ico icon={done ? Reply : Clock} x={173} y={y + 20} size={14} color={done ? "var(--g-on-ink)" : "var(--g-faint)"} />
          </g>
        );
      })}
    </>
  );
}

/** A full cart, an exit, and a single email. */
function CartLeave({ icons, done }: SceneProps) {
  return (
    <>
      <Sheet x={14} y={34} w={78} h={82} r={12} />
      <Ico icon={pick(icons, 0)} x={53} y={64} size={30} color={done ? "var(--g-on)" : "var(--g-ink)"} />
      {[30, 48, 66].map((x) => <rect key={x} x={x} y={92} width={12} height={12} rx={3} fill="var(--g-on)" opacity={0.45} />)}
      <Wire d="M94 96C130 124 170 124 200 98" live={false} />
      <Wire d="M94 54C126 22 172 22 200 56" live={done} />
      <Node icon={Mail} x={148} y={116} r={12} state={done ? "ghost" : "off"} />
      {done && <><Node icon={PhoneCall} x={130} y={33} r={12} state="on" /><Node icon={MessageCircle} x={166} y={33} r={12} state="on" /></>}
      <Node icon={done ? CreditCard : UserRound} x={210} y={76} r={20} state={done ? "good" : "ghost"} />
    </>
  );
}

/** The parcel travels to the door and comes straight back. */
function DoorRefused({ icons, done }: SceneProps) {
  return (
    <>
      <Wire d="M52 88H92" live={done} />
      <Wire d="M124 88H184" live={done} />
      {!done && <Wire d="M196 64C176 18 72 18 38 64" />}
      <Node icon={pick(icons, 0)} x={34} y={88} r={19} state={done ? "on" : "off"} />
      {done && <Node icon={PhoneCall} x={34} y={42} r={12} state="on" />}
      {done && <Node icon={Check} x={56} y={30} r={7} state="good" />}
      <Node icon={Truck} x={108} y={88} r={16} state={done ? "on" : "off"} />
      <Sheet x={184} y={50} w={42} h={74} r={6} />
      <circle cx={217} cy={90} r={2.4} fill="var(--g-ink)" />
      <Node icon={done ? Check : X} x={204} y={74} r={11} state={done ? "good" : "off"} />
      {!done && <Node icon={RotateCcw} x={116} y={28} r={11} state="ghost" />}
      <Wire d="M14 126H228" faint />
    </>
  );
}

/** Calls the firm would never take, all landing on the same desk. */
function OutOfScope({ icons, done }: SceneProps) {
  const calls: [number, number, boolean][] = [[22, 26, false], [20, 74, true], [24, 122, false], [64, 48, false], [62, 100, true]];
  return (
    <>
      {calls.map(([x, y, fits]) => (!done || fits) && <Wire key={`${x}-${y}`} d={`M${x + 12} ${y}C120 ${y} 120 75 152 75`} live={done} faint={!done} />)}
      {done && <path d="M112 18V132" stroke="var(--g-on)" strokeWidth={3} strokeLinecap="round" opacity={0.7} />}
      {calls.map(([x, y, fits]) => (
        <g key={`${x}-${y}-call`} opacity={done && !fits ? 0.45 : 1}>
          <Node icon={fits ? UserRound : X} x={x} y={y} r={12} state={fits ? "on" : done ? "ghost" : "off"} />
        </g>
      ))}
      <circle cx={186} cy={75} r={44} stroke={done ? "var(--g-on)" : "var(--g-line)"} strokeDasharray={done ? undefined : "3 5"} strokeWidth={1.6} />
      <Node icon={pick(icons, 0)} x={186} y={75} r={26} state={done ? "good" : "off"} />
      {!done && <Node icon={Clock} x={214} y={44} r={11} />}
    </>
  );
}

/** A quote form with the parts that matter left blank. */
function MissingFields({ icons, done }: SceneProps) {
  return (
    <>
      <Sheet x={14} y={8} w={142} h={134} r={12} />
      {[0, 1, 2, 3].map((row) => {
        const y = 30 + row * 30;
        const known = done || row === 0;
        return (
          <g key={row}>
            <Ico icon={pick(icons, row)} x={32} y={y} size={15} color={known ? "var(--g-on)" : "var(--g-faint)"} />
            <rect x={48} y={y - 9} width={94} height={18} rx={5} fill={known ? "var(--g-fill)" : "none"} stroke={known ? "none" : "var(--g-faint)"} strokeDasharray={known ? undefined : "3 3"} />
            {known && <Line x={56} y={y} w={52 - row * 6} state="on" />}
            {!done && !known && <Wire d={`M158 ${y}C178 ${y} 180 75 192 75`} faint />}
          </g>
        );
      })}
      {done && <Wire d="M158 75H186" live />}
      <Node icon={done ? Check : Phone} x={206} y={75} r={20} state={done ? "good" : "off"} />
    </>
  );
}

/** Everyone calling the same desk with the same question. */
function Swarm({ icons }: SceneProps) {
  return (
    <>
      {Array.from({ length: 8 }, (_, index) => {
        const angle = (index / 8) * Math.PI * 2 + 0.4;
        const x = Math.round(120 + Math.cos(angle) * 92);
        const y = Math.round(75 + Math.sin(angle) * 54);
        return (
          <g key={index}>
            <Wire d={`M${x} ${y}L120 75`} faint />
            <Node icon={index % 2 ? MapPin : Phone} x={x} y={y} r={13} state={index % 3 ? "off" : "ghost"} />
          </g>
        );
      })}
      <circle cx={120} cy={75} r={30} fill="var(--g-fill)" />
      <Node icon={pick(icons, 0)} x={120} y={75} r={22} state="on" />
    </>
  );
}

function Table({ x, y, seated, empty }: { x: number; y: number; seated: boolean; empty: boolean }) {
  return (
    <g>
      {[[0, -19], [19, 0], [0, 19], [-19, 0]].map(([dx, dy]) => (
        <circle key={`${dx}${dy}`} cx={x + dx} cy={y + dy} r={4.6} fill={empty ? "none" : seated ? "var(--g-on)" : "var(--g-line)"} stroke={empty ? "var(--g-faint)" : "none"} strokeDasharray="2 2" />
      ))}
      <circle cx={x} cy={y} r={12.5} fill={empty ? "none" : "var(--g-surface)"} stroke={empty ? "var(--g-faint)" : "var(--g-line)"} strokeWidth={1.4} strokeDasharray={empty ? "3 3" : undefined} />
    </g>
  );
}

const tables: [number, number][] = [[46, 40], [106, 40], [46, 108], [106, 108], [166, 40], [166, 108]];

/** Staff pulled off the floor by a ringing phone. */
function FloorPull({ icons, done }: SceneProps) {
  return (
    <>
      <rect x={12} y={8} width={184} height={134} rx={14} fill="var(--g-fill)" opacity={0.6} />
      {tables.slice(0, 4).map(([x, y]) => <Table key={`${x}${y}`} x={x} y={y} seated empty={false} />)}
      <Wire d={done ? "M156 38H206" : "M76 74C110 66 160 80 206 38"} live={done} />
      <Node icon={pick(icons, 0)} x={76} y={74} r={15} state={done ? "good" : "ghost"} />
      {done && <Node icon={AudioLines} x={156} y={38} r={15} state="on" />}
      {!done && <Node icon={pick(icons, 0)} x={166} y={62} r={13} state="off" />}
      <Node icon={PhoneCall} x={214} y={36} r={16} state={done ? "on" : "off"} />
    </>
  );
}

/** A busy night with tables sitting empty. */
function TableMap({ done }: SceneProps) {
  return (
    <>
      <rect x={12} y={8} width={216} height={134} rx={14} fill="var(--g-fill)" opacity={0.6} />
      {tables.map(([x, y], index) => {
        const gap = index === 1 || index === 5;
        return (
          <g key={`${x}${y}`}>
            <Table x={x} y={y} seated empty={gap && !done} />
            {gap && <Ico icon={done ? Check : X} x={x} y={y} size={13} color={done ? "var(--g-good)" : "var(--g-faint)"} weight={2.4} />}
          </g>
        );
      })}
      <Node icon={done ? Bell : Moon} x={210} y={74} r={12} state={done ? "on" : "off"} />
    </>
  );
}

/** Late nights and weekends light up while the office is closed. */
function WeekBand({ icons, done }: SceneProps) {
  const late: [number, number][] = [[1, 1], [3, 1], [5, 0], [5, 1], [6, 0]];
  return (
    <>
      {Array.from({ length: 7 }, (_, day) => {
        const x = 14 + day * 30.5;
        const weekend = day > 4;
        return (
          <g key={day}>
            <rect x={x} y={14} width={26} height={58} rx={7} fill={weekend && !done ? "var(--g-fill)" : "var(--g-on)"} opacity={weekend && !done ? 1 : 0.28} />
            <rect x={x} y={78} width={26} height={58} rx={7} fill={done ? "var(--g-on)" : "var(--g-fill)"} opacity={done ? 0.28 : 1} />
            {!late.some(([d]) => d === day) && <Ico icon={Moon} x={x + 13} y={107} size={12} color="var(--g-faint)" />}
          </g>
        );
      })}
      {late.map(([day, night], index) => (
        <Node key={`${day}${night}`} icon={done && index % 2 ? PhoneCall : pick(icons, index)} x={27 + day * 30.5} y={night ? 107 : 43} r={12} state={done ? (index % 2 ? "good" : "on") : "off"} />
      ))}
    </>
  );
}

/** Carefully planned routes for people who only wanted a price. */
function RouteDrafts({ icons, done }: SceneProps) {
  return (
    <>
      {[0, 1, 2].map((sheet) => {
        const x = 12 + sheet * 76;
        const real = sheet === 2;
        return (
          <g key={sheet} opacity={done && !real ? 0.45 : 1}>
            <Sheet x={x} y={16} w={64} h={92} r={9} />
            <path d={`M${x + 14} ${92}C${x + 54} 86 ${x + 6} 56 ${x + 48} 36`} stroke={real ? "var(--g-on)" : "var(--g-line)"} strokeWidth={2} strokeDasharray={real ? undefined : "3 5"} />
            <Ico icon={MapPin} x={x + 14} y={86} size={12} color={real ? "var(--g-on)" : "var(--g-faint)"} />
            <Ico icon={pick(icons, 0)} x={x + 48} y={34} size={14} color={real ? "var(--g-on)" : "var(--g-faint)"} />
            <Node icon={real ? (done ? UserRoundCheck : UserRound) : Tag} x={x + 32} y={124} r={14} state={real ? (done ? "good" : "on") : done ? "ghost" : "off"} />
          </g>
        );
      })}
    </>
  );
}

/** The fare steps up while the quote sits unanswered. */
function FareShift({ icons, done }: SceneProps) {
  return (
    <>
      <path d="M96 112H138V84H176V54H226" stroke={done ? "var(--g-line)" : "var(--g-ink)"} strokeWidth={2.2} strokeDasharray={done ? "3 5" : undefined} />
      <Wire d="M14 132H226" faint />
      <Sheet x={16} y={52} w={58} h={72} r={9} />
      <Ico icon={pick(icons, 0)} x={45} y={76} size={22} color="var(--g-on)" />
      <Line x={27} y={98} w={36} /><Line x={27} y={108} w={24} />
      <Node icon={Tag} x={204} y={34} r={14} state={done ? "ghost" : "off"} />
      <Wire d="M76 74C96 40 116 30 134 30" live={done} />
      <Node icon={done ? PhoneCall : Bell} x={102} y={44} r={12} state={done ? "on" : "ghost"} />
      <Node icon={done ? BadgeCheck : UserRound} x={146} y={30} r={16} state={done ? "good" : "ghost"} />
    </>
  );
}

const scenes: Record<ChallengeKind, (props: SceneProps) => ReactNode> = {
  hours: HoursBand,
  dialling: DialGrid,
  attempts: Attempts,
  rushDay: rush("day"),
  rushEvening: rush("evening"),
  rushSeason: rush("season"),
  callStack: CallStack,
  scheduleGaps: ScheduleGaps,
  meeting: MeetingBlock,
  docTrail: DocTrail,
  timeZones: TimeZones,
  dropOff: DropOff,
  lapse: Lapse,
  missingDocs: MissingDocs,
  wastedTrips: WastedTrips,
  vanityReport: VanityReport,
  unanswered: Unanswered,
  cartLeave: CartLeave,
  doorRefused: DoorRefused,
  outOfScope: OutOfScope,
  missingFields: MissingFields,
  swarm: Swarm,
  floorPull: FloorPull,
  tableMap: TableMap,
  week: WeekBand,
  routeDrafts: RouteDrafts,
  fareShift: FareShift,
};

type ChallengeGraphicProps = { challenge: Challenge; resolved?: boolean; tone?: "light" | "dark" };

/** One industry problem, drawn as it is today or once the enquiry is handled. */
function ChallengeGraphic({ challenge, resolved = false, tone = "light" }: ChallengeGraphicProps) {
  const Scene = scenes[challenge.kind];
  return (
    <Canvas tone={tone}>
      <Scene icons={challenge.icons ?? [Headphones]} done={resolved} sent={challenge.sent ?? 1} />
    </Canvas>
  );
}

export default ChallengeGraphic;
