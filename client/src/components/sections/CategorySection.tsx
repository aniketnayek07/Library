import { BookCarousel } from "@/components/books/BookCarousel";
import { useReadingLog } from "@/context/reading-log-context";
import type { Category } from "@/types/reading";

interface CategorySectionProps {
  category: Category;
  index: string;
}

const COPY: Record<
  Category,
  { description: string; supporting: string }
> = {
  fiction: {
    description: "Novels and stories to lose yourself in.",
    supporting:
      "Adventure, mischief, and a garden with a secret. Doors into another world.",
  },
  nonfiction: {
    description: "True lives, wide horizons.",
    supporting:
      "A memoir, a diary, and a journey through the cosmos. Ways of seeing.",
  },
};

export function CategorySection({ category, index }: CategorySectionProps) {
  const {
    books: allBooks,
    recentlyAddedBookId,
    acknowledgeRecentlyAdded,
  } = useReadingLog();
  const books = allBooks.filter((book) => book.category === category);
  const totalPages = books.reduce(
    (total, book) => total + (book.pages ?? 0),
    0,
  );
  const hasUnknownPages = books.some((book) => book.pages === null);
  const copy = COPY[category];

  return (
    <section id={category} aria-labelledby={`${category}-heading`}>
      <div className="border-t border-line-strong/70 pt-7">
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="flex items-center gap-3">
              <span className="grid size-8 place-items-center rounded-full border border-line-strong font-display text-sm text-gold-ink">
                {index}
              </span>
              <span className="eyebrow text-ink-soft">Collection</span>
            </div>
            <h3
              id={`${category}-heading`}
              className="mt-4 text-[clamp(2rem,3.2vw,2.7rem)] leading-none tracking-[-0.03em] text-ink"
            >
              {category === "fiction" ? "Fiction" : "Nonfiction"}
            </h3>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-ink-soft">
              {copy.description}
            </p>
          </div>

          <div className="flex items-center gap-4 text-[0.625rem] font-semibold tracking-[0.16em] text-ink-soft uppercase">
            <span className="hidden h-px w-10 bg-line-strong sm:block" />
            <span>
              {books.length} {books.length === 1 ? "book" : "books"} ·{" "}
              {totalPages.toLocaleString("en-GB")} pages
              {hasUnknownPages ? " known" : ""}
            </span>
          </div>
        </div>
      </div>

      <BookCarousel
        books={books}
        category={category}
        label={category === "fiction" ? "Fiction" : "Nonfiction"}
        highlightBookId={recentlyAddedBookId}
        onHighlightHandled={acknowledgeRecentlyAdded}
      />

      <p className="mt-7 max-w-xl text-xs leading-relaxed text-ink-soft">
        {copy.supporting}
      </p>
    </section>
  );
}
