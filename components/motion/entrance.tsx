import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { STAGGER, type MotionStyle } from "./tokens";

/**
 * First-paint entrance — for content that is already on screen when the page
 * loads.
 *
 * Deliberately not a client component and deliberately not an observer. A
 * scroll reveal above the fold is a performance bug: the element starts at
 * `opacity: 0` and only becomes visible once the bundle has downloaded,
 * parsed and hydrated, which pushes LCP out by however long that takes on a
 * slow phone. This is a CSS animation instead. It ships no JavaScript, it
 * starts on the first frame the browser paints, and it animates `opacity`
 * and `transform` only, so it runs on the compositor.
 *
 * Reduced motion is handled by the tokens: `--rise` becomes `0px` and the
 * durations collapse, so the keyframe resolves to "appear", and
 * `animation-fill-mode: both` guarantees the end state is the visible one.
 *
 * Use `<Reveal>` for anything below the fold.
 */

/**
 * The `style` for a staggered entrance. Spread onto any element you already
 * have, together with the `motion-enter` class, so no wrapper div is added:
 *
 * ```tsx
 * <h1 className={cn("display", "motion-enter")} style={entranceStyle(1)}>
 * ```
 */
export function entranceStyle(index: number, step: number = STAGGER): MotionStyle {
  return { "--motion-delay": `${Math.max(0, index) * step}ms` };
}

export function Entrance({
  children,
  /** Position in the stagger sequence. 0 starts immediately. */
  index = 0,
  /** Milliseconds between steps. Defaults to the `--stagger` token. */
  step = STAGGER,
  className,
}: {
  children: ReactNode;
  index?: number;
  step?: number;
  className?: string;
}) {
  return (
    <div className={cn("motion-enter", className)} style={entranceStyle(index, step)}>
      {children}
    </div>
  );
}
