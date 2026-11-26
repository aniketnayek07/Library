import { ArrowDown, BookOpenText, Sparkles } from "lucide-react";

export function ExploreHero() {
  return (
    <section
      id="explore"
      aria-labelledby="explore-heading"
      className="hero-surface"
    >
      <div className="container-editorial relative z-10">
        <div className="grid items-center gap-10 pt-14 pb-24 sm:pt-20 sm:pb-28 lg:grid-cols-[1.06fr_0.94fr] lg:gap-16 lg:pt-24 lg:pb-32">
          <div className="max-w-[660px]">
            <p
              className="eyebrow hero-rise flex items-center gap-3 text-[0.6rem] tracking-[0.14em] text-gold-ink sm:text-[0.6875rem] sm:tracking-[0.18em]"
              style={{ animationDelay: "40ms" }}
            >
              <span className="hero-rule hidden sm:block" />
              Explore the library · Open Library
            </p>

            <h1
              id="explore-heading"
              className="hero-rise mt-6 text-[clamp(3rem,6vw,5.15rem)] leading-[0.95] tracking-[-0.04em] text-ink"
              style={{ animationDelay: "110ms" }}
            >
              A wider library,
              <br />
              just past
              <br />
              <em className="mt-1 inline-block text-[0.67em] leading-[1.08] font-light tracking-[-0.03em] text-gold-ink italic">
                the shelf.
              </em>
            </h1>

            <p
              className="hero-rise mt-7 max-w-[540px] text-[1.0625rem] leading-[1.75] text-ink-soft"
              style={{ animationDelay: "190ms" }}
            >
              Search beyond the books of the season. The open catalogue is a
              place to follow a curiosity, meet an unfamiliar author, and find
              the book you did not know you were looking for.
            </p>

            <div
              className="hero-rise mt-8 flex flex-wrap items-center gap-x-4 gap-y-3"
              style={{ animationDelay: "260ms" }}
            >
              <a href="#catalogue-search" className="editorial-link group px-1 py-2">
                Search the catalogue
                <span className="grid size-6 place-items-center rounded-full border border-line-strong text-forest transition-colors duration-300 group-hover:border-forest group-hover:bg-forest group-hover:text-cream">
                  <ArrowDown className="size-3" />
                </span>
              </a>
            </div>

            <div
              className="hero-rise mt-10 flex flex-wrap items-center gap-x-3 gap-y-2 text-[0.625rem] font-semibold tracking-[0.16em] text-ink-soft uppercase"
              style={{ animationDelay: "340ms" }}
            >
              <span>Open Library catalogue</span>
              <span className="size-1 rounded-full bg-gold" aria-hidden />
              <span>Fiction</span>
              <span className="size-1 rounded-full bg-gold" aria-hidden />
              <span>Nonfiction</span>
            </div>
          </div>

          <aside
            className="forest-panel hero-rise px-6 py-7 sm:px-8 sm:py-9 lg:px-10 lg:py-11"
            style={{ animationDelay: "220ms" }}
          >
            <div className="relative z-10">
              <div className="flex items-center justify-between gap-4">
                <p className="eyebrow text-[0.55rem] text-cream/60">
                  A note from the reading room
                </p>
                <BookOpenText className="size-5 text-gold-soft" />
              </div>

              <blockquote className="mt-8 font-display text-[clamp(1.75rem,2.8vw,2.45rem)] leading-[1.13] tracking-[-0.025em] text-cream">
                “A library is not only the books you know. It is the ones you
                have not met yet.”
              </blockquote>

              <div className="mt-10 flex items-end justify-between gap-4 border-t border-cream/12 pt-5">
                <div>
                  <p className="font-display text-lg leading-none text-gold-soft italic">
                    Mara Ellison
                  </p>
                  <p className="eyebrow mt-2 text-[0.5rem] text-cream/55">
                    Head Librarian · Foxglove Library
                  </p>
                </div>
                <Sparkles className="size-5 text-gold-soft/80" />
              </div>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
