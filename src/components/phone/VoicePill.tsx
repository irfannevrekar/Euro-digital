import { useEffect } from "react";
import { moveIntoHeader, openVoiceWidget, useVoiceWidget } from "./voiceWidget";

/** Sound waves. They only move during a call. */
const waves = ["h-1.5", "h-3.5", "h-2.5", "h-1.5"];

/** The voice assistant's button in the header of phones. Tapping it makes the pill grow into the assistant's window. */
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
      className="voice-pill touch-feedback relative flex h-10 shrink-0 items-center gap-2 rounded-full bg-[#070d1f] pl-1 pr-3.5 text-white before:absolute before:inset-x-0 before:-inset-y-1 max-[359px]:px-3 md:hidden"
    >
      {logo && <img src={logo} alt="" className="h-8 w-8 rounded-full bg-white object-cover max-[359px]:hidden" />}
      <span className="text-sm font-semibold whitespace-nowrap">{name}</span>
      <span aria-hidden="true" className="flex h-4 items-center gap-0.5 max-[374px]:hidden">
        {waves.map((height, index) => (
          <span key={index} className={`voice-wave w-0.5 rounded-full bg-cyan-300 ${height}`} style={{ animationDelay: `${index * -230}ms` }} />
        ))}
      </span>
    </button>
  );
}

export default VoicePill;
