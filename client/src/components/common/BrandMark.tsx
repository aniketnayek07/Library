import { cn } from "@/lib/utils";

interface BrandMarkProps {
  tone?: "dark" | "light";
  className?: string;
}

export function BrandMark({ tone = "dark", className }: BrandMarkProps) {
  return (
    <span className={cn("inline-flex items-center gap-3", className)}>
      <span className="relative grid size-10 shrink-0 place-items-center rounded-full bg-forest shadow-[0_8px_18px_-10px_rgba(13,40,31,0.65)] ring-1 ring-forest/30">
        <svg
          viewBox="0 0 64 64"
          className="size-9"
          aria-hidden="true"
          focusable="false"
        >
          <path
            d="M15 22.5c6-2.6 11.5-1.6 17 2.2v22c-5.5-3.8-11-4.8-17-2.2z"
            fill="#f8f3e7"
          />
          <path
            d="M49 22.5c-6-2.6-11.5-1.6-17 2.2v22c5.5-3.8 11-4.8 17-2.2z"
            fill="#efe4cd"
          />
          <path d="M32 24.7v22" stroke="#c99147" strokeWidth="1.5" />
          <path
            d="M20 29c3-.6 5.6 0 8 1.6M20 34c3-.6 5.6 0 8 1.6M36 30.6c2.4-1.6 5-2.2 8-1.6M36 35.6c2.4-1.6 5-2.2 8-1.6"
            stroke="#16382c"
            strokeWidth="1.1"
            strokeLinecap="round"
            opacity="0.45"
          />
          <circle cx="47.5" cy="16.5" r="2.6" fill="#d9b273" />
        </svg>
      </span>
      <span className="flex min-w-0 flex-col">
        <span
          className={cn(
            "font-display text-[1.4rem] leading-none tracking-[-0.025em]",
            tone === "light" ? "text-cream" : "text-ink",
          )}
        >
          Foxglove
        </span>
        <span
          className={cn(
            "mt-1 font-sans text-[0.5rem] font-semibold uppercase tracking-[0.34em]",
            tone === "light" ? "text-cream/65" : "text-ink-soft",
          )}
        >
          Library
        </span>
      </span>
    </span>
  );
}
