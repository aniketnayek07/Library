import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight, LibraryBig } from "lucide-react";

import { ShelfBook } from "@/components/books/ShelfBook";
import { useReadingLog } from "@/context/reading-log-context";
import { groupShelfBooks } from "@/lib/shelf";
import type { Book, ShelfSection } from "@/types/reading";

interface BookshelfProps {
  className?: string;
}

interface CompartmentCopy {
  label: string;
  description: string;
  supporting: string;
  emptyTitle: string;
  emptyNote: string;
}

const COMPARTMENT_COPY: Record<ShelfSection, CompartmentCopy> = {
  fiction: {
    label: "Fiction",
    description: "Novels and stories to lose yourself in.",
    supporting:
      "Adventure, mischief, and a garden with a secret. Doors into another world.",
    emptyTitle: "The fiction shelf is waiting.",
    emptyNote: "Find a story in the catalogue and add it to your shelf.",
  },
  nonfiction: {
    label: "Non-Fiction",
    description: "True lives, wide horizons.",
    supporting:
      "A memoir, a diary, and a journey through the cosmos. Ways of seeing.",
    emptyTitle: "The non-fiction shelf is waiting.",
    emptyNote: "Find a true story in the catalogue and add it to your shelf.",
  },
  finished: {
    label: "Finished",
    description: "Books you have read from the first page to the last.",
    supporting:
      "A quiet record of completion. These books keep their place on the shelf.",
    emptyTitle: "No finished books yet.",
    emptyNote: "Finish a book and it will be kept here.",
  },
};

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true
  );
}

function scrollBehavior(): ScrollBehavior {
  return prefersReducedMotion() ? "auto" : "smooth";
}

function getShelfRowSize() {
  if (typeof window === "undefined") return 16;
  if (window.matchMedia?.("(max-width: 639px)").matches) return 5;
  if (window.matchMedia?.("(max-width: 1023px)").matches) return 11;
  return 16;
}

function useShelfRowSize() {
  const [rowSize, setRowSize] = useState(getShelfRowSize);

  useEffect(() => {
    const update = () => setRowSize(getShelfRowSize());
    const mobile = window.matchMedia?.("(max-width: 639px)");
    const tablet = window.matchMedia?.("(max-width: 1023px)");

    window.addEventListener("resize", update);
    mobile?.addEventListener?.("change", update);
    tablet?.addEventListener?.("change", update);

    return () => {
      window.removeEventListener("resize", update);
      mobile?.removeEventListener?.("change", update);
      tablet?.removeEventListener?.("change", update);
    };
  }, []);

  return rowSize;
}

function chunkBooks<T>(items: readonly T[], size: number): T[][] {
  const rows: T[][] = [];

  for (let index = 0; index < items.length; index += size) {
    rows.push(items.slice(index, index + size));
  }

  return rows;
}

function EmptyCompartment({ category }: { category: ShelfSection }) {
  const copy = COMPARTMENT_COPY[category];

  return (
    <div className="bookshelf-empty" role="status">
      <span className="bookshelf-empty__mark" aria-hidden="true">
        <LibraryBig className="size-5" />
      </span>
      <div>
        <p className="font-display text-lg leading-tight text-cream">
          {copy.emptyTitle}
        </p>
        <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-cream/65">
          {copy.emptyNote}
        </p>
      </div>
      <a href="#explore" className="bookshelf-empty__link">
        Explore the catalogue
        <ArrowUpRight className="size-3.5" aria-hidden="true" />
      </a>
    </div>
  );
}

interface CompartmentProps {
  category: ShelfSection;
  index: string;
  books: Book[];
  readCount?: number;
  totalCount?: number;
  highlightBookId: string | null;
  onHighlightHandled: () => void;
}

