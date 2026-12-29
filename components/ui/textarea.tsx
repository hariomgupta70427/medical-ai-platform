import * as React from "react";
import { cn } from "@/lib/utils";

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        className={cn(
          // min-h, never a fixed height: Devanagari sets taller and must be
          // able to push the box down rather than be cut by it.
          "flex min-h-[96px] w-full resize-y rounded-xl border border-input bg-card px-4 py-3 text-sm leading-6 text-foreground shadow-[inset_0_1px_2px_rgba(0,0,0,0.02)] transition-colors duration-base ease-out placeholder:text-muted-foreground/80 focus-visible:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25 disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Textarea.displayName = "Textarea";

export { Textarea };
