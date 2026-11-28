import { ArrowUp } from "lucide-react";

import { BrandMark } from "@/components/common/BrandMark";
import { SEASON } from "@/data/books";

const FOOTER_LINKS = [
  { label: "Challenge", href: "#top" },
  { label: "Shelf", href: "#shelf" },
  { label: "Progress", href: "#progress" },
  { label: "Contact", href: "mailto:hello@foxglovelibrary.org" },
];

function scrollToTop() {
  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  window.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" });
}

export function SiteFooter() {
  return (
    <footer id="visit" className="border-t border-line bg-paper">
      <div className="container-editorial py-10 sm:py-12">
        <div className="flex flex-col gap-7 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <BrandMark />
            <p className="mt-3 text-xs text-ink-soft">
              A neighbourhood library for curious minds.
            </p>
          </div>

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap gap-x-6 gap-y-3 text-[0.625rem] font-semibold tracking-[0.14em] text-ink-soft uppercase"
          >
            {FOOTER_LINKS.map((link) => (
              <a
                key={link.label}
                href={link.href}
                className="transition-colors hover:text-forest"
              >
                {link.label}
              </a>
            ))}
          </nav>
        </div>

        <div className="mt-8 flex flex-col gap-3 border-t border-line pt-5 text-[0.625rem] tracking-[0.06em] text-ink-soft uppercase sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {SEASON.year} Foxglove Library. A fictional library, made for
            readers.
          </p>
          <button
            type="button"
            onClick={scrollToTop}
            className="inline-flex items-center gap-1.5 font-medium text-forest transition-colors hover:text-gold-ink"
          >
            Back to top
            <ArrowUp className="size-3.5" />
          </button>
        </div>
      </div>
    </footer>
  );
}
