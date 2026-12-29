import { useEffect } from "react";
import { moveIntoHeader, openVoiceWidget, useVoiceWidget } from "./voiceWidget";

/** Sound waves in the two colours of the logo. They only move during a call. */
const waves = [
  "h-1.5 bg-(--primary-blue)",
  "h-[0.8125rem] bg-(--primary-blue)",
  "h-[0.5625rem] bg-(--primary-green)",
  "h-[0.3125rem] bg-(--primary-green)",
];

/** The voice assistant's button in the header of phones, next to the menu. Tapping it makes the pill grow into the assistant's window. */
function VoicePill() {
  const { ready, isNew, open, calling, name } = useVoiceWidget();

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
      className="voice-pill touch-feedback relative mr-1 ml-auto flex h-8 shrink-0 items-center gap-1.5 rounded-full pr-[0.6875rem] pl-2.5 before:absolute before:-inset-x-1 before:-inset-y-2 md:hidden"
    >
      <span aria-hidden="true" className="flex h-3.5 items-center gap-0.5">
        {waves.map((look, index) => (
          <span key={look} className={`voice-wave w-0.5 rounded-full ${look}`} style={{ animationDelay: `${index * -230}ms` }} />
        ))}
      </span>
      <span className="voice-pill-name text-[0.8125rem] leading-4 font-semibold whitespace-nowrap text-(--primary-navy)">{name}</span>
    </button>
  );
}

export default VoicePill;
