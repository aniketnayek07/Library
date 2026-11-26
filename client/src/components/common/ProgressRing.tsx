import type { CSSProperties, ReactNode } from "react";

import { useInView } from "@/hooks/use-in-view";
import { cn } from "@/lib/utils";

interface ProgressRingProps {
  value: number;
  size?: number;
  strokeWidth?: number;
  className?: string;
  trackClassName?: string;
  barClassName?: string;
  showLabel?: boolean;
  labelClassName?: string;
  children?: ReactNode;
  label?: string;
}

export function ProgressRing({
  value,
  size = 200,
  strokeWidth = 4,
  className,
  trackClassName = "text-forest/10",
  barClassName = "text-forest",
  showLabel = false,
  labelClassName,
  children,
  label,
}: ProgressRingProps) {
  const { ref, inView } = useInView<HTMLDivElement>({ threshold: 0.35 });
  const safeValue = Math.max(0, Math.min(100, value));
  const radius = 50 - strokeWidth / 2;
  const offset = inView ? 100 - safeValue : 100;

  return (
    <div
      ref={ref}
      role="img"
      aria-label={label ?? `${safeValue}% complete`}
      className={cn("relative inline-grid shrink-0 place-items-center", className)}
      style={{ width: size, height: size }}
    >
      <svg
        viewBox="0 0 100 100"
        className="absolute inset-0 size-full -rotate-90"
        aria-hidden="true"
      >
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          pathLength="100"
          className={trackClassName}
        />
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray="100"
          pathLength="100"
          className={cn("progress-ring-value", barClassName)}
          style={{ strokeDashoffset: offset } as CSSProperties}
        />
      </svg>

      {children ??
        (showLabel ? (
          <span
            className={cn(
              "relative font-display text-[1.6rem] leading-none tracking-[-0.03em]",
              labelClassName,
            )}
          >
            {safeValue}%
          </span>
        ) : null)}
    </div>
  );
}
