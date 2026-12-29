import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          // The inset shadow is static and the focus ring is instant — a
          // focus indicator that fades in is a focus indicator you can miss.
          // Only the border and background colours transition.
          "flex h-11 w-full touch-manipulation rounded-xl border border-input bg-card px-4 text-sm text-foreground shadow-[inset_0_1px_2px_rgba(0,0,0,0.02)] transition-colors duration-base ease-out file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground/80 focus-visible:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25 disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export { Input };
