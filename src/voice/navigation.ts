/**
 * What the voice assistant can do to the page: open a page, scroll to a section, put a glow
 * around it, and read back what is on screen so it can talk about it. Browser only.
 */
import { z } from "zod";
import { openBookingModal } from "../constants/booking";
import { findPage, findSection, listedPages, pageForPath, pageInRegion, pageMarker, places, type SitePage } from "./config/site-map";

/** Height of the fixed site header plus breathing room, so a section is not hidden under it. */
const HEADER_OFFSET = 104;
const HIGHLIGHT_MS = 3200;
/** A section whose top is this close to where a scroll would put it is taken to be on screen already. */
const ALREADY_SHOWN_PX = 60;
const MAX_TEXT = 1600;

export const toolSchemas = {
  navigate_to: z.object({ page: z.string().min(1), section: z.string().min(1).optional(), place: z.enum(places as [string, ...string[]]).optional(), confirmed: z.boolean().optional() }),
  scroll_to_section: z.object({ section: z.string().min(1) }),
  highlight_element: z.object({ element_id: z.string().min(1) }),
  open_booking: z.object({}).passthrough(),
  send_whatsapp_details: z.object({
    phone: z.string().min(1).max(40),
    number_confirmed: z.boolean(),
    name: z.string().max(80).optional(),
    interest: z.string().max(200).optional(),
    language: z.string().max(40).optional(),
  }),
} as const;

export type ToolName = keyof typeof toolSchemas;

export interface NowShowing {
  page: string;
  page_title: string;
  section?: string;
  section_title?: string;
  /** The text on the visitor's screen for that page or section. */
  text: string;
  /** Other sections of this page the assistant can scroll to. */
  sections_here: string[];
  /**
   * How to answer after seeing this. It is repeated in every result because the model reads
   * the result last, just before it speaks. Until 15 Dec 2026 it asked for one fact of at most
   * fifteen words; the owner's rule of that day asks for the complete answer instead.
   */
  reply_rule: string;
}

export const REPLY_RULE =
  "This is the text the visitor now sees, in English. Carry straight on from what you were saying: no greeting, no second acknowledgement, nothing you already said before this result. Answer what the visitor actually asked, completely and in your own spoken words: the direct answer, then how it helps their kind of business, using what they told you about it. Two to four short sentences, about forty words and rarely past sixty; never read this text out and never list features. Ask one follow-up question only if it moves things forward. Reply in the language of the visitor's last message, in that language's own script: Hindi in Devanagari (हिंदी ऐसे), also when they typed it in Latin letters. A place in this page's title or text (\"in India\", \"in Dubai\") is never a reason to change language: a visitor who wrote in English is answered in English.";

/** Added when the section asked for was already on the visitor's screen and nothing moved. */
export const ALREADY_RULE = "This section was already on the visitor's screen, so nothing moved: do not mention showing it. ";

export interface ToolOutcome {
  ok: boolean;
  now_showing?: NowShowing;
  error?: string;
  hint?: string;
  /** One line for the activity list on the widget. */
  activity?: { icon: "compass" | "sparkles" | "calendar" | "alert" | "send"; text: string };
  /** WhatsApp send: it went earlier in this call. */
  already_sent?: boolean;
  /** The section asked for was already where it would have been scrolled to: nothing moved. */
  already_on_screen?: boolean;
}

export type WhatsappDetails = z.infer<typeof toolSchemas.send_whatsapp_details>;
export interface WhatsappAnswer {
  ok: boolean;
  already_sent?: boolean;
  sent_to_ending?: string;
  error?: string;
}

export interface NavigationHost {
  /** Client-side route change (React Router). */
  go(path: string): void;
  currentPath(): string;
  /** Asks the site's server to have the details sent on WhatsApp. Absent when that is not connected. */
  sendWhatsapp?(details: WhatsappDetails): Promise<WhatsappAnswer>;
}

