import { ArrowDown, ArrowRight, ArrowUpRight } from "lucide-react";

import { ProgressBar } from "@/components/common/ProgressBar";
import { RotatingSeal } from "@/components/common/RotatingSeal";
import { Button } from "@/components/ui/button";
import { useReadingLog } from "@/context/reading-log-context";
import { useReadingLogDialog } from "@/context/reading-log-dialog-context";
import { SEASON } from "@/data/books";
import { countWord } from "@/lib/format";
import { getBookProgress } from "@/lib/reading-log";

export function Hero() {
  const { books, currentBook, log, stats } = useReadingLog();
  const { openReadingLog } = useReadingLogDialog();

  if (!currentBook) {
    return (
      <section id="top" aria-labelledby="hero-heading" className="hero-surface">
        <div className="container-editorial relative z-10">
          <div className="grid items-center gap-14 pt-14 pb-20 sm:pt-20 lg:grid-cols-[1.04fr_0.96fr] lg:gap-6 lg:pt-24 lg:pb-28">
            <div className="max-w-[640px]">
              <p className="eyebrow flex items-center gap-3 text-[0.6rem] tracking-[0.14em] text-gold-ink sm:text-[0.6875rem] sm:tracking-[0.18em]">
                <span className="hero-rule hidden sm:block" />
                {SEASON.name} · {SEASON.year}
              </p>
              <h1
                id="hero-heading"
                className="mt-6 text-[clamp(3.05rem,6.2vw,5.3rem)] leading-[0.94] tracking-[-0.04em] text-ink"
              >
                A shelf
                <br />
                waiting for
                <br />
                <em className="mt-1 inline-block text-[0.67em] leading-[1.08] font-light tracking-[-0.03em] text-gold-ink italic">
                  its first book.
                </em>
              </h1>
              <p className="mt-7 max-w-[520px] text-[1.0625rem] leading-[1.75] text-ink-soft">
                Your reading log is ready. Once a book joins the shelf, its pages
                and progress will appear here.
              </p>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const currentPage = log[currentBook.id]?.page ?? 0;
  const currentProgress = getBookProgress(currentBook, currentPage);
  const allFinished =
    stats.booksTotal > 0 && stats.booksFinished === stats.booksTotal;
  const backCovers = books
    .filter((book) => book.id !== currentBook.id)
    .slice(0, 2);

  return (
    <section id="top" aria-labelledby="hero-heading" className="hero-surface">
      <div className="container-editorial relative z-10">
        <div className="grid items-center gap-14 pt-14 pb-20 sm:pt-20 lg:grid-cols-[1.04fr_0.96fr] lg:gap-6 lg:pt-24 lg:pb-28">
          <div className="max-w-[640px]">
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
              A quiet invitation to read across two shelves this autumn. Follow
              your progress, keep your place, and finish the season with{" "}
              {stats.booksTotal === 1
                ? "one story"
                : `${stats.booksTotal} stories`}{" "}
              that stay with you.
            </p>

            <div
              className="hero-rise mt-8 flex flex-col items-start gap-4 sm:flex-row sm:items-center"
              style={{ animationDelay: "260ms" }}
            >
              <Button
                size="lg"
                onClick={(event) =>
                  openReadingLog(currentBook.id, event.currentTarget)
                }
                className="h-12 w-full px-6 sm:w-auto"
              >
                {allFinished ? "Open your reading log" : "Continue reading"}
                <ArrowRight className="size-4 transition-transform duration-300 group-hover/button:translate-x-0.5" />
              </Button>

              <a href="#shelf" className="editorial-link group px-1 py-2">
                Explore the shelf
                <span className="grid size-6 place-items-center rounded-full border border-line-strong text-forest transition-colors duration-300 group-hover:border-forest group-hover:bg-forest group-hover:text-cream">
                  <ArrowDown className="size-3" />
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
            className="hero-rise relative lg:pl-4"
            style={{ animationDelay: "220ms" }}
          >
            <div className="cover-stage">
              {backCovers.map((book, index) => (
                <div
                  key={book.id}
                  className={
                    index === 0
                      ? "cover-book cover-back-left"
                      : "cover-book cover-back-right"
                  }
                  aria-hidden="true"
                >
                  <img src={book.cover} alt="" loading="eager" />
                </div>
              ))}

              <div className="cover-book cover-front">
                <img
                  src={currentBook.cover}
                  alt={`Cover of ${currentBook.title} by ${currentBook.author}`}
                  loading="eager"
                />
              </div>

              <div className="cover-shadow" aria-hidden="true" />

              <button
                type="button"
                onClick={(event) =>
                  openReadingLog(currentBook.id, event.currentTarget)
                }
                className="current-read-card group"
              >
                <span className="flex items-center justify-between gap-4">
                  <span className="eyebrow text-ink-soft">
                    {allFinished ? "Season complete" : "Currently reading"}
                  </span>
                  <span className="grid size-7 place-items-center rounded-full border border-line-strong text-forest transition-colors duration-300 group-hover:border-forest group-hover:bg-forest group-hover:text-cream">
                    <ArrowUpRight className="size-3.5" />
                  </span>
                </span>

                <span className="mt-2.5 block font-display text-[1.4rem] leading-tight tracking-[-0.02em] text-ink">
                  {currentBook.title}
                </span>
                <span className="mt-0.5 block text-xs text-ink-soft">
                  {currentBook.author}
                </span>

                <span className="mt-3.5 flex items-center justify-between text-[0.7rem] text-ink-soft">
                  <span>
                    {currentBook.pages === null
                      ? "Page count unavailable"
                      : `Page ${currentProgress.page} of ${currentBook.pages}`}
                  </span>
                  <span className="font-medium text-forest">
                    {currentProgress.percentage === null
                      ? "—"
                      : `${currentProgress.percentage}%`}
                  </span>
                </span>
                <ProgressBar
                  value={currentProgress.percentage ?? 0}
                  className="mt-2 h-1 bg-forest/10"
                  barClassName="bg-gold"
                />
                <span className="mt-2.5 block text-[0.625rem] tracking-[0.04em] text-ink-soft">
                  {allFinished
                    ? `${stats.booksTotal} ${
                        stats.booksTotal === 1 ? "book" : "books"
                      }, one beautiful season.`
                    : currentProgress.pagesLeft === null
                      ? "Waiting for a verified page count from Open Library."
                      : `${currentProgress.pagesLeft} pages left in this chapter.`}
                </span>
              </button>

              <RotatingSeal className="rotating-seal" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
