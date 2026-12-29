"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { observeReveal } from "@/components/motion/reveal-observer";
import { REVEAL_FAILSAFE_MS, STAGGER, type MotionStyle } from "@/components/motion/tokens";

/**
 * Scroll reveal for content below the fold.
 *
 * Previously this mounted a `motion/react` `<MotionConfig>` + `<motion.div>`
 * per instance. That meant the animation library on the critical path of
 * every page that reveals anything, a JS-driven value loop per element, and
 * — on the home page — fifteen of them. The animation itself was two
 * compositor properties, which CSS does for free.
 *
 * So: the transition lives in CSS (`[data-reveal]` in globals.css, using the
 * shared duration, easing and distance tokens) and this component's only job
 * is to flip one attribute when the element first comes into view, via a
 * single IntersectionObserver shared by every reveal on the page. No scroll
 * handler, no layout reads, no `will-change` parked on an element that is
 * not animating, and nothing observed once it has fired.
 *
 * Content can never be stranded invisible:
 *   - `prefers-reduced-motion` and `scripting: none` never hide it at all
 *     (CSS, no JS involved);
 *   - if JS runs but the observer never fires — zero-size box, hidden
 *     ancestor at mount, an engine that drops the callback — the failsafe
 *     timer reveals it anyway;
 *   - if `IntersectionObserver` is missing entirely, it reveals on mount.
 *
 * The API is a superset of the old one: `children`, `delay` (seconds, as
 * before) and `className` behave identically.
 *
 * Do not wrap an emergency warning, a red-flag card or a safety disclaimer
 * in this. Safety content is present from the first frame, always.
 */
export function Reveal({
  children,
  /** Delay in **seconds**, matching the previous `motion/react` signature. */
  delay = 0,
  /** Position in a stagger sequence; uses the `--stagger` token. Wins over `delay`. */
  index,
  /** Milliseconds between staggered steps. */
  step = STAGGER,
  className,
}: {
  children: ReactNode;
  delay?: number;
  index?: number;
  step?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    let done = false;
    const reveal = () => {
      if (done) return;
      done = true;
      setShown(true);
    };

    const stop = observeReveal(el, reveal);
    const failsafe = window.setTimeout(reveal, REVEAL_FAILSAFE_MS);

    return () => {
      window.clearTimeout(failsafe);
      stop();
    };
  }, []);

  const delayMs = index === undefined ? Math.round(delay * 1000) : Math.max(0, index) * step;
  const style: MotionStyle = { "--reveal-delay": `${delayMs}ms` };

  return (
    <div ref={ref} data-reveal={shown ? "in" : ""} style={style} className={cn(className)}>
      {children}
    </div>
  );
}