const whatsappHints: Record<string, string> = {
  invalid_number: "That is not a complete phone number. Ask for it once more, with the country code.",
  number_not_confirmed: "Read the number back and call again with number_confirmed true only after the visitor says yes.",
  too_many: "No more numbers can be sent to in this call. Offer the booking calendar.",
  not_connected: "Sending on WhatsApp is not connected. Say so honestly and offer the booking calendar.",
};

async function sendWhatsapp(details: WhatsappDetails, host: NavigationHost): Promise<ToolOutcome> {
  if (!host.sendWhatsapp) return { ok: false, error: "not_connected", hint: whatsappHints.not_connected };
  if (!details.number_confirmed) return { ok: false, error: "number_not_confirmed", hint: whatsappHints.number_not_confirmed };
  let answer: WhatsappAnswer;
  try {
    answer = await host.sendWhatsapp(details);
  } catch {
    answer = { ok: false, error: "send_failed" };
  }
  if (answer.ok) {
    const ending = answer.sent_to_ending ? ` to the number ending ${answer.sent_to_ending}` : "";
    return { ok: true, ...(answer.already_sent ? { already_sent: true } : {}), activity: { icon: "send", text: answer.already_sent ? `Already sent on WhatsApp${ending}` : `Sent on WhatsApp${ending}` } };
  }
  const error = answer.error ?? "send_failed";
  return { ok: false, error, hint: whatsappHints[error] ?? "It did not go through. Say so honestly and offer the booking calendar. Do not say it was sent.", activity: { icon: "alert", text: "Could not send on WhatsApp" } };
}

function reducedMotion(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** The industry pages have a laptop and a phone layout with the same targets: the one that is on screen counts. */
function byAgentId(id: string): HTMLElement | null {
  const found = [...document.querySelectorAll<HTMLElement>(`[data-agent-id="${CSS.escape(id)}"]`)];
  return found.find((element) => element.getClientRects().length > 0) ?? found[0] ?? null;
}

/**
 * On phones the three solutions of an industry page are tab panels, one in view at a time
 * (components/industry/phone/PhoneSolutions.tsx). → the tab of the panel the element is in.
 */
function tabFor(element: HTMLElement): HTMLElement | null {
  const label = element.closest<HTMLElement>('[role="tabpanel"][aria-labelledby]')?.getAttribute("aria-labelledby");
  return label ? document.getElementById(label) : null;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

async function waitFor<T>(find: () => T | null, timeoutMs: number): Promise<T | null> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const found = find();
    if (found || Date.now() > deadline) return found;
    await wait(50);
  }
}

function visibleText(element: HTMLElement): string {
  const text = (element.innerText || element.textContent || "").replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
  return text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT)} …` : text;
}

/** The main content of the page, without the header, footer and the assistant's own widget. */
function pageText(): string {
  const main = document.querySelector<HTMLElement>("main") ?? document.body;
  const clone = main.cloneNode(true) as HTMLElement;
  clone.querySelectorAll("[data-voice-ui], header, footer, nav, script, style").forEach((node) => node.remove());
  // A detached clone has no layout, so innerText is not available: textContent is used instead.
  const text = (clone.textContent ?? "").replace(/\s+/g, " ").trim();
  return text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT)} …` : text;
}

function scrollToElement(element: HTMLElement): void {
  const tab = tabFor(element);
  let room = 0;
  if (tab) {
    // Choosing the tab is what the page itself offers; it slides the panel in. The visitor's typing place is kept.
    if (tab.getAttribute("aria-selected") !== "true") {
      const typingIn = document.activeElement;
      tab.click();
      if (typingIn instanceof HTMLElement && typingIn !== document.body && typingIn !== tab) typingIn.focus({ preventScroll: true });
    }
    // The tabs stay at the top of the screen while their section scrolls by: the panel begins below them.
    room = (tab.closest<HTMLElement>('[role="tablist"]')?.getBoundingClientRect().height ?? 0) + 8;
  }
  const top = element.getBoundingClientRect().top + window.scrollY - HEADER_OFFSET - room;
  window.scrollTo({ top: Math.max(0, top), behavior: reducedMotion() ? "instant" : "smooth" });
}

