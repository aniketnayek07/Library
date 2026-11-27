import { useEffect, useState } from "react";
import { ArrowRight, ArrowUpRight } from "lucide-react";

import { ProgressBar } from "@/components/common/ProgressBar";
import { useReadingLog } from "@/context/reading-log-context";
import { useReadingLogDialog } from "@/context/reading-log-dialog-context";
import {
  formatFinishDate,
  getBookProgress,
  getBookStatus,
  getStatusLabel,
} from "@/lib/reading-log";
import { cn } from "@/lib/utils";
import type { Book } from "@/types/reading";

interface BookCardProps {
  book: Book;
  highlighted?: boolean;
}

export function BookCard({ book, highlighted = false }: BookCardProps) {
  const { log } = useReadingLog();
  const { openReadingLog } = useReadingLogDialog();
  const [coverFailed, setCoverFailed] = useState(false);

  useEffect(() => {
    setCoverFailed(false);
  }, [book.cover]);

  const stored = log[book.id];
  const page = stored?.page ?? 0;
  const progress = getBookProgress(book, page);
  const status = getBookStatus(book, page);
  const statusLabel = getStatusLabel(book, page);
  const finishedDate = formatFinishDate(stored?.finishedOn ?? null);
  const isFinished = status === "finished";

  const actionLabel = isFinished
    ? "Revisit this book"
    : status === "not-started"
      ? "Start reading"
      : "Continue reading";

  return (
    <article
      aria-labelledby={`${book.id}-title`}
      data-highlighted={highlighted || undefined}
      className={cn(
        "group flex h-full flex-col rounded-[22px] border border-line bg-surface p-3 shadow-soft transition-[transform,box-shadow,border-color] duration-500 ease-editorial hover:-translate-y-1 hover:shadow-card",
        highlighted &&
          "border-gold/70 shadow-[0_0_0_3px_rgba(201,145,71,0.16),0_18px_36px_-24px_rgba(23,42,33,0.45)]",
      )}
    >
      <div className="relative">
        <button
          type="button"
          onClick={(event) =>
            openReadingLog(book.id, event.currentTarget)
          }
          className="block w-full overflow-hidden rounded-[16px] p-3 focus-visible:outline-offset-3"
          style={{ backgroundColor: book.coverTint }}
          aria-label={`Open the reading log for ${book.title}`}
        >
          <img
            src={coverFailed ? "/covers/placeholder.svg" : book.cover}
            alt={
              coverFailed
                ? `Placeholder cover for ${book.title} by ${book.author}`
                : `Cover of ${book.title} by ${book.author}`
            }
            className="aspect-[2/3] w-full rounded-[9px] object-cover shadow-[0_18px_32px_-20px_rgba(23,42,33,0.5)] transition-transform duration-700 ease-editorial group-hover:scale-[1.015]"
            loading="lazy"
            decoding="async"
            onError={() => setCoverFailed(true)}
          />
        </button>

        <span
          className={cn(
            "pointer-events-none absolute top-5 left-5 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.6rem] font-semibold uppercase tracking-[0.13em] backdrop-blur-sm",
            isFinished &&
              "border-forest/20 bg-forest text-cream shadow-sm",
            !isFinished &&
              statusLabel === "Just started" &&
              "border-line bg-surface/92 text-ink-soft",
            !isFinished &&
              statusLabel !== "Just started" &&
              "border-gold/35 bg-[#fbf1dc]/95 text-gold-ink",
          )}
        >
          <span
            className={cn(
              "size-1.5 rounded-full",
              isFinished ? "bg-gold-soft" : "bg-current",
            )}
          />
          {statusLabel}
        </span>
      </div>

      <div className="flex flex-1 flex-col px-2 pt-5 pb-2">
        <div className="flex items-center justify-between gap-3 text-[0.6rem] font-semibold tracking-[0.16em] text-ink-soft uppercase">
          <span>{book.category === "fiction" ? "Fiction" : "Nonfiction"}</span>
          <span>
            {isFinished
              ? `Finished ${finishedDate ?? ""}`
              : book.pages === null
                ? "Page count unavailable"
                : `${book.pages} pages`}
          </span>
        </div>

        <h4
          id={`${book.id}-title`}
          className="mt-2.5 font-display text-[1.45rem] leading-[1.15] tracking-[-0.02em] text-ink"
        >
          {book.title}
        </h4>
        <p className="mt-1 text-sm text-ink-soft">{book.author}</p>

        <div className="mt-5">
          <div className="flex items-center justify-between gap-3 text-xs text-ink-soft">
            <span>
              {book.pages === null
                ? "Progress unavailable"
                : isFinished
                  ? `All ${book.pages} pages read`
                  : page === 0
                    ? "Ready to begin"
                    : `Page ${page} of ${book.pages}`}
            </span>
            <span className="font-medium text-forest">
              {progress.percentage === null
                ? "—"
                : `${progress.percentage}%`}
            </span>
          </div>
          {progress.percentage === null ? (
            <p className="mt-2.5 text-[0.7rem] leading-relaxed text-ink-soft">
              Open Library has not provided a verified page count for this
              edition yet.
            </p>
          ) : (
            <ProgressBar
              value={progress.percentage}
              className="mt-2.5"
              barClassName={isFinished ? "bg-gold" : "bg-forest"}
            />
          )}
        </div>

        <button
          type="button"
          onClick={(event) =>
            openReadingLog(book.id, event.currentTarget)
          }
          className="mt-auto flex w-full items-center justify-between border-t border-line pt-4 text-left text-sm font-medium text-forest"
        >
          <span>{actionLabel}</span>
          <span className="grid size-8 place-items-center rounded-full border border-line-strong text-forest transition-colors duration-300 group-hover:border-forest group-hover:bg-forest group-hover:text-cream">
            {isFinished ? (
              <ArrowUpRight className="size-3.5" />
            ) : (
              <ArrowRight className="size-3.5" />
            )}
          </span>
        </button>
      </div>
    </article>
  );
}
