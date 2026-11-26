import {
  AlertCircle,
  ArrowDown,
  Loader2,
  RotateCcw,
} from "lucide-react";

import type { CatalogCategory } from "@/components/explore/CatalogFilters";

type CatalogSearchStatus = "loading" | "success" | "error";

interface CatalogSearchFeedbackProps {
  status: CatalogSearchStatus;
  error: string | null;
  inputQuery: string;
  activeQuery: string;
  category: CatalogCategory;
  totalResults: number;
  onRetry: () => void;
  onViewResults: () => void;
}

const DEFAULT_NOTE =
  "Search by title, author, or subject. Results come from the Open Library catalogue.";

function scopeLabel(activeQuery: string, category: CatalogCategory) {
  if (activeQuery) {
    if (category === "fiction") return `“${activeQuery}” in Fiction`;
    if (category === "nonfiction") return `“${activeQuery}” in Nonfiction`;
    return `“${activeQuery}”`;
  }

  if (category === "fiction") return "fiction";
  if (category === "nonfiction") return "nonfiction";
  return null;
}

function actionClass() {
  return "inline-flex items-center gap-1 font-medium text-forest underline underline-offset-4 transition-colors hover:text-forest-soft focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-gold/40 focus-visible:outline-none";
}

export function CatalogSearchFeedback({
  status,
  error,
  inputQuery,
  activeQuery,
  category,
  totalResults,
  onRetry,
  onViewResults,
}: CatalogSearchFeedbackProps) {
  const trimmedInput = inputQuery.trim();
  const isPending = trimmedInput !== activeQuery;
  const scope = scopeLabel(activeQuery, category);

  if (isPending || status === "loading") {
    return (
      <span
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="inline-flex items-center gap-2"
      >
        <Loader2
          className="size-3.5 shrink-0 animate-spin text-gold-ink"
          aria-hidden="true"
        />
        Searching the Open Library catalogue…
      </span>
    );
  }

  if (status === "error") {
    return (
      <span
        role="alert"
        className="flex flex-wrap items-center gap-x-2 gap-y-1 text-rust"
      >
        <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
        <span>{error ?? "The catalogue request failed."}</span>
        <button type="button" onClick={onRetry} className={actionClass()}>
          <RotateCcw className="size-3" aria-hidden="true" />
          Retry search
        </button>
      </span>
    );
  }

  if (!scope) return <>{DEFAULT_NOTE}</>;

  if (totalResults === 0) {
    return (
      <span
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="flex flex-wrap items-center gap-x-2 gap-y-1"
      >
        <span>No results for {scope}.</span>
        <button
          type="button"
          onClick={onViewResults}
          className={actionClass()}
        >
          View the catalogue
        </button>
      </span>
    );
  }

  return (
    <span
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="flex flex-wrap items-center gap-x-2 gap-y-1"
    >
      <span>
        <strong className="font-medium text-ink">
          {totalResults.toLocaleString("en-GB")}
        </strong>{" "}
        {totalResults === 1 ? "result" : "results"} for {scope}.
      </span>
      <button type="button" onClick={onViewResults} className={actionClass()}>
        View results
        <ArrowDown className="size-3" aria-hidden="true" />
      </button>
    </span>
  );
}
