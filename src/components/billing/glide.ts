import { flushSync } from "react-dom";

/** Anything less, in pixels, is not worth a movement. A waiting card at the side shifts this little because it is drawn smaller. */
const noticeable = 4;
const glideOver = { duration: 320, easing: "cubic-bezier(0.22, 1, 0.36, 1)" };
const fadeIn: Keyframe[] = [{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }];
/** For a line that is new: it waits a moment, until what stood in its place has moved away. */
const fadeInLater: Keyframe[] = [fadeIn[0], { opacity: 0, offset: 0.85 }, fadeIn[1]];
let gliding: Animation[] = [];

const isInView = ({ top, bottom, left, right }: DOMRect) => bottom > 0 && top < window.innerHeight && right > 0 && left < window.innerWidth;

/** The box that scrolls the switch: the page, or the content of the payment popup if that is long enough to scroll. */
function findScroller(element: HTMLElement) {
  const popup = element.closest("dialog");
  if (!popup) return document.documentElement;
  for (let box = element.parentElement; box && box !== popup; box = box.parentElement) {
    if (box.scrollHeight > box.clientHeight && getComputedStyle(box).overflowY === "auto") return box;
  }
}

/** Everything that comes after a part marked with data-folds, up to the section around it. This is what a change of its height moves. */
function findFollowers(root: ParentNode) {
  const found = new Set<Element>();
  const add = (element: Element) => {
    // A part without a box of its own, such as an open list on phones: what is in it is what moves.
    if (element.getClientRects().length || !element.childElementCount) found.add(element);
    else Array.from(element.children).forEach(add);
  };
  for (const part of root.querySelectorAll("[data-folds]")) {
    if (!part.parentElement || !isInView(part.parentElement.getBoundingClientRect())) continue;
    for (let level: Element | null = part; level && !level.matches("section, form, dialog"); level = level.parentElement) {
      for (let next = level.nextElementSibling; next; next = next.nextElementSibling) add(next);
    }
  }
  return found;
}

const hasColour = (element: Element) => getComputedStyle(element).backgroundColor !== "rgba(0, 0, 0, 0)";

/** Where a part ends for the eye: at its own edge if it has a colour, otherwise at the last thing in it, without the empty room below. */
function findLowerEdge(part: Element) {
  if (hasColour(part)) return part.getBoundingClientRect().bottom;
  const content = document.createRange();
  content.selectNodeContents(part);
  return content.getBoundingClientRect().bottom;
}

/** The card, or other box with a colour of its own, that a part can stick out of. Only if its lower edge can be seen. */
function findCard(part: Element) {
  let box = part.parentElement;
  while (box && !hasColour(box)) box = box.parentElement;
  if (!box || box.matches("section, form, dialog, body") || getComputedStyle(box).overflowY !== "visible") return null;
  const place = box.getBoundingClientRect();
  return isInView(place) && place.bottom < window.innerHeight ? box : null;
}

/** A card that gets shorter does so at once. What is on it may start no lower than its new edge, or it would stick out below. */
function keepOnCards(shifts: Map<Element, number>) {
  const cards = new Map<Element, Element[]>();
  for (const [mover, shift] of shifts) {
    const card = shift > 0 ? findCard(mover) : null;
    if (card) cards.set(card, [...(cards.get(card) ?? []), mover]);
  }
  const rooms = [...cards].map(([card, movers]) => {
    return { movers, room: Math.max(0, card.getBoundingClientRect().bottom - Math.max(...movers.map(findLowerEdge))) };
  });
  for (const { movers, room } of rooms) movers.forEach((mover) => shifts.set(mover, Math.min(shifts.get(mover) ?? 0, room)));
}

/**
 * Changes the billing without a stutter. The page takes its new layout in one step instead of one per frame, and what
 * is on the screen then glides from its old place to the new one, which phones do without the main thread. Parts
 * marked with data-fresh fade in. The switch that was tapped stays under the finger.
 */
export function glide(tapped: HTMLElement, change: () => void) {
  const popup = tapped.closest("dialog");
  const root = popup ?? document;
  const isStill = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const scroller = findScroller(tapped);

  const movers = isStill ? [] : [...findFollowers(root), ...(popup ? [popup] : [])];
  const before = movers.map((mover) => mover.getBoundingClientRect());
  gliding.forEach((animation) => animation.cancel());
  gliding = [];
  const place = tapped.getBoundingClientRect().top;

  // Not every browser keeps the place when something above it grows, so that is done here for all of them.
  scroller?.style.setProperty("overflow-anchor", "none");
  flushSync(change);
  const drift = tapped.getBoundingClientRect().top - place;
  if (Math.abs(drift) >= 1) scroller?.scrollBy({ top: drift, behavior: "instant" });
  requestAnimationFrame(() => requestAnimationFrame(() => scroller?.style.removeProperty("overflow-anchor")));
  if (isStill) return;

  const shifts = new Map<Element, number>();
  movers.forEach((mover, index) => {
    const after = mover.getBoundingClientRect();
    const shift = before[index].top - after.top;
    if (Math.abs(shift) >= noticeable && (isInView(before[index]) || isInView(after))) shifts.set(mover, shift);
  });
  keepOnCards(shifts);
  const fresh = Array.from(root.querySelectorAll("[data-fresh]")).filter((part) => isInView(part.getBoundingClientRect()));

  for (const [mover, shift] of shifts) {
    let around = mover.parentElement;
    while (around && !shifts.has(around)) around = around.parentElement;
    const own = shift - ((around && shifts.get(around)) ?? 0);
    if (Math.abs(own) >= noticeable) gliding.push(mover.animate({ transform: [`translateY(${own}px)`, "none"] }, glideOver));
  }
  for (const part of fresh) gliding.push(part.animate(part.parentElement?.hasAttribute("data-folds") ? fadeInLater : fadeIn, glideOver));
}
