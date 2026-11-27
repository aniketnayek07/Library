import { useCallback, useEffect, useState } from "react";
import type { CatalogBook } from "@foxglove/shared";

import { SectionHeading } from "@/components/common/SectionHeading";
import { CatalogBookDetailsDialog } from "@/components/explore/CatalogBookDetailsDialog";
import { CatalogFilters } from "@/components/explore/CatalogFilters";
import { CatalogGrid } from "@/components/explore/CatalogGrid";
import { CatalogPagination } from "@/components/explore/CatalogPagination";
import { CatalogSearch } from "@/components/explore/CatalogSearch";
import { CatalogSearchFeedback } from "@/components/explore/CatalogSearchFeedback";
import { ExploreDiscover } from "@/components/explore/ExploreDiscover";
import { ExploreHero } from "@/components/explore/ExploreHero";
import { useReadingLog } from "@/context/reading-log-context";
import { filterCatalogBooksAgainstShelf } from "@/lib/book-identity";
import { useCatalogSearch } from "@/hooks/use-catalog-search";

interface SelectedBook {
  book: CatalogBook;
  trigger: HTMLElement;
}

export function ExplorePage() {
  const catalog = useCatalogSearch();
  const { books: shelfBooks } = useReadingLog();
  const visibleBooks = filterCatalogBooksAgainstShelf(
    catalog.books,
    shelfBooks,
  );
  const [selection, setSelection] = useState<SelectedBook | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const handleSelectBook = useCallback(
    (book: CatalogBook, trigger: HTMLElement) => {
      setSelection({ book, trigger });
      setDetailsOpen(true);
    },
    [],
  );

  const handleDetailsOpenChange = useCallback((open: boolean) => {
    setDetailsOpen(open);
  }, []);

  const handleAfterClose = useCallback(() => {
    selection?.trigger.focus();
    setSelection(null);
  }, [selection]);

  const handleViewResults = useCallback(() => {
    const section = document.getElementById("catalogue");
    if (!section) return;

    section.scrollIntoView?.({ behavior: "smooth", block: "start" });
    section
      .querySelector<HTMLElement>("article button")
      ?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = "Explore the Library — Foxglove Library";

    return () => {
      document.title = previousTitle;
    };
  }, []);

  return (
    <>
      <main id="main" tabIndex={-1}>
        <ExploreHero />

      <section
        id="catalogue-search"
        aria-labelledby="catalogue-search-heading"
        className="relative z-10 -mt-10 sm:-mt-12"
      >
        <div className="container-editorial">
          <div className="rounded-[28px] border border-line bg-surface p-5 shadow-card sm:p-7 lg:p-8">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <p className="eyebrow text-gold-ink">The catalogue</p>
                <h2
                  id="catalogue-search-heading"
                  className="mt-2 font-display text-[clamp(1.75rem,2.8vw,2.35rem)] leading-[1.05] tracking-[-0.03em] text-ink"
                >
                  What are you looking for?
                </h2>
              </div>
              <p className="max-w-sm text-sm leading-[1.7] text-ink-soft">
                An initial selection of classics is ready below. Search by
                title, author, or subject, then narrow the shelf by collection.
              </p>
            </div>

            <CatalogSearch
              value={catalog.inputQuery}
              onChange={catalog.setInputQuery}
              onSubmit={catalog.submit}
              feedback={
                <CatalogSearchFeedback
                  status={catalog.status}
                  error={catalog.error}
                  inputQuery={catalog.inputQuery}
                  activeQuery={catalog.activeQuery}
                  category={catalog.category}
                  totalResults={catalog.totalResults}
                  onRetry={catalog.retry}
                  onViewResults={handleViewResults}
                />
              }
            />
            <CatalogFilters
              value={catalog.category}
              onChange={catalog.changeCategory}
            />
          </div>
        </div>
      </section>

      <ExploreDiscover />

      <section
        id="catalogue"
        aria-labelledby="catalogue-heading"
        className="section-shell border-t border-line/70"
      >
        <div className="container-editorial">
          <SectionHeading
            index="02"
            eyebrow="The catalogue"
            titleId="catalogue-heading"
            title={
              <>
                Books waiting
                <br />
                <em className="font-light italic">to be found.</em>
              </>
            }
            note="Search results from Open Library appear here. Nothing is added to your shelf until you choose it."
          />

          <div className="mt-10">
            <CatalogGrid
              books={visibleBooks}
              isLoading={catalog.status === "loading"}
              errorMessage={catalog.books.length === 0 ? catalog.error : null}
              query={catalog.activeQuery}
              category={catalog.category}
              onClear={catalog.clear}
              onRetry={catalog.retry}
              onSelect={handleSelectBook}
            />
          </div>

          <CatalogPagination
            page={catalog.page}
            totalPages={catalog.totalPages}
            totalResults={catalog.totalResults}
            loadedCount={visibleBooks.length}
            hasMore={catalog.hasMore}
            isLoading={catalog.isLoadingMore}
            error={catalog.books.length > 0 ? catalog.loadMoreError : null}
            onLoadMore={catalog.loadMore}
            onRetry={catalog.retry}
          />
        </div>
      </section>
      </main>

      <CatalogBookDetailsDialog
        book={selection?.book ?? null}
        open={detailsOpen}
        onOpenChange={handleDetailsOpenChange}
        onAfterClose={handleAfterClose}
      />
    </>
  );
}
