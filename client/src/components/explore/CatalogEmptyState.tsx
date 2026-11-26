import { AlertCircle, LibraryBig, RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { CatalogCategory } from "@/components/explore/CatalogFilters";

interface CatalogEmptyStateProps {
  query: string;
  category: CatalogCategory;
  errorMessage?: string | null;
  onClear: () => void;
  onRetry?: () => void;
}

export function CatalogEmptyState({
  query,
  category,
  errorMessage,
  onClear,
  onRetry,
}: CatalogEmptyStateProps) {
  const hasFilters = Boolean(query) || category !== "all";

  if (errorMessage) {
    return (
      <div
        role="alert"
        className="rounded-[26px] border border-rust/20 bg-surface px-6 py-12 text-center shadow-soft sm:px-10 sm:py-16"
      >
        <span className="mx-auto grid size-14 place-items-center rounded-full border border-rust/20 bg-rust/[0.06] text-rust">
          <AlertCircle className="size-6" />
        </span>

        <p className="eyebrow mt-6 text-rust">The catalogue</p>
        <h3 className="mx-auto mt-3 max-w-xl font-display text-[clamp(1.8rem,3vw,2.5rem)] leading-[1.08] tracking-[-0.03em] text-ink">
          The catalogue is out of reach.
        </h3>
        <p className="mx-auto mt-4 max-w-lg text-sm leading-[1.75] text-ink-soft">
          {errorMessage}
        </p>

        <Button type="button" className="mt-7" onClick={onRetry}>
          <RotateCcw className="size-4" />
          Try again
        </Button>
      </div>
    );
  }

  const heading = query
    ? `No catalogue results for “${query}” yet.`
    : category === "fiction"
      ? "No books found in the fiction catalogue."
      : category === "nonfiction"
        ? "No books found in the nonfiction catalogue."
        : "No books found in the catalogue.";

  const copy = query
    ? "Try a different title, author, or subject, or clear the filters to browse the whole selection."
    : category === "all"
      ? "Open Library returned no results for the initial selection. Try searching for a title, author, or subject."
      : "Try the whole catalogue or another collection.";

  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-[26px] border border-line bg-surface px-6 py-12 text-center shadow-soft sm:px-10 sm:py-16"
    >
      <span className="mx-auto grid size-14 place-items-center rounded-full border border-line-strong bg-paper text-gold-ink">
        <LibraryBig className="size-6" />
      </span>

      <p className="eyebrow mt-6 text-gold-ink">The catalogue</p>
      <h3 className="mx-auto mt-3 max-w-xl font-display text-[clamp(1.8rem,3vw,2.5rem)] leading-[1.08] tracking-[-0.03em] text-ink">
        {heading}
      </h3>
      <p className="mx-auto mt-4 max-w-lg text-sm leading-[1.75] text-ink-soft">
        {copy}
      </p>

      {hasFilters ? (
        <Button
          type="button"
          variant="outline"
          className="mt-7"
          onClick={onClear}
        >
          <RotateCcw className="size-4" />
          Clear search and filters
        </Button>
      ) : (
        <p className="mt-6 text-[0.625rem] font-semibold tracking-[0.14em] text-ink-soft uppercase">
          Try a search above
        </p>
      )}
    </div>
  );
}
