import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * Press physics, compositor-only.
 *
 * What was here: `transition-all duration-200`, plus a `hover:shadow-[…]`
 * on the primary variant. `transition-all` animates whatever happens to
 * change, which included `box-shadow` — and a box-shadow transition
 * repaints the element and its blurred spread on every frame of the hover.
 * On a page with a row of buttons that is the cheapest way to drop frames.
 *
 * What it is now:
 *   - the transition list is explicit. `transform`, `opacity`, `color`,
 *     `background-color`, `border-color`. Nothing geometric, nothing
 *     blurred, and `transition-all` can no longer pick up a new property
 *     by accident;
 *   - the resting shadow is static and never transitioned;
 *   - depth on hover comes from a `transform` lift, gated behind
 *     `(hover: hover)` so a tap on a phone cannot strand the button in its
 *     hover state;
 *   - the press is a 1px `translateY` at the shortest duration in the
 *     system, so down feels faster than up — which is what makes it read
 *     as weight rather than as a delay.
 *
 * Durations and easings come from the motion tokens (`duration-base`,
 * `ease-soft`), so `prefers-reduced-motion` collapses them without this
 * file knowing about it.
 *
 * Sizes are unchanged on purpose: Button is shared across the whole app and
 * four people are in the tree, so this pass does not move anyone's layout.
 * `touch-action: manipulation` is added — it removes the double-tap-zoom
 * delay, which is the single most felt "lag" on a phone and costs nothing.
 */
const buttonVariants = cva(
  [
    "inline-flex touch-manipulation items-center justify-center gap-2 whitespace-nowrap rounded-full",
    "text-sm font-medium",
    "transition-[transform,opacity,color,background-color,border-color] duration-base ease-soft",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
    "disabled:pointer-events-none disabled:opacity-50",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0",
  ],
  {
    variants: {
      variant: {
        default:
          "lift press bg-primary text-primary-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_1px_2px_rgba(0,0,0,0.12)] hover:bg-primary/92",
        secondary:
          "lift press bg-secondary text-secondary-foreground hover:bg-secondary/80",
        outline:
          "lift press border border-border bg-transparent text-foreground hover:border-primary/40 hover:bg-accent/50",
        ghost: "press text-foreground/80 hover:bg-muted hover:text-foreground",
        destructive:
          "lift press bg-destructive text-destructive-foreground hover:bg-destructive/90",
        /* no lift, no press: a text link has no surface to move. */
        link: "rounded-none text-primary underline-offset-4 hover:underline",
        soft: "lift press bg-accent text-accent-foreground hover:bg-accent/70",
      },
      size: {
        default: "h-10 px-5",
        sm: "h-8 px-3.5 text-[13px]",
        lg: "h-12 px-7 text-[15px]",
        xl: "h-14 px-8 text-base",
        icon: "h-10 w-10 p-0",
        "icon-sm": "h-8 w-8 p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
