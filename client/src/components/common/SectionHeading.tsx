import type { ReactNode } from "react";

import { Reveal } from "@/components/common/Reveal";
import { cn } from "@/lib/utils";

interface SectionHeadingProps {
  index: string;
  eyebrow: string;
  title: ReactNode;
  titleId?: string;
  note?: ReactNode;
  className?: string;
}

export function SectionHeading({
  index,
  eyebrow,
  title,
  titleId,
  note,
  className,
}: SectionHeadingProps) {
  return (
    <Reveal>
      <div
        className={cn(
          "grid gap-8 lg:grid-cols-[minmax(0,1fr)_318px] lg:items-end lg:gap-16",
          className,
        )}
      >
        <div>
          <p className="eyebrow flex items-center gap-3 text-gold-ink">
            <span className="hero-rule" />
            {index} — {eyebrow}
          </p>
          <h2
            id={titleId}
            className="mt-5 text-[clamp(2.25rem,3.9vw,3.35rem)] leading-[1.04] tracking-[-0.03em] text-ink"
          >
            {title}
          </h2>
        </div>

        {note ? (
          <div className="border-t border-line pt-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
            <p className="max-w-[310px] text-sm leading-[1.7] text-ink-soft">
              {note}
            </p>
          </div>
        ) : null}
      </div>
    </Reveal>
  );
}
