import { useEffect, useRef, useState } from "react";
import { stateLabel } from "../labels";
import type { AgentState } from "../realtime/client";
import type { Character } from "./character";
import type { MouthShape } from "./mouth";

interface EuroJiniProps {
  name: string;
  state: AgentState;
  /** The call ended because something went wrong. */
  failed: boolean;
  /** The visitor is choosing a message. */
  attention: boolean;
  mouth(): MouthShape;
  levels(): { mic: number; out: number };
  className?: string;
}

/**
 * EuroJini in motion. The page arrives with a picture of the character; the 3D version
 * (character.ts, a separate download) takes its place without a visible change once the page
 * has loaded. It stays a picture where 3D drawing is not available.
 *
 * It draws only while it can be seen, and on phones it holds still while the page is being
 * scrolled, so scrolling stays smooth.
 */
export function EuroJini({ name, state, failed, attention, mouth, levels, className = "" }: EuroJiniProps) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const character = useRef<Character | null>(null);
  const now = useRef({ state, failed, attention });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    now.current = { state, failed, attention };
    character.current?.setState(state, failed);
    character.current?.setAttention(attention ? "messages" : null);
  }, [state, failed, attention]);

  useEffect(() => {
    const node = box.current;
    const surface = canvas.current;
    if (!node || !surface) return;

    const touch = window.matchMedia("(pointer: coarse)").matches;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const most = touch ? 1.75 : 2;
    let sharpness = Math.min(window.devicePixelRatio || 1, most);
    let figure: Character | null = null;
    let gone = false;
    let seen = false;
    let frame = 0;
    let last = 0;
    let slow = 0;
    let scrolledAt = 0;
    const cleanups: (() => void)[] = [];

    const resize = (): void => {
      if (figure && node.clientWidth > 0) figure.resize(node.clientWidth, node.clientHeight);
    };
    const draw = (at: number): void => {
      frame = requestAnimationFrame(draw);
      if (!figure) return;
      const quiet = now.current.state === "idle" || now.current.state === "ended";
      const wait = at - last;
      // Between calls half the pictures are enough on a phone, and none while a finger moves the page.
      if (touch && quiet && (wait < 30 || at - scrolledAt < 160)) return;
      last = at;
      // A device that cannot keep up gets a slightly softer picture, not a slower one.
      if (wait > 27 && wait < 200 && !(touch && quiet)) slow += 1;
      else if (slow > 0) slow -= 0.5;
      if (slow > 40 && sharpness > 1) {
        sharpness = Math.max(1, sharpness * 0.8);
        slow = 0;
        figure.setSharpness(sharpness);
        resize();
      }
      figure.render(wait / 1000);
    };
    const run = (): void => {
      const on = seen && !document.hidden && figure !== null;
      if (on && !frame) {
        last = performance.now();
        frame = requestAnimationFrame(draw);
      } else if (!on && frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    };
    const listen = <K extends keyof WindowEventMap>(type: K, handler: (event: WindowEventMap[K]) => void): void => {
      window.addEventListener(type, handler, { passive: true });
      cleanups.push(() => window.removeEventListener(type, handler));
    };

    const start = async (): Promise<void> => {
      try {
        const { Character } = await import("./character");
        if (gone) return;
        const made = await Character.create(surface, { mouth, levels }, { calm, sharpness }, { width: node.clientWidth, height: node.clientHeight });
        if (gone) {
          made.dispose();
          return;
        }
        figure = made;
      } catch {
        return; // No 3D here: the picture stays.
      }
      character.current = figure;
      resize();
      figure.setState(now.current.state, now.current.failed);
      figure.render(0);
      setReady(true);
      if (now.current.state === "idle") figure.greet(2.6);
      run();
    };

    const watcher = new IntersectionObserver(([entry]) => {
      seen = Boolean(entry?.isIntersecting);
      run();
    });
    watcher.observe(node);
    const sizes = new ResizeObserver(() => {
      resize();
      figure?.render(0);
    });
    sizes.observe(node);
    const visible = (): void => run();
    document.addEventListener("visibilitychange", visible);
    const lost = (event: Event): void => {
      event.preventDefault();
      setReady(false);
      figure = null;
      character.current = null;
      run();
    };
    surface.addEventListener("webglcontextlost", lost);
    if (touch) {
      listen("scroll", () => {
        scrolledAt = performance.now();
      });
    } else {
      listen("pointermove", (event) => {
        const at = node.getBoundingClientRect();
        const reach = Math.max(window.innerWidth, 900) / 2;
        const clamp = (value: number): number => Math.min(1, Math.max(-1, value));
        figure?.setPointer({ x: clamp((event.clientX - at.left - at.width / 2) / reach), y: clamp((at.top + at.height * 0.32 - event.clientY) / reach) });
      });
      const leave = (): void => figure?.setPointer(null);
      document.documentElement.addEventListener("pointerleave", leave);
      cleanups.push(() => document.documentElement.removeEventListener("pointerleave", leave));
    }

    // After the page itself has loaded, when the browser has a moment.
    let timer = 0;
    const soon = (): void => {
      timer = window.setTimeout(() => void start(), touch ? 350 : 120);
    };
    if (document.readyState === "complete") soon();
    else listen("load", soon);

    return () => {
      gone = true;
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      watcher.disconnect();
      sizes.disconnect();
      document.removeEventListener("visibilitychange", visible);
      surface.removeEventListener("webglcontextlost", lost);
      for (const clean of cleanups) clean();
      character.current = null;
      figure?.dispose();
    };
  }, [mouth, levels]);

  return (
    <div ref={box} className={`jini-figure ${className}`} data-ready={ready} data-state={state} data-testid="voice-character" role="img" aria-label={`${name}, the AI agent: ${stateLabel(state)}`}>
      <img src="/eurojini/eurojini.webp" alt="" width={888} height={1200} decoding="async" fetchPriority="high" draggable={false} />
      <canvas ref={canvas} aria-hidden="true" />
    </div>
  );
}
