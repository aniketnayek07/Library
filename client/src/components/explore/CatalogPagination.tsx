import { ChevronDown, Loader2, RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";

interface CatalogPaginationProps {
  page: number;
  totalPages: number;
  totalResults: number;
  loadedCount: number;
  hasMore: boolean;
  isLoading: boolean;
  error?: string | null;
  onLoadMore: () => void;
  onRetry: () => void;
}

export function CatalogPagination({
  page,
  totalPages,
  totalResults,
  loadedCount,
  hasMore,
  isLoading,
  error,
  onLoadMore,
  onRetry,
}: CatalogPaginationProps) {
  const hasResults = totalResults > 0;

  return (
    <nav
      aria-label="Catalogue pagination"
      className="mt-10 flex flex-col gap-4 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="text-xs leading-relaxed text-ink-soft" aria-live="polite">
        {hasResults
          ? `Showing ${loadedCount.toLocaleString("en-GB")} of ${totalResults.toLocaleString(
              "en-GB",
            )} results · Page ${page} of ${totalPages}`
          : "Pagination will appear when catalogue results arrive."}
      </p>

      <div className="flex flex-wrap items-center gap-3">
        {error ? (
          <>
            <p role="alert" className="max-w-xs text-xs leading-relaxed text-rust">
              {error}
            </p>
            <Button type="button" variant="outline" size="sm" onClick={onRetry}>
              <RotateCcw className="size-4" />
              Try again
            </Button>
          </>
        ) : hasMore ? (
          <Button
            type="button"
            size="sm"
            disabled={isLoading}
            onClick={onLoadMore}
          >
            {isLoading ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Loading more…
              </>
            ) : (
              <>
                Load more books
                <ChevronDown className="size-4" />
              </>
            )}
          </Button>
        ) : hasResults ? (
          <span className="text-[0.625rem] font-semibold tracking-[0.14em] text-ink-soft uppercase">
            All results shown
          </span>
        ) : null}
      </div>
    </nav>
  );
}
