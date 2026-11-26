import type { ReactNode } from "react";
import { ArrowRight, Search, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface CatalogSearchProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  feedback?: ReactNode;
}

export function CatalogSearch({
  value,
  onChange,
  onSubmit,
  feedback,
}: CatalogSearchProps) {
  return (
    <form
      role="search"
      aria-label="Search the Open Library catalogue"
      className="mt-6"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-5 size-4 -translate-y-1/2 text-ink-soft"
            aria-hidden="true"
          />
          <label htmlFor="catalogue-search-input" className="sr-only">
            Search the catalogue by title, author, or subject
          </label>
          <Input
            id="catalogue-search-input"
            type="search"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder="Search by title, author, or subject"
            autoComplete="off"
            enterKeyHint="search"
            aria-describedby="catalogue-search-note"
            className="h-14 rounded-full border-line bg-paper/75 pr-11 pl-12 text-base shadow-none"
          />
          {value ? (
            <button
              type="button"
              onClick={() => onChange("")}
              aria-label="Clear search"
              className="absolute top-1/2 right-4 grid size-7 -translate-y-1/2 place-items-center rounded-full text-ink-soft transition-colors hover:bg-forest/[0.06] hover:text-forest"
            >
              <X className="size-3.5" />
            </button>
          ) : null}
        </div>

        <Button type="submit" size="lg" className="h-14 px-6">
          Search
          <ArrowRight className="size-4" />
        </Button>
      </div>

      <div
        id="catalogue-search-note"
        className="mt-3 min-h-4 text-xs leading-relaxed text-ink-soft"
      >
        {feedback ?? (
          <span>
            Search by title, author, or subject. Results come from the Open
            Library catalogue.
          </span>
        )}
      </div>
    </form>
  );
}
