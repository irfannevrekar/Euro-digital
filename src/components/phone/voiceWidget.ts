import { useSyncExternalStore } from "react";
import { usePhoneLayout } from "../industry/phone/usePhoneLayout";
import islandStyles from "./voiceIsland.css?inline";

/**
 * The voice assistant ("Euro Jini") is an outside script that root.tsx loads; it draws a button and a window of its own.
 * On phones the button sits in our header instead (VoicePill) and the window grows out of it. This file is the link between
 * the two: it reads what the assistant shows, presses its buttons for us and gives its window the styles of voiceIsland.css.
 * If the script changes and its button cannot be found, nothing here applies and people get the assistant's own button.
 */
export type VoiceWidget = {
  /** The assistant has loaded and its button was found. */
  ready: boolean;
  /** It has only just loaded, so the pill may fade in. */
  isNew: boolean;
  /** Its window is open. */
  open: boolean;
  /** A call is going on, also while the window is closed. */
  calling: boolean;
  name: string;
  /** The address of its picture, empty without one. */
  logo: string;
};

const notReady: VoiceWidget = { ready: false, isNew: false, open: false, calling: false, name: "", logo: "" };

const TAG = "react-widget-uv";
const WRAPPER = ".lk-room-container > .fixed";
const PANEL = `${WRAPPER} > .widget-container`;
const LAUNCHER = `${WRAPPER} > .flex-col:not(.widget-container) button`;
/** "Connecting To …" and "Connected To …" during a call, otherwise the assistant's name. */
const STATUS = `${PANEL} .w-28.h-28 + div`;
/** Sound, minimise and close, in this order. */
const CONTROLS = `${PANEL} > :first-child > :last-child > button:not(:empty)`;

let current = notReady;
let isWatching = false;
let isPassingOn = false;
const listeners = new Set<() => void>();

const getHost = () => document.querySelector<HTMLElement>(TAG);

function update(next: VoiceWidget) {
  current = next;
  listeners.forEach((listener) => listener());
}

function read(host: HTMLElement) {
  const root = host.shadowRoot;
  const panel = root?.querySelector(PANEL);
  const launcher = root?.querySelectorAll<HTMLButtonElement>(LAUNCHER);
  let next = current;

  if (panel) {
    const status = root?.querySelector(STATUS)?.textContent ?? "";
    host.dataset.call = status.startsWith("Connected To") ? "connected" : status.startsWith("Connecting To") ? "connecting" : "none";
    const [sound, minimise] = root!.querySelectorAll(CONTROLS);
    sound?.setAttribute("aria-label", "Sound and microphone on or off");
    minimise?.setAttribute("aria-label", "Minimise, the call goes on");
    next = { ...current, open: true, calling: host.dataset.call !== "none" };
  } else if (launcher?.length) {
    delete host.dataset.closing;
    next = {
      ready: true,
      isNew: current.isNew || !current.ready,
      open: false,
      // The status is out of sight now, but the assistant clears its note of the call when the call ends.
      calling: current.calling && Boolean(localStorage.getItem("callId")),
      name: launcher[launcher.length - 1].textContent || "Voice assistant",
      logo: launcher[0].querySelector("img")?.src ?? "",
    };
  }

  if ((Object.keys(next) as (keyof VoiceWidget)[]).every((key) => next[key] === current[key])) return;
  if (next.isNew && !current.isNew) window.setTimeout(() => update({ ...current, isNew: false }), 500);
  update(next);
}

/** Lets the window shrink back into the header before the assistant takes it away. */
function closeSlowly(host: HTMLElement, event: Event) {
  const root = host.shadowRoot!;
  const panel = root.querySelector(PANEL);
  const button = (event.target as Element).closest("button");
  const closers = [...root.querySelectorAll(CONTROLS)].slice(-2);
  if (isPassingOn || !panel || !button || !closers.includes(button) || !("island" in host.dataset)) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  event.stopPropagation();
  if ("closing" in host.dataset) return;
  host.dataset.closing = "";

  let timer = 0;
  const passOn = () => {
    window.clearTimeout(timer);
    panel.removeEventListener("animationend", onEnd);
    isPassingOn = true;
    button.click();
    isPassingOn = false;
    // Ending a call takes the assistant a moment. Should it fail, the window comes back instead of staying out of sight.
    window.setTimeout(() => {
      if (panel.isConnected) delete host.dataset.closing;
    }, 4000);
  };
  const onEnd = (end: Event) => {
    if ((end as AnimationEvent).animationName === "island-close") passOn();
  };
  panel.addEventListener("animationend", onEnd);
  timer = window.setTimeout(passOn, 600);
}

async function watch() {
  isWatching = true;
  await customElements.whenDefined(TAG);
  const host = getHost();
  const root = host?.shadowRoot;
  if (!host || !root) return;

  const style = document.createElement("style");
  style.textContent = islandStyles;
  root.append(style);
  root.addEventListener("click", (event) => closeSlowly(host, event), true);
  new MutationObserver(() => read(host)).observe(root, { childList: true, subtree: true, characterData: true });
  // A call that ends while the window is closed changes nothing on the page.
  window.setInterval(() => {
    if (current.calling) read(host);
  }, 1000);
  read(host);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!isWatching) void watch();
  return () => {
    listeners.delete(listener);
  };
}

const never = () => () => {};

/** What the voice assistant shows now. It is only looked up on phones. */
export function useVoiceWidget() {
  const isPhone = usePhoneLayout();
  return useSyncExternalStore(isPhone ? subscribe : never, () => (isPhone ? current : notReady), () => notReady);
}

/** Hides the assistant's own button and turns its window into one that grows out of the pill. Returns how to undo it. */
export function moveIntoHeader() {
  const host = getHost();
  if (host) host.dataset.island = "";
  return () => {
    if (host) delete host.dataset.island;
  };
}

/** Opens the assistant out of the pill. The first time this asks for the microphone and starts a call. */
export function openVoiceWidget(pill: HTMLElement) {
  const host = getHost();
  const box = pill.getBoundingClientRect();
  const picture = pill.querySelector(".voice-pill-picture")?.getBoundingClientRect() ?? box;
  const flow = pill.querySelector(".voice-flow")?.getBoundingClientRect() ?? box;
  const sizes = {
    left: box.left,
    right: document.documentElement.clientWidth - box.right,
    top: box.top,
    height: box.height,
    name: pill.querySelector(".voice-pill-name")?.getBoundingClientRect().left ?? box.left,
    picture: picture.left + picture.width / 2,
    // Where the colours that flow through the pill are now. They repeat after two thirds of their strip.
    flow: flow.left,
    "flow-size": (flow.width * 2) / 3,
  };
  for (const [side, size] of Object.entries(sizes)) host?.style.setProperty(`--pill-${side}`, `${size}px`);
  // The picture in the window is 32 pixels wide.
  host?.style.setProperty("--picture-scale", `${picture.height / 32}`);
  host?.shadowRoot?.querySelector<HTMLButtonElement>(LAUNCHER)?.click();
}
