import { ArrowDown, ArrowRight } from "lucide-react";

import { VideoPlayer } from "@/components/video/VideoPlayer";
import { useReadingLog } from "@/context/reading-log-context";
import { FILM, SEASON } from "@/data/books";
import { countWord } from "@/lib/format";

export function Hero() {
  const { stats } = useReadingLog();

  return (
    <section id="top" aria-labelledby="hero-heading" className="hero-surface">
      <div className="container-editorial relative z-10">
        <div className="grid grid-cols-1 items-start gap-12 pt-12 pb-10 sm:pt-16 lg:grid-cols-[1.04fr_0.96fr] lg:gap-10 lg:pt-20 lg:pb-14">
          <div className="min-w-0 max-w-[640px]">
            <p
              className="eyebrow hero-rise flex items-center gap-3 text-[0.6rem] tracking-[0.14em] text-gold-ink sm:text-[0.6875rem] sm:tracking-[0.18em]"
              style={{ animationDelay: "40ms" }}
            >
              <span className="hero-rule hidden sm:block" />
              {SEASON.name} · {SEASON.year}
            </p>

            <h1
              id="hero-heading"
              className="hero-rise mt-6 text-[clamp(3.05rem,6.2vw,5.3rem)] leading-[0.94] tracking-[-0.04em] text-ink"
              style={{ animationDelay: "110ms" }}
            >
              {countWord(stats.booksTotal)}{" "}
              {stats.booksTotal === 1 ? "book" : "books"}.
              <br />
              One season.
              <br />
              <em className="mt-1 inline-block text-[0.67em] leading-[1.08] font-light tracking-[-0.03em] text-gold-ink italic">
                A shelf of your own.
              </em>
            </h1>

            <p
              className="hero-rise mt-7 max-w-[520px] text-[1.0625rem] leading-[1.75] text-ink-soft"
              style={{ animationDelay: "190ms" }}
            >
              A quiet invitation to read across three shelves this autumn.
              Follow your progress, keep your place, and finish the season with{" "}
              {stats.booksTotal === 1
                ? "one story"
                : `${stats.booksTotal} stories`}{" "}
              that stay with you.
            </p>

            <div
              className="hero-rise mt-8 flex flex-col items-start gap-4 sm:flex-row sm:items-center"
              style={{ animationDelay: "260ms" }}
            >
              <a
                href="#shelf"
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-forest px-6 text-sm font-medium text-cream shadow-[0_14px_32px_-18px_rgba(22,56,44,0.65)] transition-colors hover:bg-forest-soft sm:w-auto"
              >
                Browse the shelf
                <ArrowDown className="size-4" />
              </a>

              <a href="#progress" className="editorial-link group px-1 py-2">
                See your progress
                <span className="grid size-6 place-items-center rounded-full border border-line-strong text-forest transition-colors duration-300 group-hover:border-forest group-hover:bg-forest group-hover:text-cream">
                  <ArrowRight className="size-3" />
                </span>
              </a>
            </div>

            <div
              className="hero-rise mt-10 flex flex-wrap items-center gap-x-3 gap-y-2 text-[0.625rem] font-semibold tracking-[0.16em] text-ink-soft uppercase"
              style={{ animationDelay: "340ms" }}
            >
              <span>
                {stats.booksTotal} {stats.booksTotal === 1 ? "book" : "books"}
              </span>
              <span className="size-1 rounded-full bg-gold" aria-hidden />
              <span>{stats.totalPages.toLocaleString("en-GB")} pages</span>
              <span className="size-1 rounded-full bg-gold" aria-hidden />
              <span>Ends {SEASON.ends}</span>
            </div>
          </div>

          <div
            className="hero-rise relative min-w-0"
            style={{ animationDelay: "220ms" }}
          >
            <div className="overflow-hidden rounded-[26px] border border-forest/20 bg-forest-deep shadow-[0_34px_70px_-38px_rgba(13,40,31,0.7)]">
              <div className="flex items-end justify-between gap-4 border-b border-cream/10 px-5 py-5 sm:px-6">
                <div>
                  <p className="eyebrow text-[0.55rem] text-gold-soft">
                    From the reading room
                  </p>
                  <p className="mt-2 font-display text-[1.65rem] leading-none tracking-[-0.03em] text-cream">
                    A short film
                  </p>
                </div>
                <span className="rounded-full border border-cream/20 px-3 py-1 text-[0.625rem] font-medium tracking-[0.12em] text-cream/70">
                  {FILM.duration}
                </span>
              </div>

              <VideoPlayer
                src={FILM.src}
                poster={FILM.poster}
                illustration={FILM.illustration}
              />

              <p className="border-t border-cream/10 px-5 py-3 text-[0.625rem] tracking-[0.12em] text-cream/60 uppercase">
                Your place is saved automatically.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
