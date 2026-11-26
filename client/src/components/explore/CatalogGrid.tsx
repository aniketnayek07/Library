import type { CatalogBook } from "@foxglove/shared";

import { CatalogBookCard } from "@/components/explore/CatalogBookCard";
import { CatalogEmptyState } from "@/components/explore/CatalogEmptyState";
import type { CatalogCategory } from "@/components/explore/CatalogFilters";
import { CatalogSkeleton } from "@/components/explore/CatalogSkeleton";
import { Reveal } from "@/components/common/Reveal";

interface CatalogGridProps {
  books: CatalogBook[];
  isLoading: boolean;
  errorMessage?: string | null;
  query: string;
  category: CatalogCategory;
  onClear: () => void;
  onRetry?: () => void;
  onSelect: (book: CatalogBook, trigger: HTMLElement) => void;
}

export function CatalogGrid({
  books,
  isLoading,
  errorMessage,
  query,
  category,
  onClear,
  onRetry,
  onSelect,
}: CatalogGridProps) {
  if (isLoading) {
    return (
      <div role="status" aria-live="polite">
        <span className="sr-only">Loading catalogue results…</span>
        <CatalogSkeleton />
      </div>
    );
  }

  if (books.length === 0) {
    return (
      <CatalogEmptyState
        query={query}
        category={category}
        errorMessage={errorMessage}
        onClear={onClear}
        onRetry={onRetry}
      />
    );
  }

  return (
    <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
      {books.map((book, index) => (
        <Reveal key={book.workKey} delay={Math.min(index, 5) * 70}>
          <CatalogBookCard book={book} onSelect={onSelect} />
        </Reveal>
      ))}
    </div>
  );
}