function BookshelfCompartment({
  category,
  index,
  books,
  readCount,
  totalCount,
  highlightBookId,
  onHighlightHandled,
}: CompartmentProps) {
  const copy = COMPARTMENT_COPY[category];
  const rowRef = useRef<HTMLDivElement>(null);
  const highlightTimerRef = useRef<number | null>(null);
  const handledHighlightRef = useRef<string | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const rowSize = useShelfRowSize();
  const rows = chunkBooks(books, rowSize);

  const totalPages = books.reduce(
    (total, book) => total + (book.pages ?? 0),
    0,
  );
  const hasUnknownPages = books.some((book) => book.pages === null);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!highlightBookId) {
      handledHighlightRef.current = null;
      return;
    }

    if (handledHighlightRef.current === highlightBookId) return;

    const row = rowRef.current;
    if (!row) return;

    const match = [
      ...row.querySelectorAll<HTMLElement>("[data-book-id]"),
    ].find((element) => element.dataset.bookId === highlightBookId);

    if (!match) return;

    handledHighlightRef.current = highlightBookId;
    setHighlightedId(highlightBookId);
    onHighlightHandled();

    match.scrollIntoView?.({
      block: "nearest",
      inline: "center",
      behavior: scrollBehavior(),
    });

    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
    }

    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedId((current) =>
        current === highlightBookId ? null : current,
      );
    }, 4_500);
  }, [books, highlightBookId, onHighlightHandled]);

  return (
    <section
      id={category}
      aria-labelledby={`${category}-heading`}
      className="bookshelf-compartment"
      data-testid={`bookshelf-compartment-${category}`}
    >
      <div className="bookshelf-compartment__header">
        <div className="min-w-0">
          <div className="flex items-center gap-3">
            <span className="bookshelf-compartment__number">{index}</span>
            <span className="eyebrow text-gold-soft">Collection</span>
          </div>
          <h3
            id={`${category}-heading`}
            className="mt-2 font-display text-[clamp(1.7rem,3vw,2.25rem)] leading-none tracking-[-0.03em] text-cream"
          >
            {copy.label}
          </h3>
          <p className="mt-2 max-w-md text-xs leading-relaxed text-cream/65">
            {copy.description}
          </p>
        </div>

        <div className="bookshelf-plaque">
          <span>
            {readCount !== undefined && totalCount !== undefined
              ? `${readCount} of ${totalCount} read`
              : `${books.length} finished`}
          </span>
          <span aria-hidden="true">·</span>
          <span>{totalPages.toLocaleString("en-GB")} pages</span>
          {hasUnknownPages ? (
            <span className="text-cream/50">some counts pending</span>
          ) : null}
        </div>
      </div>

      <div
        ref={rowRef}
        className="bookshelf-books"
        data-testid={`bookshelf-books-${category}`}
      >
        {rows.length === 0 ? (
          <div className="bookshelf-shelf-row">
            <EmptyCompartment category={category} />
            <div className="bookshelf-shelf-board" aria-hidden="true" />
          </div>
        ) : (
          rows.map((row, rowIndex) => (
            <div
              className="bookshelf-shelf-row"
              key={`${category}-row-${rowIndex}`}
            >
              <ul
                className="bookshelf-book-row"
                aria-label={`${copy.label} books${
                  rows.length > 1 ? `, row ${rowIndex + 1}` : ""
                }`}
              >
                {row.map((book, bookIndex) => (
                  <ShelfBook
                    key={book.id}
                    book={book}
                    index={rowIndex * rowSize + bookIndex}
                    highlighted={highlightedId === book.id}
                  />
                ))}
              </ul>
              <div className="bookshelf-shelf-board" aria-hidden="true" />
            </div>
          ))
        )}
      </div>

      <p className="bookshelf-compartment__note">{copy.supporting}</p>
    </section>
  );
}

export function Bookshelf({ className }: BookshelfProps) {
  const {
    books: allBooks,
    log,
    recentlyAddedBookId,
    acknowledgeRecentlyAdded,
  } = useReadingLog();
  const grouped = useMemo(
    () => groupShelfBooks(allBooks, log),
    [allBooks, log],
  );

  return (
    <div className={className ? `bookshelf-scene ${className}` : "bookshelf-scene"}>
      <div className="bookshelf-frame" data-testid="bookshelf-frame">
        <div className="bookshelf-cornice" aria-hidden="true" />

        <div className="bookshelf-body">
          <div className="bookshelf-pillar bookshelf-pillar--left" aria-hidden="true" />

          <div className="bookshelf-interior">
            <BookshelfCompartment
              category="fiction"
              index="01"
              books={grouped.fiction}
              readCount={grouped.counts.fiction.read}
              totalCount={grouped.counts.fiction.total}
              highlightBookId={recentlyAddedBookId}
              onHighlightHandled={acknowledgeRecentlyAdded}
            />
            <div className="bookshelf-divider" aria-hidden="true" />
            <BookshelfCompartment
              category="nonfiction"
              index="02"
              books={grouped.nonfiction}
              readCount={grouped.counts.nonfiction.read}
              totalCount={grouped.counts.nonfiction.total}
              highlightBookId={recentlyAddedBookId}
              onHighlightHandled={acknowledgeRecentlyAdded}
            />
            <div className="bookshelf-divider" aria-hidden="true" />
            <BookshelfCompartment
              category="finished"
              index="03"
              books={grouped.finished}
              highlightBookId={recentlyAddedBookId}
              onHighlightHandled={acknowledgeRecentlyAdded}
            />
          </div>

          <div className="bookshelf-pillar bookshelf-pillar--right" aria-hidden="true" />
        </div>

        <div className="bookshelf-plinth" aria-hidden="true" />
      </div>
    </div>
  );
}
