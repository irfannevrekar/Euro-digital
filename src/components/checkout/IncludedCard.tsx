import { Calendar, Globe, Mail, MessageCircle, Phone, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { integrationTools, standardBuildItems } from "../../data/industries";
import { MiniLabel, TickList } from "./CheckoutParts";

const toolIcons: Record<string, LucideIcon> = {
  "Your CRM": Users, Calendar, WhatsApp: MessageCircle, Email: Mail, Telephony: Phone, Website: Globe,
};

function IncludedCard() {
  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-6 max-md:p-5 shadow-[0_1px_3px_rgba(0,0,0,0.06)]">
      <MiniLabel>Included in every build</MiniLabel>
      <TickList items={standardBuildItems} small />
      <MiniLabel>Works with your tools</MiniLabel>
      <ul className="flex flex-wrap gap-2">
        {integrationTools.map((tool) => {
          const Icon = toolIcons[tool];
          return (
            <li key={tool} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1.5 text-[0.8125rem] text-slate-700">
              {Icon && <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />}
              {tool}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default IncludedCard;