let highlightTimer: number | null = null;

export function highlight(element: HTMLElement): void {
  document.querySelectorAll("[data-agent-highlight]").forEach((node) => node.removeAttribute("data-agent-highlight"));
  if (highlightTimer !== null) window.clearTimeout(highlightTimer);
  element.setAttribute("data-agent-highlight", "on");
  highlightTimer = window.setTimeout(() => element.removeAttribute("data-agent-highlight"), HIGHLIGHT_MS);
}

/** True when the visitor has typed into a form on this page and not sent it. */
export function formInProgress(): boolean {
  const active = document.activeElement;
  const typingNow =
    active instanceof HTMLElement && !active.closest("[data-voice-ui]") && (active instanceof HTMLTextAreaElement || (active instanceof HTMLInputElement && !["checkbox", "radio", "button", "submit"].includes(active.type)));
  if (typingNow) return true;
  return [...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("form input, form textarea")].some(
    (field) => !field.closest("[data-voice-ui]") && field.type !== "hidden" && field.type !== "checkbox" && field.type !== "radio" && field.value.trim().length > 0,
  );
}

function describe(page: SitePage, sectionId: string | null, element: HTMLElement | null): NowShowing {
  const section = sectionId ? findSection(page, sectionId) : null;
  return {
    page: page.id,
    page_title: page.title,
    ...(section ? { section: section.id, section_title: section.title } : {}),
    text: element && section ? visibleText(element) : pageText(),
    sections_here: page.sections.map((s) => s.id),
    reply_rule: REPLY_RULE,
  };
}

/** A short note for the assistant when the visitor changes page by themselves. */
export function pageNote(pathname: string): string {
  const page = pageForPath(pathname);
  if (!page) return `[page] The visitor moved to ${pathname}, a page that is not in the site map.`;
  const sections = page.sections.length > 0 ? ` Sections here: ${page.sections.map((s) => s.id).join(", ")}.` : "";
  return `[page] The visitor is now on the page "${page.title}" (id ${page.id}).${sections}`;
}

async function showSection(page: SitePage, sectionId: string): Promise<ToolOutcome> {
  const section = findSection(page, sectionId);
  if (!section) {
    const elsewhere = listedPages.filter((other) => other.sections.some((s) => s.id === sectionId)).map((other) => other.id);
    return {
      ok: false,
      error: "section_not_on_this_page",
      // The open page comes first: an assistant that is told only where the section lives leaves the page the visitor asked for.
      hint:
        `The page that is open ("${page.title}") has: ${page.sections.map((s) => s.id).join(", ") || "no sections"}.` +
        (elsewhere.length > 0 ? ` That section is on other pages (${elsewhere.slice(0, 6).join(", ")}): go there with navigate_to only if the visitor asked for it; otherwise stay here.` : ""),
    };
  }
  const element = await waitFor(() => byAgentId(section.id), 2500);
  if (!element) return { ok: false, error: "section_not_found", hint: "The section could not be found on the page. Tell the visitor where it is instead." };
  // Already where it would be scrolled to: the page does not move again, and the list of
  // what the assistant did does not grow by the same line.
  const tab = tabFor(element);
  if ((!tab || tab.getAttribute("aria-selected") === "true") && Math.abs(element.getBoundingClientRect().top - HEADER_OFFSET) <= ALREADY_SHOWN_PX) {
    const showing = describe(page, section.id, element);
    return { ok: true, already_on_screen: true, now_showing: { ...showing, reply_rule: ALREADY_RULE + showing.reply_rule } };
  }
  scrollToElement(element);
  highlight(element);
  return { ok: true, now_showing: describe(page, section.id, element), activity: { icon: "compass", text: `Showing ${section.title}` } };
}

