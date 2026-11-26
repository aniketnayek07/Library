import { useEffect, useState } from "react";

import { BrandMark } from "@/components/common/BrandMark";
import { ProgressRing } from "@/components/common/ProgressRing";
import { MobileMenu } from "@/components/layout/MobileMenu";
import { useReadingLog } from "@/context/reading-log-context";
import {
  HOME_SECTION_IDS,
  NAVIGATION_ITEMS,
} from "@/data/navigation";
import { useActiveSection } from "@/hooks/use-active-section";
import { useHashRoute } from "@/hooks/use-hash-route";
import { cn } from "@/lib/utils";

export function SiteHeader() {
  const { stats, status } = useReadingLog();
  const { route } = useHashRoute();
  const [scrolled, setScrolled] = useState(false);
  const activeSection = useActiveSection(HOME_SECTION_IDS);
  const activeId = route === "explore" ? "explore" : activeSection;
  const readingProgress =
    status === "ready" ? stats.overallPercent : null;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "sticky top-0 z-40 border-b transition-[background-color,border-color,box-shadow,backdrop-filter] duration-300",
        scrolled
          ? "border-line/80 bg-paper/90 shadow-[0_14px_36px_-30px_rgba(23,42,33,0.45)] backdrop-blur-xl"
          : "border-transparent bg-transparent",
      )}
    >
      <div className="container-editorial flex h-[76px] items-center justify-between gap-6">
        <a
          href="#top"
          aria-label="Foxglove Library — home"
          className="shrink-0 rounded-sm"
        >
          <BrandMark />
        </a>

        <nav
          aria-label="Main navigation"
          className="hidden items-center gap-7 lg:flex"
        >
          {NAVIGATION_ITEMS.map((link) => {
            const isActive = activeId === link.id;
            return (
              <a
                key={link.href}
                href={link.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "relative py-2 text-[0.65rem] font-semibold tracking-[0.14em] uppercase transition-colors duration-200",
                  isActive
                    ? "text-forest"
                    : "text-ink-soft hover:text-forest",
                )}
              >
                {link.label}
                <span
                  className={cn(
                    "absolute -bottom-0.5 left-1/2 size-1 -translate-x-1/2 rounded-full bg-gold transition-opacity duration-200",
                    isActive ? "opacity-100" : "opacity-0",
                  )}
                  aria-hidden="true"
                />
              </a>
            );
          })}
        </nav>

        <div className="flex items-center gap-3">
          {readingProgress !== null ? (
            <a
              href="#progress"
              className="group hidden items-center gap-3 rounded-full border border-line-strong/80 bg-surface/50 py-1.5 pr-4 pl-2 transition-colors duration-300 hover:border-forest/30 hover:bg-surface lg:inline-flex"
            >
              <ProgressRing
                value={readingProgress}
                size={28}
                strokeWidth={9}
                showLabel={false}
                trackClassName="text-forest/10"
                barClassName="text-gold"
                label={`${readingProgress}% of the challenge complete`}
              />
              <span className="text-[0.6rem] font-semibold tracking-[0.13em] text-forest uppercase">
                My reading log
              </span>
              <span className="font-display text-[0.95rem] text-gold-ink">
                {readingProgress}%
              </span>
            </a>
          ) : null}

          <MobileMenu progress={readingProgress} activeId={activeId} />
        </div>
      </div>
    </header>
  );
}
