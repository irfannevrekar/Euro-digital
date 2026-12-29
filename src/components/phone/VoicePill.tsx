import { useEffect, useRef } from "react";
import { moveIntoHeader, openVoiceWidget, useVoiceWidget } from "./voiceWidget";

/** Sound waves. They ripple now and then, and move all the time during a call. */
const waves = ["h-1.5", "h-[0.8125rem]", "h-[0.5625rem]", "h-[0.3125rem]"];

/**
 * The voice assistant's button in the header of phones, next to the menu. The whole pill is alive: the blue and green of
 * the logo flow through it and rings spread from it. Tapping it makes the pill grow into the assistant's window.
 */
function VoicePill() {
  const { ready, isNew, open, calling, name, logo } = useVoiceWidget();
  const pill = useRef<HTMLButtonElement>(null);

  useEffect(() => (ready ? moveIntoHeader() : undefined), [ready]);

  // The pill holds still while the page scrolls, so the phone has all its power for the scrolling.
  useEffect(() => {
    if (!ready) return;
    let timer = 0;
    const onScroll = () => {
      pill.current?.setAttribute("data-still", "");
      window.clearTimeout(timer);
      timer = window.setTimeout(() => pill.current?.removeAttribute("data-still"), 160);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
    };
  }, [ready]);

  if (!ready) return null;

  return (
    <button
      ref={pill}
      type="button"
      onClick={(event) => openVoiceWidget(event.currentTarget)}
      aria-label={calling ? `Back to your call with ${name}` : `Talk to ${name}, our voice assistant`}
      aria-expanded={open}
      data-new={isNew || undefined}
      data-calling={calling || undefined}
      className="voice-pill touch-feedback relative isolate mr-1 ml-auto flex h-[1.875rem] shrink-0 items-center rounded-full pr-2.5 pl-[0.15625rem] text-white before:absolute before:-inset-x-1 before:-inset-y-2.5 md:hidden"
    >
      <span aria-hidden="true" className="voice-ring absolute inset-0 rounded-full bg-(--primary-blue)" />
      <span aria-hidden="true" className="voice-ring absolute inset-0 rounded-full bg-(--primary-green)" />
      <span aria-hidden="true" className="absolute inset-0 isolate overflow-hidden rounded-full bg-[#077ab3]">
        <span className="voice-flow absolute inset-y-0 left-0 w-[300%]" />
      </span>
      {logo && (
        <span className="voice-pill-picture relative size-[1.5625rem] shrink-0">
          {/* Shown a little larger, because the picture has a wide white edge. */}
          <img src={logo} alt="" className="size-full scale-125 bg-white object-cover [clip-path:circle(40%)]" />
        </span>
      )}
      <span className="voice-pill-name relative ml-1.5 text-[0.8125rem] leading-4 font-semibold whitespace-nowrap">{name}</span>
      <span aria-hidden="true" className="relative ml-1.5 flex h-3.5 items-center gap-0.5 max-[339px]:hidden">
        {waves.map((height, index) => (
          <span key={height} className={`voice-wave w-0.5 rounded-full bg-white ${height}`} style={{ animationDelay: `${index * 110}ms` }} />
        ))}
      </span>
    </button>
  );
}

export default VoicePill;
