import { cn } from "@/lib/utils";

export function BenzeneMark({ className, size = 28 }: { className?: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="MediAI mark"
      className={className}
    >
      {/* Flat benzene ring, one edge deliberately broken into a bond. */}
      <g
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M16 4.4 25.8 10.1" />
        <path d="M25.8 10.1v11.4" />
        <path d="M25.8 21.5 16 27.2" />
        <path d="M16 27.2 6.2 21.5" />
        <path d="M6.2 21.5V10.1" />
        <path d="M6.2 10.1 16 4.4" />
        {/* the break: a single bond-line leaving the ring */}
        <path d="M16 4.4V1.6" />
        <path d="M16 4.4 12.8 2.6" opacity="0.55" />
      </g>
    </svg>
  );
}

export function Logo({
  className,
  wordmarkClassName,
  size = 28,
}: {
  className?: string;
  wordmarkClassName?: string;
  size?: number;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 text-primary", className)}>
      <BenzeneMark size={size} />
      <span
        className={cn(
          "font-sans text-[17px] font-semibold tracking-[-0.045em] text-foreground",
          wordmarkClassName
        )}
      >
        Medi<span className="text-primary">AI</span>
      </span>
    </span>
  );
}