export async function runTool(name: string, rawArguments: string, host: NavigationHost): Promise<ToolOutcome> {
  if (!(name in toolSchemas)) return { ok: false, error: "unknown_tool" };
  let parsed: unknown;
  try {
    parsed = rawArguments ? JSON.parse(rawArguments) : {};
  } catch {
    return { ok: false, error: "invalid_arguments", hint: "The arguments were not valid JSON." };
  }
  const tool = name as ToolName;
  const checked = toolSchemas[tool].safeParse(parsed);
  if (!checked.success) return { ok: false, error: "invalid_arguments", hint: checked.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ") };

  if (tool === "send_whatsapp_details") return sendWhatsapp(checked.data as WhatsappDetails, host);

  if (tool === "open_booking") {
    openBookingModal();
    return { ok: true, activity: { icon: "calendar", text: "Opened the booking calendar" } };
  }

  const current = pageForPath(host.currentPath());

  if (tool === "navigate_to") {
    const args = checked.data as z.infer<typeof toolSchemas.navigate_to>;
    const asked = findPage(args.page);
    if (!asked) return { ok: false, error: "unknown_page", hint: `Use a page id from the site map: ${listedPages.map((p) => p.id).join(", ")}.` };
    // A visitor on the Dubai website stays on the Dubai website.
    const page = pageInRegion(asked, current, args.place);
    const leaving = current?.id !== page.id;
    if (leaving && formInProgress() && !args.confirmed) {
      return { ok: false, error: "visitor_is_filling_a_form", hint: "Ask the visitor whether to leave this page. Call again with confirmed true only after they agree." };
    }
    if (leaving) {
      host.go(page.path);
      const marker = await waitFor(() => byAgentId(pageMarker(page.id)), 5000);
      if (!marker) return { ok: false, error: "page_did_not_open", hint: "The page did not open. Tell the visitor where to find it in the menu." };
      // Let the page's own scroll-to-top run first, then move to the section.
      await wait(reducedMotion() ? 60 : 260);
    }
    if (args.section) {
      const shown = await showSection(page, args.section);
      if (shown.ok && shown.already_on_screen && !leaving) return shown;
      if (shown.ok) return { ...shown, activity: { icon: "compass", text: leaving ? `Opened ${page.title} · ${shown.now_showing?.section_title ?? args.section}` : (shown.activity?.text ?? "") } };
      // The page opened but the section is not there: still a useful result for the assistant.
      if (leaving) return { ok: true, now_showing: describe(page, null, null), hint: shown.hint, activity: { icon: "compass", text: `Opened ${page.title}` } };
      return shown;
    }
    if (!leaving) window.scrollTo({ top: 0, behavior: reducedMotion() ? "instant" : "smooth" });
    return { ok: true, now_showing: describe(page, null, null), activity: { icon: "compass", text: `Opened ${page.title}` } };
  }

  if (!current) return { ok: false, error: "page_not_in_site_map", hint: "This page has no sections the assistant can point to. Use navigate_to." };

  if (tool === "scroll_to_section") {
    const args = checked.data as z.infer<typeof toolSchemas.scroll_to_section>;
    return showSection(current, args.section);
  }

  const args = checked.data as z.infer<typeof toolSchemas.highlight_element>;
  const element = byAgentId(args.element_id);
  if (!element) return { ok: false, error: "element_not_on_this_page", hint: `This page has: ${current.sections.map((s) => s.id).join(", ") || "no sections"}.` };
  const box = element.getBoundingClientRect();
  if (box.top < HEADER_OFFSET - 20 || box.top > window.innerHeight * 0.7) scrollToElement(element);
  highlight(element);
  const section = findSection(current, args.element_id);
  return { ok: true, now_showing: describe(current, section?.id ?? null, element), activity: { icon: "sparkles", text: `Highlighted ${section?.title ?? args.element_id}` } };
}
