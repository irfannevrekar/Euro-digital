import {
  AudioLines, BadgeCheck, Bell, BellOff, CalendarCheck, CalendarClock, CalendarDays, CalendarX2, ChartColumn, CircleHelp, Clock, Eye,
  Home, Hourglass, Mail, MessageCircle, Moon, MousePointerClick, Phone, PhoneCall, PhoneMissed, PhoneOff, Reply, Sun, Tag, Timer, Truck,
  UserRound, UserRoundCheck, UserRoundX, UtensilsCrossed,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { Challenge, ChallengeKind } from "../../../data/industryVisuals";
import ChallengeGraphic from "../graphics/ChallengeGraphic";
import { Canvas, Ico, Node } from "../graphics/parts";

type SceneProps = { icons: LucideIcon[]; done: boolean; sent: number };

/** Drawn for a column about 150px wide, so one unit here is about one pixel on a phone. */
const R = 16;
/** Something that isn't happening, or is no longer needed. */
const FADED = 0.4;

const pick = (icons: LucideIcon[], index: number) => icons[index % icons.length] ?? UserRound;

function Link({ d, live }: { d: string; live: boolean }) {
  return <path d={d} stroke={live ? "var(--g-on)" : "var(--g-line)"} strokeWidth={2.5} strokeLinecap="round" />;
}

/** Night, day, night: today only the daytime enquiry gets a call. */
function Hours({ done }: SceneProps) {
  return [Moon, Sun, Moon].map((time, index) => {
    const x = 25 + index * 50;
    const answered = done || index === 1;
    return (
      <g key={x}>
        <Link d={`M${x} 40V64`} live={answered} />
        <Node icon={time} x={x} y={20} r={R} state={answered ? "on" : "off"} />
        <Node icon={answered ? PhoneCall : PhoneMissed} x={x} y={84} r={R} state={answered ? (done ? "good" : "on") : "off"} />
      </g>
    );
  });
}

/** One phone and three people: today it rings them all, afterwards only the one worth the call. */
function Dialling({ icons, done }: SceneProps) {
  return (
    <>
      {[17, 52, 87].map((y, index) => {
        const chosen = done && index === 1;
        return (
          <g key={y} opacity={done && !chosen ? 0.4 : 1}>
            {(!done || chosen) && <Link d={index === 1 ? "M52 52H100" : `M50 ${index ? 60 : 44}C70 ${index ? 76 : 28} 78 ${y} 101 ${y}`} live={chosen} />}
            <Node icon={chosen ? UserRoundCheck : (icons[0] ?? UserRound)} x={122} y={y} r={15} state={chosen ? "good" : "off"} />
          </g>
        );
      })}
      <Node icon={Phone} x={28} y={52} r={20} state={done ? "on" : "off"} />
    </>
  );
}

/** Two tries, then nothing; afterwards every step is taken, up to the last one. */
function Attempts({ icons, done }: SceneProps) {
  const steps = [Phone, Phone, MessageCircle, done ? UserRoundCheck : (icons[0] ?? UserRound)];
  return steps.map((icon, index) => {
    const x = 18 + index * 38;
    const y = 84 - index * 21;
    const taken = done || index < 2;
    return (
      <g key={x} opacity={taken ? 1 : 0.7}>
        {index > 0 && <Link d={`M${x - 24} ${y + 13}L${x - 14} ${y + 8}`} live={taken} />}
        <Node icon={icon} x={x} y={y} r={15} state={taken ? (done && index === 3 ? "good" : "on") : "off"} />
      </g>
    );
  });
}

/** Several calls at once for one desk: today a single one gets through. */
function Rush({ icons, done }: SceneProps) {
  return (
    <>
      {[21, 57, 93, 129].map((x, index) => {
        const answered = done || index === 1;
        return (
          <g key={x}>
            {answered && <Link d={`M${x} 37C${x} 52 ${75 + (x - 75) * 0.45} 50 ${75 + (x - 75) * 0.3} 61`} live />}
            <Node icon={answered ? PhoneCall : PhoneMissed} x={x} y={19} r={15} state={answered ? (done ? "good" : "on") : "off"} />
          </g>
        );
      })}
      <Node icon={pick(icons, 0)} x={75} y={81} r={20} state={done ? "on" : "off"} />
    </>
  );
}

/** The enquiry comes in and is called at once. */
function CalledAtOnce({ enquiry }: { enquiry: LucideIcon }) {
  return (
    <>
      <Link d="M44 52H54M96 52H106" live />
      <Node icon={enquiry} x={23} y={52} r={19} state="on" />
      <Node icon={Timer} x={75} y={52} r={19} state="on" />
      <Node icon={PhoneCall} x={127} y={52} r={19} state="good" />
    </>
  );
}

/** An enquiry waits for days before anyone calls. */
function DaysLater({ icons, done }: SceneProps) {
  if (done) return <CalledAtOnce enquiry={pick(icons, 0)} />;
  return [pick(icons, 0), CalendarDays, CalendarDays, Phone].map((icon, index) => {
    const x = 18 + index * 38;
    return (
      <g key={x} opacity={index === 3 ? 0.7 : 1}>
        {index > 0 && <Link d={`M${x - 21} 52H${x - 17}`} live={false} />}
        <Node icon={icon} x={x} y={52} r={15} state={index === 0 ? "on" : "off"} />
      </g>
    );
  });
}

/** The enquiry has to wait until the meeting is over. */
function Meeting({ icons, done }: SceneProps) {
  if (done) return <CalledAtOnce enquiry={MessageCircle} />;
  return (
    <>
      <Link d="M28 62C32 44 40 34 50 30M100 30C110 34 118 44 122 62" live={false} />
      <Node icon={pick(icons, 0)} x={75} y={24} r={21} state="off" />
      <Node icon={MessageCircle} x={24} y={82} r={18} state="on" />
      <g opacity={0.7}><Node icon={Phone} x={126} y={82} r={18} state="off" /></g>
    </>
  );
}

/** A quote or proposal: a sheet of paper with its own icon. */
function Paper({ icon, x, y }: { icon: LucideIcon; x: number; y: number }) {
  return (
    <>
      <rect x={x - 17} y={y - 21} width={34} height={42} rx={7} fill="var(--g-on)" />
      <Ico icon={icon} x={x} y={y - 7} size={18} color="var(--g-on-ink)" />
      <path d={`M${x - 9} ${y + 7}H${x + 9}M${x - 9} ${y + 13}H${x + 3}`} stroke="var(--g-on-ink)" strokeWidth={2} strokeLinecap="round" />
    </>
  );
}

/** A quote and its reminders, on the way to a decision. `sent` is how many reminders go out today. */
function DocTrail({ icons, done, sent }: SceneProps) {
  const reached = (step: number) => done || step <= sent;
  return (
    <>
      <Link d="M24 55C27 49 32 44 39 41" live={reached(1)} />
      <Link d="M72 32H78" live={reached(2)} />
      <Link d="M110 43C116 47 121 53 124 61" live={done} />
      <Paper icon={pick(icons, 0)} x={22} y={80} />
      {[55, 95].map((x, index) => (
        <g key={x} opacity={reached(index + 1) ? 1 : 0.7}><Node icon={reached(index + 1) ? Bell : BellOff} x={x} y={32} r={15} state={reached(index + 1) ? "on" : "off"} /></g>
      ))}
      <g opacity={done ? 1 : 0.7}><Node icon={done ? UserRoundCheck : UserRound} x={128} y={80} r={18} state={done ? "good" : "off"} /></g>
    </>
  );
}

/** Three things side by side, each with what comes of it underneath. */
function Columns({ top, bottom }: { top: { icon: LucideIcon; on: boolean }[]; bottom: { icon: LucideIcon; state: "on" | "good" | "off" }[] }) {
  return top.map(({ icon, on }, index) => {
    const x = 25 + index * 50;
    const result = bottom[index];
    return (
      <g key={x}>
        <Link d={`M${x} 40V64`} live={result.state !== "off"} />
        <Node icon={icon} x={x} y={20} r={R} state={on ? "on" : "off"} />
        <Node icon={result.icon} x={x} y={84} r={R} state={result.state} />
      </g>
    );
  });
}

/** Enquiries from everywhere, or on any day: today they wait for the next working day. */
function nextDay(waiting: [LucideIcon, LucideIcon]) {
  return function NextDay({ icons, done }: SceneProps) {
    const answered = [false, true, false].map((today) => today || done);
    const results = [waiting[0], PhoneCall, waiting[1]];
    return (
      <Columns
        top={answered.map((on, index) => ({ icon: pick(icons, index), on }))}
        bottom={answered.map((yes, index) => ({ icon: yes ? PhoneCall : results[index], state: yes ? (done ? "good" : "on") : "off" }))}
      />
    );
  };
}

/** A reminder keeps the policy; without one it runs out. */
function Lapse({ icons, done }: SceneProps) {
  const reminded = [true, done, done];
  return (
    <Columns
      top={reminded.map((yes) => ({ icon: yes ? Bell : BellOff, on: yes }))}
      bottom={reminded.map((yes) => ({ icon: pick(icons, yes ? 0 : 1), state: yes ? (done ? "good" : "on") : "off" }))}
    />
  );
}

type FanProps = { hub: LucideIcon; hubOn: boolean; ends: LucideIcon[]; done: boolean; only?: number; mirrored?: boolean };

/** One at the hub, three at the ends. With `only`, just that one is left afterwards. */
function Fan({ hub, hubOn, ends, done, only, mirrored = false }: FanProps) {
  const flip = (x: number) => (mirrored ? 150 - x : x);
  return (
    <>
      {[17, 52, 87].map((y, index) => {
        const kept = only === undefined || only === index;
        const good = done && kept;
        return (
          <g key={y} opacity={done && !kept ? FADED : 1}>
            {(!done || kept) && <Link d={index === 1 ? `M${flip(52)} 52H${flip(100)}` : `M${flip(50)} ${index ? 60 : 44}C${flip(70)} ${index ? 76 : 28} ${flip(78)} ${y} ${flip(101)} ${y}`} live={good} />}
            <Node icon={ends[index]} x={flip(122)} y={y} r={15} state={good ? "good" : "off"} />
          </g>
        );
      })}
      <Node icon={hub} x={flip(28)} y={52} r={20} state={hubOn ? "on" : "off"} />
    </>
  );
}

/** Reminder calls, made one by one by the front desk or all by themselves. */
function CallStack({ icons, done }: SceneProps) {
  const end = done ? CalendarCheck : Phone;
  return <Fan hub={done ? AudioLines : pick(icons, 0)} hubOn={done} ends={[end, end, end]} done={done} />;
}

/** A drive to every home, though only one suits. */
function WastedTrips({ done }: SceneProps) {
  return <Fan hub={Truck} hubOn={done} ends={[Home, done ? CalendarCheck : Home, Home]} done={done} only={1} />;
}

/** Time spent on people who only want a price. */
function RouteDrafts({ icons, done }: SceneProps) {
  return <Fan hub={pick(icons, 0)} hubOn={done} ends={[Tag, done ? UserRoundCheck : UserRound, Tag]} done={done} only={1} />;
}

/** Calls that don't fit reach the lawyer as well. */
function OutOfScope({ icons, done }: SceneProps) {
  return <Fan mirrored hub={pick(icons, 0)} hubOn={done} ends={[UserRoundX, done ? UserRoundCheck : UserRound, UserRoundX]} done={done} only={1} />;
}

/** The trial user slips away; afterwards someone stays in touch up to the decision. */
function DropOff({ icons, done }: SceneProps) {
  const user = pick(icons, 0);
  const steps = done ? [user, Phone, MessageCircle, UserRoundCheck] : [user, user, user, user];
  return steps.map((icon, index) => {
    const x = 18 + index * 38;
    const y = done ? 84 - index * 21 : 20 + index * 21;
    const slope = done ? [13, 8] : [-13, -8];
    return (
      <g key={x} opacity={done ? 1 : 1 - index * 0.25}>
        {index > 0 && <Link d={`M${x - 24} ${y + slope[0]}L${x - 14} ${y + slope[1]}`} live={done} />}
        <Node icon={icon} x={x} y={y} r={15} state={done ? (index === 3 ? "good" : "on") : index === 0 ? "on" : "off"} />
      </g>
    );
  });
}

const square: [number, number][] = [[20, 28], [58, 28], [20, 76], [58, 76]];

/** An application that can't move on until every paper is there. */
function MissingDocs({ icons, done }: SceneProps) {
  return (
    <>
      {square.map(([x, y], index) => {
        const here = done || index === 0 || index === 3;
        return <g key={`${x}-${y}`} opacity={here ? 1 : FADED}><Node icon={pick(icons, index)} x={x} y={y} r={R} state={here ? "on" : "off"} /></g>;
      })}
      <Link d="M79 52H100" live={done} />
      <Node icon={done ? BadgeCheck : Hourglass} x={125} y={52} r={21} state={done ? "good" : "off"} />
    </>
  );
}

/** A quote request with most of its details still unknown, so someone has to call and ask. */
function MissingFields({ icons, done }: SceneProps) {
  return (
    <>
      {square.map(([x, y], index) => {
        const known = done || index === 0;
        return <Node key={`${x}-${y}`} icon={known ? pick(icons, index) : CircleHelp} x={x} y={y} r={R} state={known ? "on" : "off"} />;
      })}
      <Link d="M79 52H100" live={done} />
      <Node icon={done ? Truck : Phone} x={125} y={52} r={21} state={done ? "good" : "off"} />
    </>
  );
}

/** Six bookings for the day: today two gaps show up too late, afterwards everyone has said yes, or changed it in time. */
function bookings(booked: LucideIcon, changes: Record<number, LucideIcon>) {
  return function Bookings({ done }: SceneProps) {
    return [0, 1, 2, 3, 4, 5].map((slot) => {
      const missed = !done && (slot === 1 || slot === 5);
      const changed = done && slot in changes;
      const icon = missed ? UserRoundX : !done ? booked : changed ? changes[slot] : UserRoundCheck;
      return <Node key={slot} icon={icon} x={25 + (slot % 3) * 50} y={slot > 2 ? 80 : 24} r={18} state={missed ? "off" : done && !changed ? "good" : "on"} />;
    });
  };
}

/** What the report is about: looks and clicks, or people and calls. */
function VanityReport({ done }: SceneProps) {
  const [first, second] = done ? [UserRoundCheck, PhoneCall] : [Eye, MousePointerClick];
  return (
    <>
      <Link d="M49 42C66 34 78 25 92 24M49 62C66 70 78 79 92 80" live={done} />
      <Node icon={ChartColumn} x={28} y={52} r={21} state={done ? "on" : "off"} />
      <Node icon={first} x={116} y={24} r={19} state={done ? "good" : "off"} />
      <Node icon={second} x={116} y={80} r={19} state={done ? "good" : "off"} />
    </>
  );
}

/** Three messages, each still waiting or already answered. */
function Unanswered({ icons, done }: SceneProps) {
  return [17, 52, 87].map((y, index) => (
    <g key={y}>
      <Link d={`M52 ${y}H98`} live={done} />
      <Node icon={pick(icons, index)} x={32} y={y} r={15} state={done ? "on" : "off"} />
      <Node icon={done ? Reply : Clock} x={118} y={y} r={15} state={done ? "good" : "off"} />
    </g>
  ));
}

/** A cart left behind: one email today, a call and messages afterwards. */
function CartLeave({ icons, done }: SceneProps) {
  return (
    <>
      <Link d="M45 52H56" live />
      <Link d="M94 52H105" live={done} />
      {done && <Link d="M41 38C46 26 50 19 56 17M41 66C46 78 50 85 56 87M94 17C102 20 110 28 115 36M94 87C102 84 110 76 115 68" live />}
      {done && <Node icon={PhoneCall} x={75} y={17} r={15} state="on" />}
      <Node icon={Mail} x={75} y={52} r={15} state="on" />
      {done && <Node icon={MessageCircle} x={75} y={87} r={15} state="on" />}
      <Node icon={pick(icons, 0)} x={24} y={52} r={18} state={done ? "on" : "off"} />
      <g opacity={done ? 1 : 0.7}><Node icon={done ? UserRoundCheck : UserRound} x={126} y={52} r={18} state={done ? "good" : "off"} /></g>
    </>
  );
}

/** The parcel leaves without a call; afterwards the call comes first. */
function DoorRefused({ icons, done }: SceneProps) {
  return (
    <>
      <Link d="M32 60C37 47 44 38 53 33M97 33C106 38 113 47 118 60" live={done} />
      <Node icon={done ? PhoneCall : PhoneOff} x={75} y={24} r={19} state={done ? "good" : "off"} />
      <Node icon={pick(icons, 0)} x={25} y={80} r={18} state={done ? "on" : "off"} />
      <Node icon={Truck} x={125} y={80} r={18} state={done ? "on" : "off"} />
    </>
  );
}

/** Staff at the phone and nobody at the table; afterwards the agent takes the call and staff stay. */
function FloorPull({ icons, done }: SceneProps) {
  return (
    <>
      <Link d="M50 23H100M50 81H100" live={done} />
      <Node icon={Phone} x={30} y={23} r={18} state={done ? "on" : "off"} />
      <Node icon={done ? AudioLines : UserRound} x={120} y={23} r={18} state={done ? "good" : "on"} />
      <Node icon={pick(icons, 0)} x={30} y={81} r={18} state={done ? "on" : "off"} />
      <Node icon={done ? UserRound : UserRoundX} x={120} y={81} r={18} state={done ? "on" : "off"} />
    </>
  );
}

const scenes: Partial<Record<ChallengeKind, (props: SceneProps) => ReactNode>> = {
  hours: Hours,
  dialling: Dialling,
  attempts: Attempts,
  rushDay: Rush,
  rushEvening: Rush,
  rushSeason: DaysLater,
  callStack: CallStack,
  scheduleGaps: bookings(UserRound, { 1: CalendarClock, 5: CalendarClock }),
  meeting: Meeting,
  docTrail: DocTrail,
  timeZones: nextDay([Moon, Moon]),
  week: nextDay([Moon, CalendarX2]),
  dropOff: DropOff,
  lapse: Lapse,
  missingDocs: MissingDocs,
  missingFields: MissingFields,
  wastedTrips: WastedTrips,
  routeDrafts: RouteDrafts,
  outOfScope: OutOfScope,
  vanityReport: VanityReport,
  unanswered: Unanswered,
  cartLeave: CartLeave,
  doorRefused: DoorRefused,
  floorPull: FloorPull,
  tableMap: bookings(UtensilsCrossed, { 5: CalendarX2 }),
  fareShift: DocTrail,
};

/** The before-and-after picture for phones. A kind without a phone drawing yet falls back to the laptop one. */
function PhoneChallenge({ challenge, resolved = false }: { challenge: Challenge; resolved?: boolean }) {
  const Scene = scenes[challenge.kind];
  const tone = resolved ? "dark" : "light";
  if (!Scene) return <ChallengeGraphic challenge={challenge} resolved={resolved} tone={tone} />;
  return (
    <Canvas viewBox="0 0 150 104" tone={tone}>
      <Scene icons={challenge.icons ?? []} done={resolved} sent={challenge.sent ?? 1} />
    </Canvas>
  );
}

export default PhoneChallenge;
