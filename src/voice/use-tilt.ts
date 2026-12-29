import { useEffect, type RefObject } from "react";

/**
 * Lets a card lean a few degrees towards the pointer, with a soft light where the pointer is.
 * It writes --tilt-x, --tilt-y (degrees), --glare-x, --glare-y and --glare-on on the element;
 * the styles do the rest. Only for a mouse or trackpad, and never under reduced motion.
 */
export function useTilt(ref: RefObject<HTMLElement | null>, maxDegrees: number): void {
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof window.matchMedia !== "function") return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let frame = 0;
    let targetX = 0;
    let targetY = 0;
    let x = 0;
    let y = 0;
    const tick = (): void => {
      x += (targetX - x) * 0.12;
      y += (targetY - y) * 0.12;
      node.style.setProperty("--tilt-x", `${x.toFixed(2)}deg`);
      node.style.setProperty("--tilt-y", `${y.toFixed(2)}deg`);
      frame = Math.abs(targetX - x) > 0.01 || Math.abs(targetY - y) > 0.01 ? requestAnimationFrame(tick) : 0;
    };
    const run = (): void => {
      if (!frame) frame = requestAnimationFrame(tick);
    };
    const move = (event: PointerEvent): void => {
      const box = node.getBoundingClientRect();
      const across = (event.clientX - box.left) / box.width - 0.5;
      const down = (event.clientY - box.top) / box.height - 0.5;
      targetY = across * 2 * maxDegrees;
      targetX = -down * 2 * maxDegrees;
      node.style.setProperty("--glare-x", `${((across + 0.5) * 100).toFixed(1)}%`);
      node.style.setProperty("--glare-y", `${((down + 0.5) * 100).toFixed(1)}%`);
      node.style.setProperty("--glare-on", "1");
      run();
    };
    const leave = (): void => {
      targetX = 0;
      targetY = 0;
      node.style.setProperty("--glare-on", "0");
      run();
    };
    node.addEventListener("pointermove", move);
    node.addEventListener("pointerleave", leave);
    return () => {
      node.removeEventListener("pointermove", move);
      node.removeEventListener("pointerleave", leave);
      cancelAnimationFrame(frame);
    };
  }, [ref, maxDegrees]);
}
