import { useInView } from "@/hooks/use-in-view";
import { cn } from "@/lib/utils";

interface ProgressBarProps {
  value: number;
  className?: string;
  barClassName?: string;
  label?: string;
  delay?: number;
}

export function ProgressBar({
  value,
  className,
  barClassName,
  label,
  delay = 0,
}: ProgressBarProps) {
  const { ref, inView } = useInView<HTMLDivElement>({ threshold: 0.3 });
  const safeValue = Math.max(0, Math.min(100, value));

  return (
    <div
      ref={ref}
      role={label ? "progressbar" : undefined}
      aria-label={label}
      aria-valuemin={label ? 0 : undefined}
      aria-valuemax={label ? 100 : undefined}
      aria-valuenow={label ? safeValue : undefined}
      aria-hidden={label ? undefined : true}
      className={cn(
        "relative h-1.5 w-full overflow-hidden rounded-full bg-forest/10",
        className,
      )}
    >
      <span
        className={cn(
          "progress-fill block h-full rounded-full bg-forest",
          barClassName,
        )}
        style={{
          width: inView ? `${safeValue}%` : "0%",
          transitionDelay: `${delay}ms`,
        }}
      />
    </div>
  );
}
