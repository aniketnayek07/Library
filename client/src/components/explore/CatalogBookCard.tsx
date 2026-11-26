import { useState, type MouseEvent } from "react";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import type { CatalogBook } from "@foxglove/shared";

interface CatalogBookCardProps {
  book: CatalogBook;
  onSelect: (book: CatalogBook, trigger: HTMLElement) => void;
}

export function CatalogBookCard({ book, onSelect }: CatalogBookCardProps) {
  const [coverFailed, setCoverFailed] = useState(false);
  const hasCover = Boolean(book.coverUrl) && !coverFailed;
  const authors =
    book.authors.length > 0 ? book.authors.join(", ") : "Author unknown";
  const subjects = book.subjects.slice(0, 2);

  const selectBook = (event: MouseEvent<HTMLButtonElement>) => {
    onSelect(book, event.currentTarget);
  };

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-[22px] border border-line bg-surface shadow-soft transition-[transform,box-shadow] duration-500 ease-editorial hover:-translate-y-1 hover:shadow-card">
      <div className="p-3">
        <button
          type="button"
          onClick={selectBook}
          aria-label={`View details for ${book.title}`}
          className="relative block aspect-[3/4] w-full overflow-hidden rounded-[16px] bg-paper-deep text-left"
        >
          {hasCover ? (
            <img
              src={book.coverUrl ?? ""}
              alt={`Cover of ${book.title}`}
              loading="lazy"
              onError={() => setCoverFailed(true)}
              className="size-full object-cover transition-transform duration-700 ease-editorial group-hover:scale-[1.015]"
            />
          ) : (
            <img
              src="/covers/placeholder.svg"
              alt={`Placeholder cover for ${book.title}`}
              className="size-full object-cover"
            />
          )}

          <span className="absolute top-4 left-4 inline-flex items-center rounded-full border border-line/80 bg-surface/92 px-2.5 py-1 text-[0.58rem] font-semibold tracking-[0.13em] text-gold-ink uppercase backdrop-blur-sm">
            {book.publicationYear ?? "Open Library"}
          </span>
        </button>
      </div>

      <div className="flex flex-1 flex-col px-5 pt-2 pb-5">
        <p className="eyebrow text-[0.55rem] text-gold-ink">
          {book.publicationYear ? "Catalogue edition" : "Catalogue work"}
        </p>
        <h3 className="mt-2 font-display text-[1.4rem] leading-[1.14] tracking-[-0.02em] text-ink">
          <button
            type="button"
            onClick={selectBook}
            className="text-left transition-colors duration-200 hover:text-forest"
          >
            {book.title}
          </button>
        </h3>
        <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{authors}</p>

        {subjects.length > 0 ? (
          <ul className="mt-4 flex flex-wrap gap-1.5">
            {subjects.map((subject) => (
              <li
                key={subject}
                className="rounded-full border border-line bg-paper/65 px-2.5 py-1 text-[0.58rem] font-medium text-ink-soft"
              >
                {subject}
              </li>
            ))}
          </ul>
        ) : null}

        <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-4">
          <button
            type="button"
            onClick={selectBook}
            className="inline-flex items-center gap-2 text-sm font-medium text-forest transition-colors hover:text-gold-ink"
          >
            View details
            <span className="grid size-8 shrink-0 place-items-center rounded-full border border-line-strong text-forest transition-colors duration-300 group-hover:border-forest group-hover:bg-forest group-hover:text-cream">
              <ArrowRight className="size-3.5" />
            </span>
          </button>

          <a
            href={book.openLibraryUrl}
            target="_blank"
            rel="noreferrer"
            aria-label={`View ${book.title} on Open Library`}
            className="inline-flex items-center gap-1.5 text-[0.625rem] font-semibold tracking-[0.08em] text-ink-soft uppercase transition-colors hover:text-forest"
          >
            Open Library
            <ArrowUpRight className="size-3.5" />
          </a>
        </div>
      </div>
    </article>
  );
}
