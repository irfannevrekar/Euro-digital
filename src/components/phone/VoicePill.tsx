import { useEffect } from "react";
import { moveIntoHeader, openVoiceWidget, useVoiceWidget } from "./voiceWidget";

/** Sound waves. They ripple now and then, and move all the time during a call. */
const waves = ["h-1.5", "h-[0.8125rem]", "h-[0.5625rem]", "h-[0.3125rem]"];

/**
 * The voice assistant's button in the header of phones, next to the menu. As on laptops, the assistant's picture stands
 * out of the button and rings spread from it. Tapping it makes the pill grow into the assistant's window.
 */
function VoicePill() {
  const { ready, isNew, open, calling, name, logo } = useVoiceWidget();

  useEffect(() => (ready ? moveIntoHeader() : undefined), [ready]);

  if (!ready) return null;

  return (
    <button
      type="button"
      onClick={(event) => openVoiceWidget(event.currentTarget)}
      aria-label={calling ? `Back to your call with ${name}` : `Talk to ${name}, our voice assistant`}
      aria-expanded={open}
      data-new={isNew || undefined}
      data-calling={calling || undefined}
      className={`voice-pill touch-feedback relative isolate mr-1 ml-auto flex h-[1.875rem] shrink-0 items-center rounded-full pr-3 text-white [--picture:2.625rem] before:absolute before:-inset-x-2 before:-inset-y-2.5 max-[343px]:pr-2.5 max-[343px]:[--picture:2rem] md:hidden ${logo ? "" : "pl-1.5"}`}
    >
      {logo && (
        <span aria-hidden="true" className="absolute inset-y-0 -left-2 flex items-center">
          <span className="relative size-(--picture)">
            <span className="voice-ring absolute inset-0 rounded-full bg-(--primary-blue)" />
            <span className="voice-ring absolute inset-0 rounded-full bg-(--primary-green)" />
          </span>
        </span>
      )}
      <span aria-hidden="true" className="absolute inset-0 rounded-full bg-[#077ab3]" />
      {logo && (
        <span className="voice-pill-picture relative -ml-2 size-(--picture) shrink-0 rounded-full p-[0.1625rem]">
          {/* Shown a little larger, because the picture has a wide white edge. */}
          <img src={logo} alt="" className="size-full scale-125 bg-white object-cover [clip-path:circle(40%)]" />
        </span>
      )}
      <span className="voice-pill-name relative ml-1.5 text-[0.8125rem] leading-4 font-semibold whitespace-nowrap">{name}</span>
      <span aria-hidden="true" className="relative ml-1.5 flex h-3.5 items-center gap-0.5 max-[359px]:hidden">
        {waves.map((height, index) => (
          <span key={height} className={`voice-wave w-0.5 rounded-full bg-white ${height}`} style={{ animationDelay: `${index * 110}ms` }} />
        ))}
      </span>
    </button>
  );
}

export default VoicePill;
