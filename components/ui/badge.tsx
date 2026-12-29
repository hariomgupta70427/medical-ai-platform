import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  // leading-5 keeps Devanagari matras and below-base marks clear of the
  // pill's edge; the badge grows with the text rather than clipping it.
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium leading-5 tracking-wide transition-colors duration-base ease-out",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary/10 text-primary",
        secondary: "border-transparent bg-secondary text-secondary-foreground",
        outline: "border-border text-muted-foreground",
        success: "border-transparent bg-data-self/12 text-data-self",
        warning: "border-transparent bg-data-doctor/14 text-data-doctor",
        urgent: "border-transparent bg-data-urgent/14 text-data-urgent",
        danger: "border-transparent bg-data-emergency/14 text-data-emergency",
        teal: "border-primary/20 bg-accent text-accent-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
