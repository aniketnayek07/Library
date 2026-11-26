import { ArrowUp, ArrowUpRight } from "lucide-react";

import { BrandMark } from "@/components/common/BrandMark";
import { NewsletterForm } from "@/components/layout/NewsletterForm";
import { SEASON } from "@/data/books";

const EXPLORE_LINKS = [
  { label: "The challenge", href: "#progress" },
  { label: "The shelf", href: "#shelf" },
  { label: "Explore the library", href: "#explore" },
  { label: "Reading room", href: "#reading-room" },
  { label: "Events & clubs", href: "#reading-room" },
];

const SOCIAL_LINKS = [
  { label: "Instagram", href: "https://www.instagram.com/" },
  { label: "Substack", href: "https://substack.com/" },
  { label: "Goodreads", href: "https://www.goodreads.com/" },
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
      <div className="container-editorial pt-16 pb-12 sm:pt-20">
        <div className="grid gap-12 lg:grid-cols-[1.02fr_0.98fr] lg:gap-16">
          <div>
            <BrandMark />
            <h2 className="mt-8 max-w-[520px] text-[clamp(2.75rem,5vw,4.2rem)] leading-[1.01] tracking-[-0.04em] text-ink">
              Until the next
              <br />
              <em className="font-light italic">chapter.</em>
            </h2>
            <p className="mt-6 max-w-md text-sm leading-[1.75] text-ink-soft">
              Foxglove is a neighbourhood library for curious minds: a warm
              room, a long table, and a shelf that always has something new.
              Come in from the weather.
            </p>

            <div className="mt-8 space-y-2 text-sm text-ink-soft">
              <p className="font-medium text-forest">
                14 Fern Row, London E2
              </p>
              <p>Tuesday–Saturday · 9am–7pm</p>
              <p>Sunday · 11am–5pm · Closed Mondays</p>
              <a
                href="mailto:hello@foxglovelibrary.org"
                className="editorial-link mt-4"
              >
                hello@foxglovelibrary.org
              </a>
            </div>
          </div>

          <div className="lg:border-l lg:border-line lg:pl-12">
            <NewsletterForm />

            <div className="mt-10 grid gap-8 border-t border-line pt-8 sm:grid-cols-2">
              <div>
                <h3 className="eyebrow text-ink-soft">Explore</h3>
                <ul className="mt-4 space-y-3">
                  {EXPLORE_LINKS.map((link) => (
                    <li key={link.label}>
                      <a
                        href={link.href}
                        className="text-sm text-ink-soft transition-colors hover:text-forest"
                      >
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h3 className="eyebrow text-ink-soft">Visit</h3>
                <ul className="mt-4 space-y-3 text-sm text-ink-soft">
                  <li>Borrow a book</li>
                  <li>Join a reading circle</li>
                  <li>Ask about the challenge</li>
                  <li>
                    <a
                      href="mailto:hello@foxglovelibrary.org"
                      className="transition-colors hover:text-forest"
                    >
                      Say hello
                    </a>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-6 border-t border-line pt-7 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            {SOCIAL_LINKS.map((link) => (
              <a
                key={link.label}
                href={link.href}
                target="_blank"
                rel="noreferrer"
                className="group inline-flex items-center gap-1 text-xs font-medium text-ink-soft transition-colors hover:text-forest"
              >
                {link.label}
                <ArrowUpRight className="size-3 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </a>
            ))}
          </div>

          <div className="flex items-center gap-6 text-xs text-ink-soft">
            <a href="#top" className="transition-colors hover:text-forest">
              Privacy
            </a>
            <a href="#top" className="transition-colors hover:text-forest">
              Accessibility
            </a>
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
      </div>

      <div className="overflow-hidden px-2" aria-hidden="true">
        <div className="footer-wordmark" />
      </div>

      <div className="border-t border-line">
        <div className="container-editorial flex flex-col gap-2 py-5 text-[0.625rem] tracking-[0.08em] text-ink-soft uppercase sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {SEASON.year} Foxglove Library. A fictional library, made for
            readers.
          </p>
          <p>Autumn Reading Challenge · {SEASON.year}</p>
        </div>
      </div>
    </footer>
  );
}
