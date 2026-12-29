/**
 * Motion tokens — the JS mirror of the `--motion-*` / `--ease-*` / `--rise`
 * custom properties declared in app/globals.css.
 *
 * CSS is the source of truth. These exist so code that cannot read a custom
 * property (an IntersectionObserver timeout, a `motion/react` transition in
 * the chat and voice surfaces) still speaks the same vocabulary. If you
 * change a number here, change it in globals.css too — and vice versa.
 *
 * The rules this system holds to:
 *   - only `transform` and `opacity` are ever animated;
 *   - no easing overshoots (no control point outside [0, 1]) — this is a
 *     health product, motion settles, it does not bounce;
 *   - nothing animates an emergency warning, a red-flag card or a safety
 *     disclaimer into or out of view.
 */

import type { CSSProperties } from "react";

/** Durations in milliseconds, named for the job rather than the number. */
export const DURATION = {
  /** Finger-down / `:active`. */
  press: 90,
  /** Focus ring, icon nudge. */
  fast: 140,
  /** Hover, colour, small state change. */
  base: 200,
  /** Scroll reveal, popover. */
  slow: 320,
  /** First-paint entrance. */
  slower: 460,
} as const;

/** Cubic-bezier control points, in the order `motion/react` wants them. */
export const EASE = {
  /** Signature easing: a long, calm settle. */
  soft: [0.16, 1, 0.3, 1],
  /** Short exits. */
  out: [0.22, 0.61, 0.36, 1],
  /** Symmetric, for toggles. */
  inOut: [0.45, 0, 0.2, 1],
} as const satisfies Record<string, readonly [number, number, number, number]>;

/** Travel distances in pixels. Small on purpose: calm reads as "barely moved". */
export const DISTANCE = {
  /** Reveal / entrance travel. */
  rise: 14,
  /** Nested or dense items. */
  riseSm: 8,
  /** Hover lift (negative — upward). */
  lift: -2,
  /** Active press. */
  press: 1,
  /** Arrow / chevron on hover. */
  nudge: 2,
} as const;

/** Step between staggered items. 60ms reads as one gesture, not a queue. */
export const STAGGER = 60;

/**
 * How long a reveal waits for its IntersectionObserver before giving up and
 * showing its content anyway. Covers the cases an observer silently never
 * fires in: a zero-size box, a `display: none` ancestor at mount, an engine
 * that reports the callback late. A reveal must never be able to leave
 * content at `opacity: 0`.
 */
export const REVEAL_FAILSAFE_MS = 1400;

/** Viewport margin for reveals: fire a little before the element is on screen. */
export const REVEAL_ROOT_MARGIN = "0px 0px -12% 0px";

/** A style object that may carry CSS custom properties. */
export type MotionStyle = CSSProperties & Record<`--${string}`, string | number | undefined>;

/** `--motion-delay` / `--reveal-delay` for a staggered item. */
export function staggerStyle(index: number, step: number = STAGGER): MotionStyle {
  const ms = Math.max(0, index) * step;
  return { "--motion-delay": `${ms}ms`, "--reveal-delay": `${ms}ms` };
}
