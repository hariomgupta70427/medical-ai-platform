/**
 * The product's motion vocabulary, in one import.
 *
 * ┌ tokens ─────────────────────────────────────────────────────────────┐
 * │ DURATION / EASE / DISTANCE / STAGGER mirror the CSS custom           │
 * │ properties in app/globals.css. Tailwind reads the same tokens, so     │
 * │ `duration-base`, `ease-soft` and `translate-y-lift` in markup are     │
 * │ the same numbers.                                                     │
 * └──────────────────────────────────────────────────────────────────────┘
 *
 * Primitives:
 *   <Entrance>   above the fold. Pure CSS, zero JS, runs on first paint.
 *   <Reveal>     below the fold. One shared IntersectionObserver.
 *   entranceStyle() / staggerStyle()
 *                stagger an element you already have, no wrapper div.
 *
 * Hover, press and focus are classes, not components: `lift-hover` plus the
 * `duration-*` / `ease-*` utilities. A component for a 200ms hover would
 * ship a runtime to do what the compositor already does.
 *
 * Not provided, on purpose: cursor-magnetism and parallax. Both need a
 * per-mousemove or per-scroll handler doing geometry on the main thread,
 * which is the one thing this brief rules out — and neither reads as calm
 * or trustworthy on a health product.
 */

export {
  DURATION,
  EASE,
  DISTANCE,
  STAGGER,
  REVEAL_FAILSAFE_MS,
  REVEAL_ROOT_MARGIN,
  staggerStyle,
  type MotionStyle,
} from "./tokens";

export { Entrance, entranceStyle } from "./entrance";
export { Reveal } from "@/components/reveal";
/* observeReveal is intentionally not re-exported: it lives behind the
   "use client" boundary and is an implementation detail of <Reveal>.
   Import it from "@/components/motion/reveal-observer" if you need it. */
